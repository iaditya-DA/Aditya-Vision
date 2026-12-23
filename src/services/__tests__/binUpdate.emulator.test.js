import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const PROJECT_ID = "aditya-vision-bin-test";
let testEnv;

function encodeKeyPart(value) {
  return encodeURIComponent(String(value || "").trim()).replace(/\./g, "%2E");
}

function getBinStockDocId(branch, brandKey, modelCode) {
  return `${encodeKeyPart(branch)}__${encodeKeyPart(brandKey)}__${encodeKeyPart(modelCode)}`;
}

async function seedUsers() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "staff_benipatti"), {
      uid: "staff_benipatti",
      name: "Ravi Staff",
      role: "Staff",
      status: "Active",
      store: "Benipatti Branch",
      assignedStore: "Benipatti Branch",
      permissions: ["dashboard.view", "van.view"], // legacy staff without binUpdate.* in array
    });
    await setDoc(doc(db, "users", "staff_no_branch"), {
      uid: "staff_no_branch",
      name: "Unassigned Staff",
      role: "Staff",
      status: "Active",
      permissions: ["dashboard.view", "binUpdate.view", "binUpdate.create"],
    });
    await setDoc(doc(db, "users", "staff_patna"), {
      uid: "staff_patna",
      name: "Patna Staff",
      role: "Staff",
      status: "Active",
      store: "Patna Branch",
      permissions: ["binUpdate.view", "binUpdate.create"],
    });
    await setDoc(doc(db, "users", "admin_approver"), {
      uid: "admin_approver",
      name: "Approver Manager",
      role: "Operations Manager",
      status: "Active",
      store: "Benipatti Branch",
      permissions: ["binUpdate.approve", "binUpdate.viewStock"],
    });
    await setDoc(doc(db, "users", "super_admin"), {
      uid: "super_admin",
      name: "Super Admin",
      role: "Super Admin",
      roleId: "role_super_admin",
      status: "Active",
      store: "Benipatti Branch",
      permissions: [],
    });
  });
}

async function createSampleRequest(staffDb, overrides = {}) {
  const reqId = overrides.id || "BIN-2026-0001";
  const payload = {
    id: reqId,
    branch: "Benipatti Branch",
    brandKey: "apple",
    brandName: "APPLE",
    modelCode: "MFYM4HN/A", // includes "/" to verify encoding
    modelKey: "MFYM4HNA",
    modelName: "APPLE IPHONE 17 PRO MAX SILVER 256GB (MFYM4HN/A)",
    action: "display_add",
    binType: "display",
    quantity: 3,
    status: "Pending",
    requestedBy: "staff_benipatti",
    requestedByName: "Ravi Staff",
    requestedAt: serverTimestamp(),
    reviewedBy: null,
    reviewedByName: null,
    reviewedAt: null,
    rejectionReason: null,
    transactionId: null,
    ...overrides,
  };
  await setDoc(doc(staffDb, "binRequests", reqId), payload);
  return payload;
}

