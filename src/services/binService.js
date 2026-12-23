import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit as fsLimit,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { generateEntityId } from "./idService";
import { getVanCompanies, searchVanItems } from "./vanService";

export const BIN_ACTIONS = {
  DISPLAY_ADD: "display_add",
  DISPLAY_REMOVE: "display_remove",
  DEFECTIVE_ADD: "defective_add",
  DEFECTIVE_REMOVE: "defective_remove",
};

export const BIN_ACTION_META = {
  [BIN_ACTIONS.DISPLAY_ADD]: {
    key: BIN_ACTIONS.DISPLAY_ADD,
    label: "Add to Display Bin",
    binType: "display",
    deltaSign: 1,
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  [BIN_ACTIONS.DISPLAY_REMOVE]: {
    key: BIN_ACTIONS.DISPLAY_REMOVE,
    label: "Remove from Display Bin",
    binType: "display",
    deltaSign: -1,
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  [BIN_ACTIONS.DEFECTIVE_ADD]: {
    key: BIN_ACTIONS.DEFECTIVE_ADD,
    label: "Add to Defective Bin",
    binType: "defective",
    deltaSign: 1,
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  [BIN_ACTIONS.DEFECTIVE_REMOVE]: {
    key: BIN_ACTIONS.DEFECTIVE_REMOVE,
    label: "Remove from Defective Bin",
    binType: "defective",
    deltaSign: -1,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export const MAX_BIN_QUANTITY = 20;

function encodeKeyPart(value) {
  return encodeURIComponent(String(value || "").trim()).replace(/\./g, "%2E");
}

export function encodeSerialDocId(serial) {
  return encodeKeyPart(String(serial || "").trim().toUpperCase());
}

export function normalizeSerialNumbers(serials) {
  if (!Array.isArray(serials)) return [];
  return serials.map((s) => String(s || "").trim().toUpperCase());
}

/**
 * Deterministic, Firestore-safe document ID for binStock.
 * Encodes "/", ".", spaces, and special characters so model codes never break document paths.
 */
export function getBinStockDocId(branch, brandKey, modelCode) {
  return `${encodeKeyPart(branch)}__${encodeKeyPart(brandKey)}__${encodeKeyPart(modelCode)}`;
}

export function getUserAssignedBranch(user) {
  if (!user) return "";
  if (Object.prototype.hasOwnProperty.call(user, "rawStore")) {
    return String(user.rawStore || "").trim();
  }
  return String(user.store || user.assignedStore || "").trim();
}

export async function getBinBrands() {
  const companies = await getVanCompanies();
  return [...companies].sort((a, b) =>
    String(a.name || a.key || "").localeCompare(String(b.name || b.key || ""))
  );
}

/**
 * Searches models for a selected brand.
 * - For Add actions: searches the active VAN catalog for the brand.
 * - For Remove actions: searches binStock for that branch + brand so old/retired models in bins never disappear.
 */
export async function searchModelsForBinAction({
  searchQuery,
  brand,
  branch,
  action,
}) {
  if (!brand) return [];
  const qStr = String(searchQuery || "").trim();
  const isRemove =
    action === BIN_ACTIONS.DISPLAY_REMOVE || action === BIN_ACTIONS.DEFECTIVE_REMOVE;

  if (isRemove) {
    if (!branch) return [];
    const stockCol = collection(db, "binStock");
    const qStock = query(
      stockCol,
      where("branch", "==", branch),
      where("brandKey", "==", brand.key)
    );
    const snap = await getDocs(qStock);
    const binField = action === BIN_ACTIONS.DISPLAY_REMOVE ? "displayQty" : "defectiveQty";
    const upperQ = qStr.toUpperCase();
    const normQ = upperQ.replace(/[/\-.+\s]/g, "");

    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((item) => (Number(item[binField]) || 0) > 0)
      .filter((item) => {
        if (!upperQ) return true;
        const raw = `${item.modelCode || ""} ${item.modelKey || ""} ${item.modelName || ""}`.toUpperCase();
        const norm = raw.replace(/[/\-.+\s]/g, "");
        return raw.includes(upperQ) || (normQ && norm.includes(normQ));
      })
      .map((item) => ({
        itemCode: item.modelCode,
        modelKey: item.modelKey || item.modelCode,
        description: item.modelName,
        companyKey: item.brandKey,
        companyName: item.brandName,
        displayQty: Number(item.displayQty) || 0,
        defectiveQty: Number(item.defectiveQty) || 0,
        displaySerials: Array.isArray(item.displaySerials) ? item.displaySerials : [],
        defectiveSerials: Array.isArray(item.defectiveSerials) ? item.defectiveSerials : [],
        fromBinStock: true,
      }))
      .slice(0, 30);
  }

  if (qStr.length < 2) return [];
  const items = await searchVanItems(qStr, [brand]);
  return items.slice(0, 30);
}

/**
 * Fetches current bin stock for a single branch + brand + modelCode.
 * Returns { displayQty: 0, defectiveQty: 0 } if no document exists.
 */
export async function getBinStockItem(branch, brandKey, modelCode) {
  if (!branch || !brandKey || !modelCode) {
    return {
      displayQty: 0,
      defectiveQty: 0,
      displaySerials: [],
      defectiveSerials: [],
      exists: false,
    };
  }
  const stockId = getBinStockDocId(branch, brandKey, modelCode);
  const snap = await getDoc(doc(db, "binStock", stockId));
  if (!snap.exists()) {
    return {
      displayQty: 0,
      defectiveQty: 0,
      displaySerials: [],
      defectiveSerials: [],
      exists: false,
    };
  }
  const data = snap.data();
  return {
    id: snap.id,
    ...data,
    displayQty: Number(data.displayQty) || 0,
    defectiveQty: Number(data.defectiveQty) || 0,
    displaySerials: Array.isArray(data.displaySerials) ? data.displaySerials : [],
    defectiveSerials: Array.isArray(data.defectiveSerials) ? data.defectiveSerials : [],
    exists: true,
  };
}

/**
 * Submits a new Pending bin update request.
 * Validates branch assignment, positive whole quantity, and checks current stock for remove actions.
 * Does NOT modify binStock.
 */
export async function submitBinRequest({
  brand,
  model,
  action,
  quantity,
  serialNumbers = [],
  user,
}) {
  const branch = getUserAssignedBranch(user);
  if (!branch) {
    throw new Error(
      "Your account does not have an assigned store/branch. Please contact an administrator."
    );
  }

  const meta = BIN_ACTION_META[action];
  if (!meta) {
    throw new Error("Please select a valid bin action.");
  }

  if (!brand || !brand.key) {
    throw new Error("Please select a brand.");
  }

  const modelCode = String(model?.itemCode || model?.modelCode || "").trim();
  const modelName = String(model?.description || model?.modelName || "").trim();
  const modelKey = String(model?.modelKey || model?.modelNumber || modelCode).trim();

  if (!modelCode || !modelName) {
    throw new Error("Please select a valid model from the suggestions.");
  }

  const qtyNum = Number(quantity);
  if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
    throw new Error("Quantity must be a positive whole number.");
  }
  if (qtyNum > MAX_BIN_QUANTITY) {
    throw new Error(`Maximum ${MAX_BIN_QUANTITY} units allowed per request.`);
  }

  const normalizedSerials = normalizeSerialNumbers(serialNumbers);

  if (meta.deltaSign > 0) {
    if (normalizedSerials.length !== qtyNum) {
      throw new Error(`Please enter exactly ${qtyNum} serial number(s), one per unit.`);
    }
    if (normalizedSerials.some((s) => !s)) {
      throw new Error("Every unit must have a non-empty serial number.");
    }
    if (new Set(normalizedSerials).size !== normalizedSerials.length) {
      throw new Error("Duplicate serial numbers are not allowed in the same request.");
    }
  } else {
    if (normalizedSerials.some((s) => !s)) {
      throw new Error("Selected serial numbers cannot be empty.");
    }
    if (new Set(normalizedSerials).size !== normalizedSerials.length) {
      throw new Error("Duplicate serial numbers are not allowed.");
    }
    if (normalizedSerials.length > qtyNum) {
      throw new Error("Selected serial numbers cannot exceed the requested quantity.");
    }
  }

  const reqId = await generateEntityId("binRequest");
  const reqRef = doc(db, "binRequests", reqId);
  const stockId = getBinStockDocId(branch, brand.key, modelCode);
  const stockRef = doc(db, "binStock", stockId);
  const requesterUid = user.uid || user.id;

  await runTransaction(db, async (tx) => {
    if (meta.deltaSign < 0) {
      const stockSnap = await tx.get(stockRef);
      const stockData = stockSnap.exists() ? stockSnap.data() : {};
      const available =
        meta.binType === "display"
          ? Number(stockData.displayQty) || 0
          : Number(stockData.defectiveQty) || 0;

      if (available < qtyNum) {
        throw new Error(
          `Insufficient ${meta.binType} stock at ${branch}. Available: ${available}, Requested: ${qtyNum}.`
        );
      }

      const binSerials =
        meta.binType === "display"
          ? Array.isArray(stockData.displaySerials)
            ? stockData.displaySerials
            : []
          : Array.isArray(stockData.defectiveSerials)
            ? stockData.defectiveSerials
            : [];
      const legacyAvailable = Math.max(0, available - binSerials.length);

      for (const s of normalizedSerials) {
        if (!binSerials.includes(s)) {
          throw new Error(`Serial "${s}" is not currently in ${meta.binType} bin.`);
        }
      }

      const unserializedNeeded = qtyNum - normalizedSerials.length;
      if (unserializedNeeded > legacyAvailable) {
        throw new Error(
          `Please select ${qtyNum - legacyAvailable} serial number(s) from ${meta.binType} bin.`
        );
      }
    } else {
      const serialRefs = normalizedSerials.map((s) =>
        doc(db, "binSerials", encodeSerialDocId(s))
      );
      const serialSnaps = await Promise.all(serialRefs.map((ref) => tx.get(ref)));

      serialSnaps.forEach((snap, idx) => {
        if (snap.exists()) {
          const data = snap.data();
          if (
            data.status === "pending_add" ||
            data.status === "in_display" ||
            data.status === "in_defective"
          ) {
            const loc =
              data.status === "pending_add"
                ? "a pending request"
                : data.status === "in_display"
                  ? "Display Bin"
                  : "Defective Bin";
            throw new Error(
              `Serial "${normalizedSerials[idx]}" is already in ${loc}${data.branch ? ` (${data.branch})` : ""}.`
            );
          }
        }
      });

      serialRefs.forEach((ref, idx) => {
        tx.set(ref, {
          serial: normalizedSerials[idx],
          status: "pending_add",
          branch,
          brandKey: brand.key,
          brandName: brand.name || brand.key,
          modelCode,
          modelName,
          binType: meta.binType,
          requestId: reqId,
          transactionId: null,
          requestedBy: requesterUid,
          updatedAt: serverTimestamp(),
        });
      });
    }

    tx.set(reqRef, {
      id: reqId,
      branch,
      brandKey: brand.key,
      brandName: brand.name || brand.key,
      modelCode,
      modelKey,
      modelName,
      action,
      binType: meta.binType,
      quantity: qtyNum,
      serialNumbers: normalizedSerials,
      status: "Pending",
      requestedBy: requesterUid,
      requestedByName: user.name || "Staff",
      requestedAt: serverTimestamp(),
      reviewedBy: null,
      reviewedByName: null,
      reviewedAt: null,
      rejectionReason: null,
      transactionId: null,
    });
  });

  return reqId;
}

/**
 * Atomically approves or rejects a Pending bin request inside a Firestore transaction.
 * - Prevents double processing or concurrent admin approvals.
 * - Re-checks stock on approval and blocks if insufficient (keeping request Pending).
 * - Updates binRequests, binStock (on approve), and binTransactions atomically.
 */
export async function processBinRequest({
  requestId,
  approve,
  rejectionReason = "",
  adminUser,
}) {
  if (!requestId) throw new Error("Request ID is required.");
  const adminUid = adminUser?.uid || adminUser?.id;
  if (!adminUid) throw new Error("Authenticated admin user is required.");

  const trimmedReason = String(rejectionReason || "").trim();
  if (!approve && !trimmedReason) {
    throw new Error("A rejection reason is mandatory.");
  }

  const txId = await generateEntityId("binTransaction");

  return await runTransaction(db, async (tx) => {
    const reqRef = doc(db, "binRequests", requestId);
    const reqSnap = await tx.get(reqRef);

    if (!reqSnap.exists()) {
      throw new Error("Bin update request not found.");
    }

    const req = reqSnap.data();
    if (req.status !== "Pending") {
      throw new Error(
        `This request has already been ${String(req.status).toLowerCase()} and cannot be processed again.`
      );
    }

    const meta = BIN_ACTION_META[req.action];
    if (!meta) {
      throw new Error(`Invalid action "${req.action}" on request.`);
    }

    const stockId = getBinStockDocId(req.branch, req.brandKey, req.modelCode);
    const stockRef = doc(db, "binStock", stockId);
    const stockSnap = await tx.get(stockRef);

    const existingStock = stockSnap.exists() ? stockSnap.data() : {};
    const currentDisplay = Number(existingStock.displayQty) || 0;
    const currentDefective = Number(existingStock.defectiveQty) || 0;
    const currentDisplaySerials = Array.isArray(existingStock.displaySerials)
      ? existingStock.displaySerials
      : [];
    const currentDefectiveSerials = Array.isArray(existingStock.defectiveSerials)
      ? existingStock.defectiveSerials
      : [];
    const stockBefore = meta.binType === "display" ? currentDisplay : currentDefective;
    const currentBinSerials =
      meta.binType === "display" ? currentDisplaySerials : currentDefectiveSerials;

    const reqSerials = normalizeSerialNumbers(req.serialNumbers);
    const serialRefs = reqSerials.map((s) => doc(db, "binSerials", encodeSerialDocId(s)));
    const serialSnaps =
      serialRefs.length > 0 ? await Promise.all(serialRefs.map((ref) => tx.get(ref))) : [];

    const txRef = doc(db, "binTransactions", txId);

    if (approve) {
      const delta = meta.deltaSign * Number(req.quantity);
      const stockAfter = stockBefore + delta;

      if (stockAfter < 0) {
        throw new Error(
          `Insufficient ${meta.binType} stock at ${req.branch} for ${req.modelName}. Available: ${stockBefore}, Requested removal: ${req.quantity}. Request remains Pending.`
        );
      }

      let nextBinSerials;

      if (meta.deltaSign > 0) {
        serialSnaps.forEach((snap, idx) => {
          if (snap.exists()) {
            const data = snap.data();
            const isSamePending =
              data.status === "pending_add" && data.requestId === (req.id || requestId);
            if (
              !isSamePending &&
              (data.status === "pending_add" ||
                data.status === "in_display" ||
                data.status === "in_defective")
            ) {
              throw new Error(
                `Serial "${reqSerials[idx]}" is already in use (${data.status}). Request remains Pending.`
              );
            }
          }
        });
        nextBinSerials = Array.from(new Set([...currentBinSerials, ...reqSerials]));
      } else {
        for (const s of reqSerials) {
          if (!currentBinSerials.includes(s)) {
            throw new Error(
              `Serial "${s}" is no longer in ${meta.binType} bin. Request remains Pending.`
            );
          }
        }
        const legacyAvailable = Math.max(0, stockBefore - currentBinSerials.length);
        const unserializedNeeded = Number(req.quantity) - reqSerials.length;
        if (unserializedNeeded > legacyAvailable) {
          throw new Error(
            `Only ${legacyAvailable} unserialized unit(s) available in ${meta.binType} bin. Request remains Pending.`
          );
        }
        const removeSet = new Set(reqSerials);
        nextBinSerials = currentBinSerials.filter((s) => !removeSet.has(s));
      }

      const nextDisplay = meta.binType === "display" ? stockAfter : currentDisplay;
      const nextDefective = meta.binType === "defective" ? stockAfter : currentDefective;
      const nextDisplaySerials =
        meta.binType === "display" ? nextBinSerials : currentDisplaySerials;
      const nextDefectiveSerials =
        meta.binType === "defective" ? nextBinSerials : currentDefectiveSerials;

      serialRefs.forEach((ref, idx) => {
        tx.set(
          ref,
          {
            serial: reqSerials[idx],
            status:
              meta.deltaSign > 0
                ? meta.binType === "display"
                  ? "in_display"
                  : "in_defective"
                : "removed",
            branch: req.branch,
            brandKey: req.brandKey,
            brandName: req.brandName,
            modelCode: req.modelCode,
            modelName: req.modelName,
            binType: meta.binType,
            requestId: req.id || requestId,
            transactionId: txId,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      tx.set(
        stockRef,
        {
          id: stockId,
          branch: req.branch,
          brandKey: req.brandKey,
          brandName: req.brandName,
          modelCode: req.modelCode,
          modelKey: req.modelKey || req.modelCode,
          modelName: req.modelName,
          displayQty: nextDisplay,
          defectiveQty: nextDefective,
          displaySerials: nextDisplaySerials,
          defectiveSerials: nextDefectiveSerials,
          lastRequestId: req.id || requestId,
          lastTransactionId: txId,
          lastUpdatedBy: adminUid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.update(reqRef, {
        status: "Approved",
        reviewedBy: adminUid,
        reviewedByName: adminUser.name || "Admin",
        reviewedAt: serverTimestamp(),
        rejectionReason: null,
        transactionId: txId,
      });

      tx.set(txRef, {
        id: txId,
        requestId: req.id || requestId,
        branch: req.branch,
        brandKey: req.brandKey,
        brandName: req.brandName,
        modelCode: req.modelCode,
        modelKey: req.modelKey || req.modelCode,
        modelName: req.modelName,
        action: req.action,
        binType: meta.binType,
        quantity: Number(req.quantity),
        serialNumbers: reqSerials,
        stockBefore,
        stockAfter,
        status: "Approved",
        reason: null,
        staffUid: req.requestedBy,
        staffName: req.requestedByName || "Staff",
        adminUid,
        adminName: adminUser.name || "Admin",
        requestedAt: req.requestedAt || null,
        processedAt: serverTimestamp(),
      });

      return { status: "Approved", transactionId: txId, stockBefore, stockAfter };
    } else {
      if (meta.deltaSign > 0) {
        serialSnaps.forEach((snap, idx) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.status === "pending_add" && data.requestId === (req.id || requestId)) {
              tx.delete(serialRefs[idx]);
            }
          }
        });
      }

      tx.update(reqRef, {
        status: "Rejected",
        reviewedBy: adminUid,
        reviewedByName: adminUser.name || "Admin",
        reviewedAt: serverTimestamp(),
        rejectionReason: trimmedReason,
        transactionId: txId,
      });

      tx.set(txRef, {
        id: txId,
        requestId: req.id || requestId,
        branch: req.branch,
        brandKey: req.brandKey,
        brandName: req.brandName,
        modelCode: req.modelCode,
        modelKey: req.modelKey || req.modelCode,
        modelName: req.modelName,
        action: req.action,
        binType: meta.binType,
        quantity: Number(req.quantity),
        serialNumbers: reqSerials,
        stockBefore,
        stockAfter: stockBefore,
        status: "Rejected",
        reason: trimmedReason,
        staffUid: req.requestedBy,
        staffName: req.requestedByName || "Staff",
        adminUid,
        adminName: adminUser.name || "Admin",
        requestedAt: req.requestedAt || null,
        processedAt: serverTimestamp(),
      });

      return { status: "Rejected", transactionId: txId, stockBefore, stockAfter: stockBefore };
    }
  });
}

export async function getStaffBinRequests(uid, maxRows = 100) {
  if (!uid) return [];
  const q = query(
    collection(db, "binRequests"),
    where("requestedBy", "==", uid),
    orderBy("requestedAt", "desc"),
    fsLimit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getAllBinRequests(maxRows = 250) {
  const q = query(
    collection(db, "binRequests"),
    orderBy("requestedAt", "desc"),
    fsLimit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getAllBinStock() {
  const snap = await getDocs(collection(db, "binStock"));
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...d.data(),
      displayQty: Number(d.data().displayQty) || 0,
      defectiveQty: Number(d.data().defectiveQty) || 0,
    }))
    .sort((a, b) =>
      String(a.branch || "").localeCompare(String(b.branch || "")) ||
      String(a.brandName || "").localeCompare(String(b.brandName || "")) ||
      String(a.modelName || "").localeCompare(String(b.modelName || ""))
    );
}

/**
 * Fetches Display & Defective totals for a single branch (allowed for Staff of that branch).
 */
export async function getBranchBinTotals(branch) {
  if (!branch) return { displayTotal: 0, defectiveTotal: 0 };
  const q = query(collection(db, "binStock"), where("branch", "==", branch));
  const snap = await getDocs(q);
  let displayTotal = 0;
  let defectiveTotal = 0;
  snap.docs.forEach((d) => {
    const data = d.data();
    displayTotal += Number(data.displayQty) || 0;
    defectiveTotal += Number(data.defectiveQty) || 0;
  });
  return { displayTotal, defectiveTotal };
}

/**
 * Dynamically builds a deduplicated sorted list of branches from users, binStock, and binRequests.
 */
export async function getDynamicBranches({ existingRequests = [], existingStock = [] } = {}) {
  const branchSet = new Set();

  existingRequests.forEach((r) => {
    if (r?.branch) branchSet.add(String(r.branch).trim());
  });
  existingStock.forEach((s) => {
    if (s?.branch) branchSet.add(String(s.branch).trim());
  });

  try {
    const usersSnap = await getDocs(collection(db, "users"));
    usersSnap.docs.forEach((d) => {
      const data = d.data();
      const b = String(data.store || data.assignedStore || "").trim();
      if (b) branchSet.add(b);
    });
  } catch (err) {
    console.warn("Could not read users for branch list:", err);
  }

  return Array.from(branchSet).filter(Boolean).sort((a, b) => a.localeCompare(b));
}