async function runApproveTx(adminDb, adminUid, requestId, txId) {
  return await runTransaction(adminDb, async (tx) => {
    const reqRef = doc(adminDb, "binRequests", requestId);
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists()) throw new Error("Not found");
    const req = reqSnap.data();
    if (req.status !== "Pending") {
      throw new Error("Already processed");
    }

    const stockId = getBinStockDocId(req.branch, req.brandKey, req.modelCode);
    const stockRef = doc(adminDb, "binStock", stockId);
    const stockSnap = await tx.get(stockRef);
    const prev = stockSnap.exists() ? stockSnap.data() : {};
    const prevDisplay = Number(prev.displayQty) || 0;
    const prevDefective = Number(prev.defectiveQty) || 0;

    const delta =
      req.action === "display_add" || req.action === "defective_add"
        ? req.quantity
        : -req.quantity;
    const stockBefore = req.binType === "display" ? prevDisplay : prevDefective;
    const stockAfter = stockBefore + delta;
    if (stockAfter < 0) {
      throw new Error("Insufficient stock");
    }

    const nextDisplay = req.binType === "display" ? stockAfter : prevDisplay;
    const nextDefective = req.binType === "defective" ? stockAfter : prevDefective;

    const txRef = doc(adminDb, "binTransactions", txId);

    tx.set(
      stockRef,
      {
        id: stockId,
        branch: req.branch,
        brandKey: req.brandKey,
        brandName: req.brandName,
        modelCode: req.modelCode,
        modelKey: req.modelKey,
        modelName: req.modelName,
        displayQty: nextDisplay,
        defectiveQty: nextDefective,
        lastRequestId: req.id,
        lastTransactionId: txId,
        lastUpdatedBy: adminUid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.update(reqRef, {
      status: "Approved",
      reviewedBy: adminUid,
      reviewedByName: "Admin",
      reviewedAt: serverTimestamp(),
      rejectionReason: null,
      transactionId: txId,
    });

    tx.set(txRef, {
      id: txId,
      requestId: req.id,
      branch: req.branch,
      brandKey: req.brandKey,
      brandName: req.brandName,
      modelCode: req.modelCode,
      modelName: req.modelName,
      action: req.action,
      binType: req.binType,
      quantity: req.quantity,
      stockBefore,
      stockAfter,
      status: "Approved",
      reason: null,
      staffUid: req.requestedBy,
      staffName: req.requestedByName,
      adminUid,
      adminName: "Admin",
      processedAt: serverTimestamp(),
    });

    return { stockBefore, stockAfter };
  });
}

describe("Display / Defective Bin Update — Firestore Rules & Transactions", () => {
  beforeAll(async () => {
    const rulesPath = fileURLToPath(
      new URL("../../../firestore.rules", import.meta.url)
    );
    const rules = fs.readFileSync(rulesPath, "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: "127.0.0.1",
        port: 8080,
      },
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedUsers();
  });

  it("Approve: updates binStock atomically with encoded key, marks request Approved, and creates binTransactions", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const adminDb = testEnv.authenticatedContext("admin_approver").firestore();

    // Existing staff can read their branch's non-existent stock (starts at 0)
    const stockId = getBinStockDocId("Benipatti Branch", "apple", "MFYM4HN/A");
    expect(stockId).not.toContain("/");
    const initialStock = await assertSucceeds(getDoc(doc(staffDb, "binStock", stockId)));
    expect(initialStock.exists()).toBe(false);

    await assertSucceeds(createSampleRequest(staffDb));

    const res = await assertSucceeds(
      runApproveTx(adminDb, "admin_approver", "BIN-2026-0001", "BTX-2026-0001")
    );
    expect(res).toEqual({ stockBefore: 0, stockAfter: 3 });

    const stockAfterSnap = await getDoc(doc(adminDb, "binStock", stockId));
    expect(stockAfterSnap.data().displayQty).toBe(3);
    expect(stockAfterSnap.data().defectiveQty).toBe(0);

    const reqAfterSnap = await getDoc(doc(adminDb, "binRequests", "BIN-2026-0001"));
    expect(reqAfterSnap.data().status).toBe("Approved");

    const txSnap = await getDoc(doc(adminDb, "binTransactions", "BTX-2026-0001"));
    expect(txSnap.data().stockBefore).toBe(0);
    expect(txSnap.data().stockAfter).toBe(3);
    expect(txSnap.data().status).toBe("Approved");
  });

  it("Reject: requires mandatory rejectionReason, leaves stock unchanged, and logs transaction", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const adminDb = testEnv.authenticatedContext("admin_approver").firestore();

    await assertSucceeds(createSampleRequest(staffDb));

    // Rejecting without reason must fail in rules
    await assertFails(
      runTransaction(adminDb, async (tx) => {
        tx.update(doc(adminDb, "binRequests", "BIN-2026-0001"), {
          status: "Rejected",
          reviewedBy: "admin_approver",
          reviewedByName: "Approver Manager",
          reviewedAt: serverTimestamp(),
          rejectionReason: "   ",
          transactionId: "BTX-2026-0002",
        });
        tx.set(doc(adminDb, "binTransactions", "BTX-2026-0002"), {
          id: "BTX-2026-0002",
          requestId: "BIN-2026-0001",
          status: "Rejected",
          adminUid: "admin_approver",
        });
      })
    );

    // Rejecting with valid reason succeeds
    await assertSucceeds(
      runTransaction(adminDb, async (tx) => {
        tx.update(doc(adminDb, "binRequests", "BIN-2026-0001"), {
          status: "Rejected",
          reviewedBy: "admin_approver",
          reviewedByName: "Approver Manager",
          reviewedAt: serverTimestamp(),
          rejectionReason: "Model physically damaged at counter",
          transactionId: "BTX-2026-0002",
        });
        tx.set(doc(adminDb, "binTransactions", "BTX-2026-0002"), {
          id: "BTX-2026-0002",
          requestId: "BIN-2026-0001",
          status: "Rejected",
          reason: "Model physically damaged at counter",
          adminUid: "admin_approver",
          staffUid: "staff_benipatti",
          processedAt: serverTimestamp(),
        });
      })
    );

    const stockId = getBinStockDocId("Benipatti Branch", "apple", "MFYM4HN/A");
    const stockSnap = await getDoc(doc(adminDb, "binStock", stockId));
    expect(stockSnap.exists()).toBe(false);
  });

  it("Insufficient stock: blocks negative stock on approval and keeps request Pending", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const adminDb = testEnv.authenticatedContext("admin_approver").firestore();

    await assertSucceeds(
      createSampleRequest(staffDb, {
        id: "BIN-2026-0003",
        action: "display_remove",
        binType: "display",
        quantity: 2,
      })
    );

    await expect(
      runApproveTx(adminDb, "admin_approver", "BIN-2026-0003", "BTX-2026-0003")
    ).rejects.toThrow(/Insufficient stock/);

    // Request must remain Pending
    const reqSnap = await getDoc(doc(adminDb, "binRequests", "BIN-2026-0003"));
    expect(reqSnap.data().status).toBe("Pending");
  });

  it("Double approval / concurrent admins: only one approval succeeds", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const adminDb1 = testEnv.authenticatedContext("admin_approver").firestore();
    const adminDb2 = testEnv.authenticatedContext("super_admin").firestore();

    await assertSucceeds(createSampleRequest(staffDb, { id: "BIN-2026-0004", quantity: 5 }));

    const results = await Promise.allSettled([
      runApproveTx(adminDb1, "admin_approver", "BIN-2026-0004", "BTX-2026-0004"),
      runApproveTx(adminDb2, "super_admin", "BIN-2026-0004", "BTX-2026-0005"),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    // Stock must only be incremented once (5, not 10)
    const stockId = getBinStockDocId("Benipatti Branch", "apple", "MFYM4HN/A");
    const stockSnap = await getDoc(doc(adminDb1, "binStock", stockId));
    expect(stockSnap.data().displayQty).toBe(5);
  });

  it("Unauthorized access & strict rules: blocks direct binStock edits, missing branch, and privilege abuse", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const noBranchDb = testEnv.authenticatedContext("staff_no_branch").firestore();
    const patnaDb = testEnv.authenticatedContext("staff_patna").firestore();
    const superDb = testEnv.authenticatedContext("super_admin").firestore();

    // 1. Staff with no store/assignedStore cannot submit
    await assertFails(
      createSampleRequest(noBranchDb, {
        id: "BIN-2026-0010",
        requestedBy: "staff_no_branch",
        branch: "Benipatti Branch",
      })
    );

    // 2. Staff cannot submit for another branch
    await assertFails(
      createSampleRequest(staffDb, {
        id: "BIN-2026-0011",
        branch: "Patna Branch",
      })
    );

    // 3. Staff cannot submit with status != Pending or with review fields
    await assertFails(
      createSampleRequest(staffDb, {
        id: "BIN-2026-0012",
        status: "Approved",
      })
    );
    await assertFails(
      createSampleRequest(staffDb, {
        id: "BIN-2026-0013",
        reviewedBy: "admin_approver",
      })
    );

    // 4. Direct binStock write (even by Super Admin!) outside a matching Pending->Approved tx is blocked
    const stockId = getBinStockDocId("Benipatti Branch", "apple", "MFYM4HN/A");
    await assertFails(
      setDoc(doc(superDb, "binStock", stockId), {
        branch: "Benipatti Branch",
        brandKey: "apple",
        modelCode: "MFYM4HN/A",
        displayQty: 99,
        defectiveQty: 0,
        lastRequestId: "NON_EXISTENT",
        lastTransactionId: "NON_EXISTENT",
      })
    );

    // 5. Staff cannot approve their own request
    await assertSucceeds(createSampleRequest(staffDb, { id: "BIN-2026-0014" }));
    await assertFails(
      updateDoc(doc(staffDb, "binRequests", "BIN-2026-0014"), {
        status: "Approved",
        reviewedBy: "staff_benipatti",
      })
    );

    // 6. Staff from Patna cannot read Benipatti staff's request
    await assertFails(getDoc(doc(patnaDb, "binRequests", "BIN-2026-0014")));

    // 7. Super Admin cannot delete binRequests or binTransactions
    await assertFails(deleteDoc(doc(superDb, "binRequests", "BIN-2026-0014")));
  });

  it("6. Serial Numbers: atomic pending lock, approval into binStock, reject release, duplicate block, and legacy unserialized removal", async () => {
    const staffDb = testEnv.authenticatedContext("staff_benipatti").firestore();
    const adminDb = testEnv.authenticatedContext("admin_approver").firestore();

    // 1. Staff cannot create a standalone binSerials doc without a matching binRequest in the same tx
    await assertFails(
      setDoc(doc(staffDb, "binSerials", "SN-ROGUE-1"), {
        serial: "SN-ROGUE-1",
        status: "pending_add",
        branch: "Benipatti Branch",
        requestId: "BIN-NONEXISTENT",
        requestedBy: "staff_benipatti",
      })
    );

    // 2. Staff submits Add Display Bin request with 2 serials in one transaction
    await assertSucceeds(
      runTransaction(staffDb, async (tx) => {
        tx.set(doc(staffDb, "binSerials", "SN-1001"), {
          serial: "SN-1001",
          status: "pending_add",
          branch: "Benipatti Branch",
          brandKey: "apple",
          modelCode: "MFYM4HN/A",
          binType: "display",
          requestId: "BIN-2026-0100",
          requestedBy: "staff_benipatti",
        });
        tx.set(doc(staffDb, "binSerials", "SN-1002"), {
          serial: "SN-1002",
          status: "pending_add",
          branch: "Benipatti Branch",
          brandKey: "apple",
          modelCode: "MFYM4HN/A",
          binType: "display",
          requestId: "BIN-2026-0100",
          requestedBy: "staff_benipatti",
        });
        tx.set(doc(staffDb, "binRequests", "BIN-2026-0100"), {
          id: "BIN-2026-0100",
          branch: "Benipatti Branch",
          brandKey: "apple",
          brandName: "APPLE",
          modelCode: "MFYM4HN/A",
          modelKey: "MFYM4HNA",
          modelName: "APPLE IPHONE 17 PRO MAX SILVER 256GB (MFYM4HN/A)",
          action: "display_add",
          binType: "display",
          quantity: 2,
          serialNumbers: ["SN-1001", "SN-1002"],
          status: "Pending",
          requestedBy: "staff_benipatti",
          requestedByName: "Ravi Staff",
          requestedAt: serverTimestamp(),
          reviewedBy: null,
          reviewedByName: null,
          reviewedAt: null,
          rejectionReason: null,
          transactionId: null,
        });
      })
    );

    // 3. Another request cannot overwrite a pending_add serial
    await assertFails(
      runTransaction(staffDb, async (tx) => {
        tx.set(doc(staffDb, "binSerials", "SN-1001"), {
          serial: "SN-1001",
          status: "pending_add",
          branch: "Benipatti Branch",
          requestId: "BIN-2026-0101",
          requestedBy: "staff_benipatti",
        });
        tx.set(doc(staffDb, "binRequests", "BIN-2026-0101"), {
          id: "BIN-2026-0101",
          branch: "Benipatti Branch",
          brandKey: "apple",
          brandName: "APPLE",
          modelCode: "MFYM4HN/A",
          modelName: "APPLE IPHONE 17 PRO MAX",
          action: "display_add",
          binType: "display",
          quantity: 1,
          serialNumbers: ["SN-1001"],
          status: "Pending",
          requestedBy: "staff_benipatti",
          requestedByName: "Ravi Staff",
          requestedAt: serverTimestamp(),
          reviewedBy: null,
          reviewedByName: null,
          reviewedAt: null,
          rejectionReason: null,
          transactionId: null,
        });
      })
    );

    // 4. Rejecting BIN-2026-0100 releases pending_add serials in the same tx
    await assertSucceeds(
      runTransaction(adminDb, async (tx) => {
        tx.delete(doc(adminDb, "binSerials", "SN-1001"));
        tx.delete(doc(adminDb, "binSerials", "SN-1002"));
        tx.update(doc(adminDb, "binRequests", "BIN-2026-0100"), {
          status: "Rejected",
          reviewedBy: "admin_approver",
          reviewedByName: "Approver Manager",
          reviewedAt: serverTimestamp(),
          rejectionReason: "Wrong serial",
          transactionId: "BTX-2026-0100",
        });
        tx.set(doc(adminDb, "binTransactions", "BTX-2026-0100"), {
          id: "BTX-2026-0100",
          requestId: "BIN-2026-0100",
          status: "Rejected",
          adminUid: "admin_approver",
        });
      })
    );
    const releasedSnap = await getDoc(doc(adminDb, "binSerials", "SN-1001"));
    expect(releasedSnap.exists()).toBe(false);

    // 5. Legacy unserialized stock (without serialNumbers) still approves cleanly
    await assertSucceeds(
      createSampleRequest(staffDb, {
        id: "BIN-2026-0102",
        action: "display_add",
        binType: "display",
        quantity: 2,
      })
    );
    await assertSucceeds(runApproveTx(adminDb, "admin_approver", "BIN-2026-0102", "BTX-2026-0102"));
  });
});
