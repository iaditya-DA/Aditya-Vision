import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Package,
  PlusCircle,
  MinusCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  Loader2,
  Building2,
  RefreshCw,
  Boxes,
  ClipboardList,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { usePwaStatus } from "../../hooks/usePwaStatus";
import PageHeader from "../../components/layout/PageHeader";
import Select from "../../components/common/Select";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import MobileInnerHeader from "../../components/mobile/MobileInnerHeader";
import MobileStatusPill from "../../components/mobile/MobileStatusPill";
import MobileCardSkeleton from "../../components/mobile/MobileCardSkeleton";
import MobileFilterSheet from "../../components/mobile/MobileFilterSheet";
import {
  BIN_ACTIONS,
  BIN_ACTION_META,
  MAX_BIN_QUANTITY,
  normalizeSerialNumbers,
  getBinBrands,
  getUserAssignedBranch,
  searchModelsForBinAction,
  getBinStockItem,
  submitBinRequest,
  processBinRequest,
  getStaffBinRequests,
  getAllBinRequests,
  getAllBinStock,
  getDynamicBranches,
} from "../../services/binService";

const CARD =
  "bg-white rounded-2xl border border-rose-100 shadow-[0_8px_30px_-20px_rgba(190,60,60,0.25)]";

function formatTimestamp(ts) {
  if (!ts) return "—";
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function getDateValue(ts) {
  if (!ts) return null;
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

const BinUpdatePage = () => {
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const toast = useToast();
  const { isOnline } = usePwaStatus();

  const canCreate = isSuperAdmin || hasPermission("binUpdate.create") || hasPermission("binUpdate");
  const canApprove = isSuperAdmin || hasPermission("binUpdate.approve");
  const canViewStock = isSuperAdmin || hasPermission("binUpdate.viewStock") || canApprove;

  const userBranch = getUserAssignedBranch(user);
  const hasBranch = Boolean(userBranch);

  const [activeTab, setActiveTab] = useState("staff");
  const [mobileTab, setMobileTab] = useState("request"); // 'request' | 'approvals' | 'stock' | 'history'
  const [mobileFilterSheetOpen, setMobileFilterSheetOpen] = useState(false);
  const [mobileStockFilterOpen, setMobileStockFilterOpen] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState("");
  const [brands, setBrands] = useState([]);
  const [loadingBrands, setLoadingBrands] = useState(true);

  // Staff Form State
  const [selectedBrandKey, setSelectedBrandKey] = useState("");
  const [selectedAction, setSelectedAction] = useState(BIN_ACTIONS.DISPLAY_ADD);
  const [modelSearch, setModelSearch] = useState("");
  const [modelSuggestions, setModelSuggestions] = useState([]);
  const [searchingModels, setSearchingModels] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedModelStock, setSelectedModelStock] = useState(null);
  const [quantity, setQuantity] = useState("1");
  const [serialInputs, setSerialInputs] = useState([""]);
  const [selectedRemoveSerials, setSelectedRemoveSerials] = useState([]);
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Data Lists
  const [myRequests, setMyRequests] = useState([]);
  const [loadingMyRequests, setLoadingMyRequests] = useState(false);

  const [allRequests, setAllRequests] = useState([]);
  const [loadingAllRequests, setLoadingAllRequests] = useState(false);

  const [stockRows, setStockRows] = useState([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [branches, setBranches] = useState([]);

  // Admin Approval Filters
  const [adminStatusFilter, setAdminStatusFilter] = useState("Pending");
  const [adminBranchFilter, setAdminBranchFilter] = useState("");
  const [adminBrandFilter, setAdminBrandFilter] = useState("");
  const [adminFromDate, setAdminFromDate] = useState("");
  const [adminToDate, setAdminToDate] = useState("");
  const [processingReqId, setProcessingReqId] = useState(null);

  // Rejection Modal
  const [rejectModalReq, setRejectModalReq] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Stock Dashboard Filters
  const [stockBranchFilter, setStockBranchFilter] = useState("");
  const [stockBrandFilter, setStockBrandFilter] = useState("");
  const [stockModelFilter, setStockModelFilter] = useState("");

  const searchBoxRef = useRef(null);
  const mobileSearchBoxRef = useRef(null);
  const debounceRef = useRef(null);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.key === selectedBrandKey) || null,
    [brands, selectedBrandKey]
  );

  // Load Brands
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingBrands(true);
      try {
        const list = await getBinBrands();
        if (mounted) setBrands(list);
      } catch (err) {
        console.warn("Failed to load brands:", err);
      } finally {
        if (mounted) setLoadingBrands(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const loadMyRequests = useCallback(async () => {
    const uid = user?.uid || user?.id;
    if (!uid) return;
    setLoadingMyRequests(true);
    try {
      const list = await getStaffBinRequests(uid);
      setMyRequests(list);
    } catch (err) {
      console.warn("Failed to load staff bin requests:", err);
    } finally {
      setLoadingMyRequests(false);
    }
  }, [user]);

  const loadAdminData = useCallback(async () => {
    if (!canApprove && !canViewStock) return;
    setLoadingAllRequests(canApprove);
    setLoadingStock(canViewStock);
    try {
      const [reqs, stock] = await Promise.all([
        canApprove ? getAllBinRequests() : Promise.resolve([]),
        canViewStock ? getAllBinStock() : Promise.resolve([]),
      ]);
      if (canApprove) setAllRequests(reqs);
      if (canViewStock) setStockRows(stock);
      const branchList = await getDynamicBranches({
        existingRequests: reqs,
        existingStock: stock,
      });
      setBranches(branchList);
    } catch (err) {
      console.error("Failed to load admin bin data:", err);
      toast?.error?.("Failed to load bin requests or stock data.");
    } finally {
      setLoadingAllRequests(false);
      setLoadingStock(false);
    }
  }, [canApprove, canViewStock, toast]);

  useEffect(() => {
    let mounted = true;
    const uid = user?.uid || user?.id;
    if (!uid) return () => { mounted = false; };
    (async () => {
      try {
        const list = await getStaffBinRequests(uid);
        if (mounted) setMyRequests(list);
      } catch (err) {
        console.warn("Failed to load staff bin requests:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user]);

  useEffect(() => {
    if (
      activeTab === "admin" ||
      activeTab === "stock" ||
      mobileTab === "approvals" ||
      mobileTab === "stock"
    ) {
      if (!canApprove && !canViewStock) return undefined;
      let mounted = true;
      (async () => {
        try {
          const [reqs, stock] = await Promise.all([
            canApprove ? getAllBinRequests() : Promise.resolve([]),
            canViewStock ? getAllBinStock() : Promise.resolve([]),
          ]);
          if (!mounted) return;
          if (canApprove) setAllRequests(reqs);
          if (canViewStock) setStockRows(stock);
          const branchList = await getDynamicBranches({
            existingRequests: reqs,
            existingStock: stock,
          });
          if (mounted) setBranches(branchList);
        } catch (err) {
          console.error("Failed to load admin bin data:", err);
        }
      })();
      return () => {
        mounted = false;
      };
    }
    return undefined;
  }, [activeTab, mobileTab, canApprove, canViewStock]);

  // Close suggestions dropdown on outside click / touch
  useEffect(() => {
    const handleOutside = (e) => {
      const inDesktop = searchBoxRef.current?.contains(e.target);
      const inMobile = mobileSearchBoxRef.current?.contains(e.target);
      if (!inDesktop && !inMobile) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, []);

  // Debounced model search scoped to selected brand (+ branch binStock for remove actions)
  useEffect(() => {
    if (!selectedBrand) return undefined;

    const isRemove =
      selectedAction === BIN_ACTIONS.DISPLAY_REMOVE ||
      selectedAction === BIN_ACTIONS.DEFECTIVE_REMOVE;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (!isRemove && modelSearch.trim().length < 2) {
        setModelSuggestions([]);
        return;
      }
      setSearchingModels(true);
      try {
        const items = await searchModelsForBinAction({
          searchQuery: modelSearch,
          brand: selectedBrand,
          branch: userBranch,
          action: selectedAction,
        });
        setModelSuggestions(items);
      } catch (err) {
        console.warn("Model search error:", err);
        setModelSuggestions([]);
      } finally {
        setSearchingModels(false);
      }
    }, 200);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [modelSearch, selectedBrand, selectedAction, userBranch]);

  // Fetch current binStock whenever a model is picked
  useEffect(() => {
    if (!selectedModel || !selectedBrand || !userBranch) return undefined;
    let mounted = true;
    (async () => {
      try {
        const st = await getBinStockItem(
          userBranch,
          selectedBrand.key,
          selectedModel.itemCode
        );
        if (mounted) setSelectedModelStock(st);
      } catch (err) {
        console.warn("Stock lookup error:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [selectedModel, selectedBrand, userBranch]);

  const handleBrandChange = (e) => {
    setSelectedBrandKey(e.target.value);
    setSelectedModel(null);
    setSelectedModelStock(null);
    setSelectedRemoveSerials([]);
    setModelSearch("");
    setModelSuggestions([]);
  };

  const handleActionChange = (actionKey) => {
    setSelectedAction(actionKey);
    setSelectedModel(null);
    setSelectedModelStock(null);
    setSelectedRemoveSerials([]);
    setModelSearch("");
    setModelSuggestions([]);
  };

  const handleSelectModel = (item) => {
    setSelectedModel(item);
    setSelectedRemoveSerials([]);
    setModelSearch(item.description || item.itemCode);
    setShowSuggestions(false);
  };

  const handleQuantityChange = (rawVal) => {
    setQuantity(rawVal);
    const n = Number(rawVal);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_BIN_QUANTITY) {
      setSerialInputs((prev) => {
        if (prev.length === n) return prev;
        if (prev.length < n) return [...prev, ...Array(n - prev.length).fill("")];
        return prev.slice(0, n);
      });
      setSelectedRemoveSerials((prev) => (prev.length > n ? prev.slice(0, n) : prev));
    }
  };

  const isRemoveAction =
    selectedAction === BIN_ACTIONS.DISPLAY_REMOVE ||
    selectedAction === BIN_ACTIONS.DEFECTIVE_REMOVE;

  const removeBinMeta = useMemo(() => {
    if (!isRemoveAction || !selectedModelStock) {
      return { availableQty: 0, binSerials: [], legacyAvailable: 0 };
    }
    const isDisp = selectedAction === BIN_ACTIONS.DISPLAY_REMOVE;
    const availableQty = isDisp
      ? Number(selectedModelStock.displayQty) || 0
      : Number(selectedModelStock.defectiveQty) || 0;
    const binSerials = isDisp
      ? selectedModelStock.displaySerials || []
      : selectedModelStock.defectiveSerials || [];
    return {
      availableQty,
      binSerials,
      legacyAvailable: Math.max(0, availableQty - binSerials.length),
    };
  }, [isRemoveAction, selectedAction, selectedModelStock]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasBranch) {
      toast?.error?.(
        "Your account has no assigned store/branch. Contact an administrator."
      );
      return;
    }
    if (!selectedBrand) {
      toast?.error?.("Please select a Brand.");
      return;
    }
    if (!selectedModel) {
      toast?.error?.("Please select a Model from the suggestions.");
      return;
    }
    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      toast?.error?.("Quantity must be a positive whole number.");
      return;
    }
    if (qtyNum > MAX_BIN_QUANTITY) {
      toast?.error?.(`Maximum ${MAX_BIN_QUANTITY} units allowed per request.`);
      return;
    }

    let serialNumbers;
    if (!isRemoveAction) {
      serialNumbers = normalizeSerialNumbers(serialInputs.slice(0, qtyNum));
      if (serialNumbers.length !== qtyNum || serialNumbers.some((s) => !s)) {
        toast?.error?.(`Please enter all ${qtyNum} serial number(s), one per unit.`);
        return;
      }
      if (new Set(serialNumbers).size !== serialNumbers.length) {
        toast?.error?.("Duplicate serial numbers are not allowed.");
        return;
      }
    } else {
      serialNumbers = normalizeSerialNumbers(selectedRemoveSerials);
      if (serialNumbers.length > qtyNum) {
        toast?.error?.("Selected serial numbers cannot exceed the quantity.");
        return;
      }
      const unserializedNeeded = qtyNum - serialNumbers.length;
      if (unserializedNeeded > removeBinMeta.legacyAvailable) {
        toast?.error?.(
          `Please select ${qtyNum - removeBinMeta.legacyAvailable} serial number(s) from the bin.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const reqId = await submitBinRequest({
        brand: selectedBrand,
        model: selectedModel,
        action: selectedAction,
        quantity: qtyNum,
        serialNumbers,
        user,
      });
      toast?.success?.(`Request ${reqId} submitted for approval.`);
      setSelectedModel(null);
      setSelectedModelStock(null);
      setSelectedRemoveSerials([]);
      setSerialInputs([""]);
      setModelSearch("");
      setQuantity("1");
      setMobileTab("history");
      await loadMyRequests();
    } catch (err) {
      toast?.error?.(err.message || "Failed to submit bin update request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (reqItem) => {
    if (processingReqId) return;
    setProcessingReqId(reqItem.id);
    try {
      const res = await processBinRequest({
        requestId: reqItem.id,
        approve: true,
        adminUser: user,
      });
      toast?.success?.(
        `Request ${reqItem.id} approved (Stock: ${res.stockBefore} → ${res.stockAfter}).`
      );
      await loadAdminData();
      await loadMyRequests();
    } catch (err) {
      toast?.error?.(err.message || "Could not approve request.");
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModalReq || processingReqId) return;
    if (!rejectionReason.trim()) {
      toast?.error?.("A rejection reason is mandatory.");
      return;
    }

    setProcessingReqId(rejectModalReq.id);
    try {
      await processBinRequest({
        requestId: rejectModalReq.id,
        approve: false,
        rejectionReason: rejectionReason.trim(),
        adminUser: user,
      });
      toast?.success?.(`Request ${rejectModalReq.id} rejected.`);
      setRejectModalReq(null);
      setRejectionReason("");
      await loadAdminData();
      await loadMyRequests();
    } catch (err) {
      toast?.error?.(err.message || "Could not reject request.");
    } finally {
      setProcessingReqId(null);
    }
  };

  const filteredAdminRequests = useMemo(() => {
    const q = adminSearchQuery.trim().toUpperCase();
    return allRequests.filter((r) => {
      if (adminStatusFilter && r.status !== adminStatusFilter) return false;
      if (adminBranchFilter && r.branch !== adminBranchFilter) return false;
      if (adminBrandFilter && r.brandKey !== adminBrandFilter) return false;
      if (q) {
        const hay = `${r.id || ""} ${r.brandName || ""} ${r.modelName || ""} ${r.modelCode || ""} ${r.requestedByName || ""} ${r.branch || ""} ${(r.serialNumbers || []).join(" ")}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      if (adminFromDate || adminToDate) {
        const dt = getDateValue(r.requestedAt);
        if (!dt) return false;
        if (adminFromDate) {
          const from = new Date(`${adminFromDate}T00:00:00`);
          if (dt < from) return false;
        }
        if (adminToDate) {
          const to = new Date(`${adminToDate}T23:59:59`);
          if (dt > to) return false;
        }
      }
      return true;
    });
  }, [
    allRequests,
    adminStatusFilter,
    adminBranchFilter,
    adminBrandFilter,
    adminFromDate,
    adminToDate,
    adminSearchQuery,
  ]);

  const filteredStockRows = useMemo(() => {
    const q = stockModelFilter.trim().toUpperCase();
    return stockRows.filter((s) => {
      if (stockBranchFilter && s.branch !== stockBranchFilter) return false;
      if (stockBrandFilter && s.brandKey !== stockBrandFilter) return false;
      if (q) {
        const hay = `${s.modelCode || ""} ${s.modelKey || ""} ${s.modelName || ""} ${(s.displaySerials || []).join(" ")} ${(s.defectiveSerials || []).join(" ")}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stockRows, stockBranchFilter, stockBrandFilter, stockModelFilter]);

  const stockSummary = useMemo(() => {
    let totalDisplay = 0;
    let totalDefective = 0;
    const branchSet = new Set();
    filteredStockRows.forEach((s) => {
      totalDisplay += Number(s.displayQty) || 0;
      totalDefective += Number(s.defectiveQty) || 0;
      if (s.branch) branchSet.add(s.branch);
    });
    return {
      totalDisplay,
      totalDefective,
      modelsCount: filteredStockRows.length,
      branchesCount: branchSet.size,
    };
  }, [filteredStockRows]);

  const filteredMyRequests = useMemo(() => {
    const q = historySearchQuery.trim().toUpperCase();
    if (!q) return myRequests;
    return myRequests.filter((r) => {
      const hay = `${r.id || ""} ${r.brandName || ""} ${r.modelName || ""} ${r.modelCode || ""} ${(r.serialNumbers || []).join(" ")}`.toUpperCase();
      return hay.includes(q);
    });
  }, [myRequests, historySearchQuery]);

  const pendingCount = useMemo(
    () => allRequests.filter((r) => r.status === "Pending").length,
    [allRequests]
  );

  const renderSerialSection = () => {
    const qtyNum = Math.min(MAX_BIN_QUANTITY, Math.max(0, Number(quantity) || 0));
    if (!isRemoveAction) {
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-[13px] font-semibold text-[#171a21]">
              Serial Numbers <span className="text-[#c62828]">*</span>
            </label>
            <span className="text-[11px] text-[#555d6b]">
              1 per unit (max {MAX_BIN_QUANTITY})
            </span>
          </div>
          {qtyNum > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Array.from({ length: qtyNum }).map((_, idx) => (
                <input
                  key={idx}
                  type="text"
                  required
                  disabled={!hasBranch || !canCreate}
                  value={serialInputs[idx] || ""}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setSerialInputs((prev) => {
                      const next = [...prev];
                      next[idx] = val;
                      return next;
                    });
                  }}
                  placeholder={`Serial #${idx + 1}`}
                  className="w-full h-11 px-3 rounded-xl border border-[#d5d9e0] bg-white text-sm font-mono uppercase text-[#171a21] focus:outline-none focus:border-[#c62828]"
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    if (!selectedModel) return null;
    const reqCount = Math.max(0, qtyNum - removeBinMeta.legacyAvailable);
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-[13px] font-semibold text-[#171a21]">
            Select Serials from Bin
          </label>
          <span className="text-[11px] text-[#555d6b]">
            Selected {selectedRemoveSerials.length}/{qtyNum}
          </span>
        </div>

        {removeBinMeta.binSerials.length > 0 ? (
          <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-[#f6f7f9] border border-[#e5e7eb] max-h-44 overflow-y-auto">
            {removeBinMeta.binSerials.map((sn) => {
              const checked = selectedRemoveSerials.includes(sn);
              const disabled = !checked && selectedRemoveSerials.length >= qtyNum;
              return (
                <button
                  key={sn}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setSelectedRemoveSerials((prev) =>
                      checked ? prev.filter((x) => x !== sn) : [...prev, sn]
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                    checked
                      ? "bg-[#c62828] border-[#c62828] text-white"
                      : "bg-white border-[#d5d9e0] text-[#171a21]"
                  }`}
                >
                  {sn}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-[#555d6b] p-3 rounded-xl bg-[#f6f7f9] border border-[#e5e7eb]">
            {removeBinMeta.legacyAvailable > 0
              ? `Legacy stock (${removeBinMeta.legacyAvailable} unit(s) without serial numbers) can be removed directly.`
              : "No units available in this bin."}
          </div>
        )}

        {removeBinMeta.legacyAvailable > 0 && removeBinMeta.binSerials.length > 0 && (
          <p className="text-[11px] text-[#555d6b]">
            At least {reqCount} serial(s) required; up to {removeBinMeta.legacyAvailable} legacy unserialized unit(s) can also be removed.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* MOBILE APP UI (< 768px) matching 08-11 design-handoff screens       */}
      {/* =================================================================== */}
      <div className="md:hidden">
        <MobileInnerHeader
          showBack={false}
          title={
            mobileTab === "approvals"
              ? "Admin Approvals"
              : mobileTab === "stock"
                ? "Stock Dashboard"
                : mobileTab === "history"
                  ? "My Requests"
                  : "Bin Update"
          }
          subtitle={
            mobileTab === "approvals"
              ? "Bin update requests"
              : mobileTab === "stock"
                ? "Display and Defective stock"
                : mobileTab === "history"
                  ? "Request history"
                  : hasBranch
                    ? userBranch
                    : "No Branch Assigned"
          }
        />

        {/* 4 Pill Tabs: Request | Approvals | Stock | History */}
        <div className="flex gap-2 overflow-x-auto pb-3">
          {canCreate && (
            <button
              type="button"
              onClick={() => setMobileTab("request")}
              className={`shrink-0 h-11 px-3.5 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
                mobileTab === "request"
                  ? "bg-[#171a21] border-[#171a21] text-white"
                  : "bg-white border-[#e5e7eb] text-[#171a21]"
              }`}
            >
              Request
            </button>
          )}
          {canApprove && (
            <button
              type="button"
              onClick={() => setMobileTab("approvals")}
              className={`shrink-0 h-11 px-3.5 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
                mobileTab === "approvals"
                  ? "bg-[#171a21] border-[#171a21] text-white"
                  : "bg-white border-[#e5e7eb] text-[#171a21]"
              }`}
            >
              Approvals
            </button>
          )}
          {canViewStock && (
            <button
              type="button"
              onClick={() => setMobileTab("stock")}
              className={`shrink-0 h-11 px-3.5 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
                mobileTab === "stock"
                  ? "bg-[#171a21] border-[#171a21] text-white"
                  : "bg-white border-[#e5e7eb] text-[#171a21]"
              }`}
            >
              Stock
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileTab("history")}
            className={`shrink-0 h-11 px-3.5 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
              mobileTab === "history"
                ? "bg-[#171a21] border-[#171a21] text-white"
                : "bg-white border-[#e5e7eb] text-[#171a21]"
            }`}
          >
            History
          </button>
        </div>

        {/* 08-Request.png */}
        {mobileTab === "request" && (
          <form onSubmit={handleSubmit} className="space-y-3 pb-24">
            {!hasBranch && (
              <div className="p-3.5 rounded-2xl bg-[#fee2e2] border border-[#fecaca] flex items-start gap-2.5 text-xs text-[#991b1b]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">No Branch Assigned</p>
                  <p className="mt-0.5">
                    Your account has no assigned store/branch. Contact an administrator before submitting.
                  </p>
                </div>
              </div>
            )}

            {/* Brand Select */}
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#171a21]">
                Brand
              </label>
              <select
                value={selectedBrandKey}
                disabled={!hasBranch || !canCreate || loadingBrands}
                onChange={handleBrandChange}
                className="w-full h-[50px] px-3.5 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828] disabled:bg-[#f6f7f9]"
              >
                <option value="">
                  {loadingBrands ? "Loading brands..." : "Select a brand"}
                </option>
                {brands.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.name || b.key}
                  </option>
                ))}
              </select>
            </div>

            {/* 2x2 Action Grid */}
            <div className="grid grid-cols-2 gap-2">
              {Object.values(BIN_ACTION_META).map((meta) => {
                const isSelected = selectedAction === meta.key;
                return (
                  <button
                    key={meta.key}
                    type="button"
                    disabled={!hasBranch || !canCreate}
                    onClick={() => handleActionChange(meta.key)}
                    className={`min-h-[60px] px-3 py-2 rounded-[14px] border-2 text-left text-[13px] font-bold leading-snug transition-colors cursor-pointer disabled:opacity-50 ${
                      isSelected
                        ? "border-[#c62828] bg-[#fdeaea] text-[#171a21]"
                        : "border-[#e5e7eb] bg-white text-[#171a21]"
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {/* Search Model */}
            <div ref={mobileSearchBoxRef} className="space-y-1.5 relative">
              <label className="block text-[13px] font-semibold text-[#171a21]">
                Search Model
              </label>
              <div className="relative">
                <input
                  type="search"
                  value={modelSearch}
                  disabled={!hasBranch || !canCreate || !selectedBrand}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setModelSearch(e.target.value);
                    setSelectedModel(null);
                    setSelectedModelStock(null);
                    setShowSuggestions(true);
                  }}
                  placeholder={
                    !selectedBrand
                      ? "Select a brand first"
                      : isRemoveAction
                        ? "Search models in bin"
                        : "Type a model name"
                  }
                  className="w-full h-[50px] px-3.5 pr-9 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828] disabled:bg-[#f6f7f9]"
                />
                {searchingModels && (
                  <Loader2 className="w-4 h-4 text-[#c62828] animate-spin absolute right-3.5 top-4" />
                )}
              </div>

              {showSuggestions && selectedBrand && (
                <div className="max-h-52 overflow-y-auto bg-white rounded-[14px] border border-[#e5e7eb] shadow-lg divide-y divide-[#e5e7eb]">
                  {modelSuggestions.length === 0 ? (
                    <div className="p-3 text-xs text-[#555d6b] text-center">
                      {searchingModels
                        ? "Searching models..."
                        : isRemoveAction
                          ? "No matching models with stock > 0."
                          : modelSearch.trim().length < 2
                            ? "Type at least 2 characters."
                            : "No models found for this brand."}
                    </div>
                  ) : (
                    modelSuggestions.map((item) => (
                      <button
                        key={`${item.companyKey}_${item.itemCode}`}
                        type="button"
                        onClick={() => handleSelectModel(item)}
                        className="w-full text-left px-3.5 py-2.5 min-h-[48px] active:bg-rose-50"
                      >
                        <div className="text-sm font-semibold text-[#171a21]">
                          {item.description}
                        </div>
                        <div className="text-xs text-[#555d6b] mt-0.5">
                          Code: {item.itemCode}
                          {item.fromBinStock &&
                            ` · Display: ${item.displayQty} · Defective: ${item.defectiveQty}`}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {selectedModel && (
                <div className="p-3 rounded-[14px] bg-white border border-[#e5e7eb] text-xs">
                  <div className="font-bold text-[#171a21]">
                    {selectedModel.description}
                  </div>
                  <div className="text-[#555d6b] mt-1">
                    Code: {selectedModel.itemCode}
                    {selectedModelStock &&
                      ` · Display: ${selectedModelStock.displayQty} · Defective: ${selectedModelStock.defectiveQty}`}
                  </div>
                </div>
              )}
            </div>

            {/* Quantity */}
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#171a21]">
                Quantity
              </label>
              <input
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                min="1"
                max={MAX_BIN_QUANTITY}
                step="1"
                required
                disabled={!hasBranch || !canCreate}
                value={quantity}
                onChange={(e) => handleQuantityChange(e.target.value)}
                className="w-full h-[50px] px-3.5 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828]"
              />
            </div>

            {renderSerialSection()}

            {/* Sticky Bottom Submit Bar above Bottom Tabs */}
            <div className="fixed bottom-[calc(66px+env(safe-area-inset-bottom))] left-0 right-0 z-20 bg-white border-t border-[#e5e7eb] px-4 py-2.5">
              <button
                type="submit"
                disabled={!hasBranch || !canCreate || submitting || !isOnline}
                className="w-full h-[52px] rounded-2xl bg-[#c62828] text-white text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                <span>
                  {!isOnline
                    ? "No internet connection"
                    : submitting
                      ? "Submitting..."
                      : "Submit Request"}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* 09-Requests.png (Approvals) */}
        {mobileTab === "approvals" && canApprove && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={adminSearchQuery}
                onChange={(e) => setAdminSearchQuery(e.target.value)}
                placeholder="Search requests"
                className="flex-1 h-12 px-3.5 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828]"
              />
              <button
                type="button"
                onClick={() => setMobileFilterSheetOpen(true)}
                aria-label="Filter requests"
                className="w-12 h-12 rounded-[14px] border border-[#d5d9e0] bg-white flex items-center justify-center text-[#171a21] shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>

            {loadingAllRequests && allRequests.length === 0 ? (
              <MobileCardSkeleton count={3} />
            ) : filteredAdminRequests.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
                No requests match the selected filters.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredAdminRequests.map((req) => {
                  const meta = BIN_ACTION_META[req.action];
                  return (
                    <div
                      key={req.id}
                      className="bg-white rounded-2xl border border-[#e5e7eb] p-3.5 space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#555d6b]">
                            {req.id}
                          </span>
                          <MobileStatusPill status={req.status} />
                        </div>
                        <div className="text-sm font-bold text-[#171a21] mt-1">
                          {req.brandName} · {req.modelName}
                        </div>
                        <div className="text-xs text-[#555d6b] mt-0.5">
                          {meta?.label || req.action} · Qty {req.quantity} · {req.requestedByName}, {req.branch}
                        </div>
                        {Array.isArray(req.serialNumbers) && req.serialNumbers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {req.serialNumbers.map((sn) => (
                              <span
                                key={sn}
                                className="px-2 py-0.5 rounded bg-[#f6f7f9] border border-[#e5e7eb] text-[10px] font-mono text-[#171a21]"
                              >
                                {sn}
                              </span>
                            ))}
                          </div>
                        )}
                        {req.status === "Rejected" && req.rejectionReason && (
                          <div className="text-xs text-[#991b1b] font-medium mt-1">
                            Reason: {req.rejectionReason}
                          </div>
                        )}
                      </div>

                      {req.status === "Pending" && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={Boolean(processingReqId) || !isOnline}
                            onClick={() => {
                              setRejectModalReq(req);
                              setRejectionReason("");
                            }}
                            className="h-11 rounded-[14px] bg-white border border-[#f5c2c7] text-[#c62828] text-sm font-bold disabled:opacity-50 cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(processingReqId) || !isOnline}
                            onClick={() => handleApprove(req)}
                            className="h-11 rounded-[14px] bg-[#171a21] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                          >
                            Approve
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <MobileFilterSheet
              isOpen={mobileFilterSheetOpen}
              onClose={() => setMobileFilterSheetOpen(false)}
              title="Filters"
              subtitle="Filter bin update requests"
              onReset={() => {
                setAdminStatusFilter("Pending");
                setAdminBranchFilter("");
                setAdminBrandFilter("");
                setAdminFromDate("");
                setAdminToDate("");
              }}
            >
              <Select
                label="Status"
                value={adminStatusFilter}
                onChange={(e) => setAdminStatusFilter(e.target.value)}
                placeholder="All Statuses"
                options={["Pending", "Approved", "Rejected"]}
              />
              <Select
                label="Branch"
                value={adminBranchFilter}
                onChange={(e) => setAdminBranchFilter(e.target.value)}
                placeholder="All Branches"
                options={branches}
              />
              <Select
                label="Brand"
                value={adminBrandFilter}
                onChange={(e) => setAdminBrandFilter(e.target.value)}
                placeholder="All Brands"
                options={brands.map((b) => ({
                  value: b.key,
                  label: b.name || b.key,
                }))}
              />
              <Input
                label="Start Date"
                type="date"
                value={adminFromDate}
                onChange={(e) => setAdminFromDate(e.target.value)}
              />
              <Input
                label="End Date"
                type="date"
                value={adminToDate}
                onChange={(e) => setAdminToDate(e.target.value)}
              />
            </MobileFilterSheet>
          </div>
        )}

        {/* 10-Stock.png (Stock Dashboard) */}
        {mobileTab === "stock" && canViewStock && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-3.5">
                <div className="text-xs text-[#555d6b]">Total Display</div>
                <div className="text-2xl font-extrabold text-[#171a21] font-heading mt-0.5 tabular-nums">
                  {stockSummary.totalDisplay}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-3.5">
                <div className="text-xs text-[#555d6b]">Total Defective</div>
                <div className="text-2xl font-extrabold text-[#171a21] font-heading mt-0.5 tabular-nums">
                  {stockSummary.totalDefective}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-3.5">
                <div className="text-xs text-[#555d6b]">Models Tracked</div>
                <div className="text-2xl font-extrabold text-[#171a21] font-heading mt-0.5 tabular-nums">
                  {stockSummary.modelsCount}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-3.5">
                <div className="text-xs text-[#555d6b]">Active Branches</div>
                <div className="text-2xl font-extrabold text-[#171a21] font-heading mt-0.5 tabular-nums">
                  {stockSummary.branchesCount}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={stockModelFilter}
                onChange={(e) => setStockModelFilter(e.target.value)}
                placeholder="Filter by model or code"
                className="flex-1 h-12 px-3.5 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828]"
              />
              <button
                type="button"
                onClick={() => setMobileStockFilterOpen(true)}
                aria-label="Filter stock"
                className="w-12 h-12 rounded-[14px] border border-[#d5d9e0] bg-white flex items-center justify-center text-[#171a21] shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>

            {loadingStock && stockRows.length === 0 ? (
              <MobileCardSkeleton count={3} />
            ) : filteredStockRows.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
                No stock records found.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredStockRows.map((row) => (
                  <div
                    key={row.id}
                    className="bg-white rounded-2xl border border-[#e5e7eb] px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[#171a21] truncate">
                        {row.brandName} · {row.modelName}
                      </div>
                      <div className="text-xs text-[#555d6b] truncate mt-0.5">
                        {row.branch} · {formatTimestamp(row.updatedAt)}
                      </div>
                      {((row.displaySerials?.length > 0) || (row.defectiveSerials?.length > 0)) && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {(row.displaySerials || []).map((sn) => (
                            <span key={`d-${sn}`} className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-mono">
                              D:{sn}
                            </span>
                          ))}
                          {(row.defectiveSerials || []).map((sn) => (
                            <span key={`f-${sn}`} className="px-1.5 py-0.5 rounded bg-rose-50 text-[#c62828] text-[10px] font-mono">
                              F:{sn}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#171a21] whitespace-nowrap shrink-0 tabular-nums">
                      Display {row.displayQty} · Def {row.defectiveQty}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <MobileFilterSheet
              isOpen={mobileStockFilterOpen}
              onClose={() => setMobileStockFilterOpen(false)}
              title="Filter Stock"
              subtitle="Filter Display and Defective stock"
              onReset={() => {
                setStockBranchFilter("");
                setStockBrandFilter("");
              }}
            >
              <Select
                label="Branch"
                value={stockBranchFilter}
                onChange={(e) => setStockBranchFilter(e.target.value)}
                placeholder="All Branches"
                options={branches}
              />
              <Select
                label="Brand"
                value={stockBrandFilter}
                onChange={(e) => setStockBrandFilter(e.target.value)}
                placeholder="All Brands"
                options={brands.map((b) => ({
                  value: b.key,
                  label: b.name || b.key,
                }))}
              />
            </MobileFilterSheet>
          </div>
        )}

        {/* 11-BinHistory.png (My Requests History) */}
        {mobileTab === "history" && (
          <div className="space-y-2.5">
            {loadingMyRequests && myRequests.length === 0 ? (
              <MobileCardSkeleton count={3} />
            ) : myRequests.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
                No bin update requests yet.
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8c95a3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearchQuery}
                    onChange={(e) => setHistorySearchQuery(e.target.value)}
                    placeholder="Search history or serial number..."
                    className="w-full h-11 pl-10 pr-3 rounded-2xl bg-white border border-[#e5e7eb] text-sm text-[#171a21] outline-none focus:border-[#c62828]"
                  />
                </div>
                {filteredMyRequests.map((req) => {
                  const meta = BIN_ACTION_META[req.action];
                  return (
                    <div
                      key={req.id}
                      className="bg-white rounded-2xl border border-[#e5e7eb] px-3.5 py-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="text-sm font-bold text-[#171a21] leading-snug">
                          {req.brandName} · {req.modelName}
                        </div>
                        <MobileStatusPill status={req.status} />
                      </div>
                      <div className="text-xs text-[#555d6b] mt-1">
                        {meta?.label || req.action} · Qty {req.quantity}
                      </div>
                      {Array.isArray(req.serialNumbers) && req.serialNumbers.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {req.serialNumbers.map((sn) => (
                            <span
                              key={sn}
                              className="px-2 py-0.5 rounded bg-[#f6f7f9] border border-[#e5e7eb] text-[10px] font-mono text-[#171a21]"
                            >
                              {sn}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="text-xs text-[#555d6b] mt-0.5">
                        {req.id} · {formatTimestamp(req.requestedAt)}
                        {req.status === "Rejected" && req.rejectionReason
                          ? ` · Reason: ${req.rejectionReason}`
                          : ""}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* DESKTOP VIEW (>= 768px)                                             */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-6">
      <PageHeader
        title="Display / Defective Bin Update"
        description="Submit Display & Defective bin stock movements, review approvals, and monitor branch stock"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-rose-100 text-xs font-semibold text-[#202124]">
          <Building2 className="w-3.5 h-3.5 text-[#E53935]" />
          <span>{hasBranch ? userBranch : "No Branch Assigned"}</span>
        </div>
      </PageHeader>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("staff")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === "staff"
              ? "bg-[#E53935] text-white shadow-2xs"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Request & History</span>
        </button>

        {canApprove && (
          <button
            type="button"
            onClick={() => setActiveTab("admin")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "admin"
                ? "bg-[#E53935] text-white shadow-2xs"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Approvals</span>
            {pendingCount > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[11px] rounded-full font-bold ${
                  activeTab === "admin"
                    ? "bg-white text-[#E53935]"
                    : "bg-[#FFF1F0] text-[#E53935]"
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>
        )}

        {canViewStock && (
          <button
            type="button"
            onClick={() => setActiveTab("stock")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "stock"
                ? "bg-[#E53935] text-white shadow-2xs"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>Stock Dashboard</span>
          </button>
        )}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: STAFF PANEL + MY REQUEST HISTORY */}
      {/* ===================================================================== */}
      {activeTab === "staff" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Staff Request Form */}
          <div className={`lg:col-span-5 p-5 sm:p-6 ${CARD}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#202124]">
                  New Bin Update Request
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Stock updates only after Admin approval.
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#E53935] flex items-center justify-center">
                <Package className="w-5 h-5" />
              </div>
            </div>

            {!hasBranch && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">No Branch Assigned</p>
                  <p className="mt-0.5">
                    Your account does not have an assigned store/branch. You cannot submit requests until an administrator assigns your branch.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Branch (Read-only) */}
              <div>
                <label className="block text-xs font-semibold text-[#202124] mb-1.5">
                  Branch (Assigned)
                </label>
                <div className="h-9 px-3.5 rounded-lg border border-gray-200 bg-gray-50 flex items-center gap-2 text-sm text-gray-700 font-medium">
                  <Building2 className="w-4 h-4 text-gray-400" />
                  <span>{hasBranch ? userBranch : "Not assigned"}</span>
                </div>
              </div>

              {/* 1. Brand */}
              <Select
                label="1. Select Brand"
                required
                disabled={!hasBranch || !canCreate || loadingBrands}
                value={selectedBrandKey}
                onChange={handleBrandChange}
                placeholder={loadingBrands ? "Loading brands..." : "Choose a brand"}
                options={brands.map((b) => ({
                  value: b.key,
                  label: b.name || b.key,
                }))}
              />

              {/* 2. Action */}
              <div>
                <label className="block text-xs font-semibold text-[#202124] mb-1.5">
                  2. Select Action <span className="text-[#E53935]">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(BIN_ACTION_META).map((meta) => {
                    const isSelected = selectedAction === meta.key;
                    const Icon = meta.deltaSign > 0 ? PlusCircle : MinusCircle;
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        disabled={!hasBranch || !canCreate}
                        onClick={() => handleActionChange(meta.key)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isSelected
                            ? "border-[#E53935] bg-[#FFF1F0] ring-1 ring-[#E53935]"
                            : "border-gray-200 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? "text-[#E53935]" : "text-gray-400"
                            }`}
                          />
                          <span
                            className={`text-xs font-bold ${
                              isSelected ? "text-[#E53935]" : "text-[#202124]"
                            }`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Model Search with Autocomplete */}
              <div ref={searchBoxRef} className="relative">
                <label className="block text-xs font-semibold text-[#202124] mb-1.5">
                  3. Search Model <span className="text-[#E53935]">*</span>
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={modelSearch}
                    disabled={!hasBranch || !canCreate || !selectedBrand}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setModelSearch(e.target.value);
                      setSelectedModel(null);
                      setSelectedModelStock(null);
                      setShowSuggestions(true);
                    }}
                    placeholder={
                      !selectedBrand
                        ? "Select a brand first..."
                        : isRemoveAction
                          ? "Search models in your branch bin..."
                          : "Type model name or item code..."
                    }
                    className="w-full h-9 pl-9 pr-8 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#E53935] focus:ring-1 focus:ring-[#E53935] disabled:bg-gray-50 disabled:text-gray-400"
                  />
                  {searchingModels && (
                    <Loader2 className="w-4 h-4 text-[#E53935] animate-spin absolute right-2.5 top-2.5" />
                  )}
                </div>

                {showSuggestions && selectedBrand && (
                  <div className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white rounded-xl border border-gray-200 shadow-lg z-30">
                    {modelSuggestions.length === 0 ? (
                      <div className="p-3 text-xs text-gray-500 text-center">
                        {searchingModels
                          ? "Searching models..."
                          : isRemoveAction
                            ? "No matching models with stock > 0 in this branch bin."
                            : modelSearch.trim().length < 2
                              ? "Type at least 2 characters to search models."
                              : "No matching models found for this brand."}
                      </div>
                    ) : (
                      modelSuggestions.map((item) => (
                        <button
                          key={`${item.companyKey}_${item.itemCode}`}
                          type="button"
                          onClick={() => handleSelectModel(item)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-rose-50/70 border-b border-gray-100 last:border-b-0 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-[#202124] line-clamp-1">
                            {item.description}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#6B7280]">
                            <span>Code: {item.itemCode}</span>
                            {item.fromBinStock && (
                              <span className="text-[#E53935] font-medium">
                                Display: {item.displayQty} · Defective: {item.defectiveQty}
                              </span>
                            )}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {selectedModel && (
                  <div className="mt-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                    <div className="font-semibold text-[#202124]">
                      {selectedModel.description}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[#6B7280]">
                      <span>Code: {selectedModel.itemCode}</span>
                      {selectedModelStock && (
                        <>
                          <span>
                            Display Bin:{" "}
                            <strong className="text-[#202124]">
                              {selectedModelStock.displayQty}
                            </strong>
                          </span>
                          <span>
                            Defective Bin:{" "}
                            <strong className="text-[#202124]">
                              {selectedModelStock.defectiveQty}
                            </strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Quantity */}
              <Input
                label="4. Quantity"
                type="number"
                min="1"
                max={MAX_BIN_QUANTITY}
                step="1"
                required
                disabled={!hasBranch || !canCreate}
                value={quantity}
                onChange={(e) => handleQuantityChange(e.target.value)}
                placeholder={`Enter positive whole number (max ${MAX_BIN_QUANTITY})`}
              />

              {renderSerialSection()}

              <Button
                type="submit"
                className="w-full"
                loading={submitting}
                disabled={!hasBranch || !canCreate || submitting}
              >
                Submit Request
              </Button>
            </form>
          </div>

          {/* Staff Request History */}
          <div className={`lg:col-span-7 p-5 sm:p-6 ${CARD}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#202124]">
                  My Request History
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Track status and rejection reasons for your submitted bin updates.
                </p>
              </div>
              <button
                type="button"
                onClick={loadMyRequests}
                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingMyRequests ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {loadingMyRequests && myRequests.length === 0 ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
              </div>
            ) : myRequests.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#6B7280]">
                You have not submitted any bin update requests yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
                      <th className="py-2.5 pr-3">Request ID</th>
                      <th className="py-2.5 pr-3">Brand / Model</th>
                      <th className="py-2.5 pr-3">Action</th>
                      <th className="py-2.5 pr-3 text-right">Qty</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Date & Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {myRequests.map((req) => {
                      const meta = BIN_ACTION_META[req.action];
                      return (
                        <tr key={req.id} className="hover:bg-gray-50/70">
                          <td className="py-3 pr-3 font-bold text-[#202124] whitespace-nowrap">
                            {req.id}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-[#202124]">
                              {req.modelName}
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              {req.brandName} · Code: {req.modelCode}
                            </div>
                            {Array.isArray(req.serialNumbers) && req.serialNumbers.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {req.serialNumbers.map((sn) => (
                                  <span
                                    key={sn}
                                    className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-mono text-[#202124]"
                                  >
                                    {sn}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                                meta?.badgeClass || "bg-gray-50 text-gray-700 border-gray-200"
                              }`}
                            >
                              {meta?.label || req.action}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-[#202124] tabular-nums">
                            {req.quantity}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <StatusBadge status={req.status} />
                          </td>
                          <td className="py-3 text-[11px] text-[#6B7280]">
                            <div>{formatTimestamp(req.requestedAt)}</div>
                            {req.status === "Rejected" && req.rejectionReason && (
                              <div className="mt-1 text-red-600 font-medium">
                                Reason: {req.rejectionReason}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ADMIN APPROVAL PANEL */}
      {/* ===================================================================== */}
      {activeTab === "admin" && canApprove && (
        <div className={`p-5 sm:p-6 space-y-5 ${CARD}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Staff Bin Update Requests
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Approve or reject Pending requests. Stock updates atomically only upon approval.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer self-start"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingAllRequests ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Select
              label="Status"
              value={adminStatusFilter}
              onChange={(e) => setAdminStatusFilter(e.target.value)}
              placeholder="All Statuses"
              options={["Pending", "Approved", "Rejected"]}
            />
            <Select
              label="Branch"
              value={adminBranchFilter}
              onChange={(e) => setAdminBranchFilter(e.target.value)}
              placeholder="All Branches"
              options={branches}
            />
            <Select
              label="Brand"
              value={adminBrandFilter}
              onChange={(e) => setAdminBrandFilter(e.target.value)}
              placeholder="All Brands"
              options={brands.map((b) => ({
                value: b.key,
                label: b.name || b.key,
              }))}
            />
            <Input
              label="From Date"
              type="date"
              value={adminFromDate}
              onChange={(e) => setAdminFromDate(e.target.value)}
            />
            <Input
              label="To Date"
              type="date"
              value={adminToDate}
              onChange={(e) => setAdminToDate(e.target.value)}
            />
          </div>

          {loadingAllRequests && allRequests.length === 0 ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
            </div>
          ) : filteredAdminRequests.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B7280]">
              No requests match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
                    <th className="py-2.5 pr-3">Request</th>
                    <th className="py-2.5 pr-3">Staff & Branch</th>
                    <th className="py-2.5 pr-3">Brand / Model</th>
                    <th className="py-2.5 pr-3">Action</th>
                    <th className="py-2.5 pr-3 text-right">Qty</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filteredAdminRequests.map((req) => {
                    const meta = BIN_ACTION_META[req.action];
                    const isBusy = processingReqId === req.id;
                    return (
                      <tr key={req.id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="font-bold text-[#202124]">{req.id}</div>
                          <div className="text-[11px] text-[#6B7280]">
                            {formatTimestamp(req.requestedAt)}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#202124]">
                            {req.requestedByName}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {req.branch}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#202124]">
                            {req.modelName}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {req.brandName} · Code: {req.modelCode}
                          </div>
                          {Array.isArray(req.serialNumbers) && req.serialNumbers.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {req.serialNumbers.map((sn) => (
                                <span
                                  key={sn}
                                  className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-mono text-[#202124]"
                                >
                                  {sn}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                              meta?.badgeClass || "bg-gray-50 text-gray-700 border-gray-200"
                            }`}
                          >
                            {meta?.label || req.action}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-right font-bold text-[#202124] tabular-nums">
                          {req.quantity}
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge status={req.status} />
                          {req.status === "Rejected" && req.rejectionReason && (
                            <div className="text-[11px] text-red-600 mt-1 max-w-[200px]">
                              {req.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {req.status === "Pending" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={Boolean(processingReqId) || !isOnline}
                                title={!isOnline ? "No internet connection" : undefined}
                                onClick={() => handleApprove(req)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingReqId) || !isOnline}
                                title={!isOnline ? "No internet connection" : undefined}
                                onClick={() => {
                                  setRejectModalReq(req);
                                  setRejectionReason("");
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-gray-500">
                              By {req.reviewedByName || "Admin"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: STOCK DASHBOARD (ADMIN) */}
      {/* ===================================================================== */}
      {activeTab === "stock" && canViewStock && (
        <div className="space-y-5">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className={`p-4 ${CARD}`}>
              <div className="text-xs font-medium text-[#6B7280]">Total Display Stock</div>
              <div className="text-2xl font-extrabold text-[#202124] mt-1 tabular-nums">
                {stockSummary.totalDisplay.toLocaleString("en-IN")}
              </div>
            </div>
            <div className={`p-4 ${CARD}`}>
              <div className="text-xs font-medium text-[#6B7280]">Total Defective Stock</div>
              <div className="text-2xl font-extrabold text-[#E53935] mt-1 tabular-nums">
                {stockSummary.totalDefective.toLocaleString("en-IN")}
              </div>
            </div>
            <div className={`p-4 ${CARD}`}>
              <div className="text-xs font-medium text-[#6B7280]">Models Tracked</div>
              <div className="text-2xl font-extrabold text-[#202124] mt-1 tabular-nums">
                {stockSummary.modelsCount.toLocaleString("en-IN")}
              </div>
            </div>
            <div className={`p-4 ${CARD}`}>
              <div className="text-xs font-medium text-[#6B7280]">Active Branches</div>
              <div className="text-2xl font-extrabold text-[#202124] mt-1 tabular-nums">
                {stockSummary.branchesCount.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          <div className={`p-5 sm:p-6 space-y-5 ${CARD}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#202124]">
                  Display & Defective Stock
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Live bin inventory per Branch, Brand, and Model.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAdminData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer self-start"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingStock ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                label="Filter by Branch"
                value={stockBranchFilter}
                onChange={(e) => setStockBranchFilter(e.target.value)}
                placeholder="All Branches"
                options={branches}
              />
              <Select
                label="Filter by Brand"
                value={stockBrandFilter}
                onChange={(e) => setStockBrandFilter(e.target.value)}
                placeholder="All Brands"
                options={brands.map((b) => ({
                  value: b.key,
                  label: b.name || b.key,
                }))}
              />
              <Input
                label="Filter by Model / Code"
                type="text"
                value={stockModelFilter}
                onChange={(e) => setStockModelFilter(e.target.value)}
                placeholder="Search model name or code..."
              />
            </div>

            {loadingStock && stockRows.length === 0 ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
              </div>
            ) : filteredStockRows.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#6B7280]">
                No bin stock records found matching these filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
                      <th className="py-2.5 pr-3">Branch</th>
                      <th className="py-2.5 pr-3">Brand</th>
                      <th className="py-2.5 pr-3">Model</th>
                      <th className="py-2.5 pr-3 text-right">Display Bin</th>
                      <th className="py-2.5 pr-3 text-right">Defective Bin</th>
                      <th className="py-2.5">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {filteredStockRows.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50/70">
                        <td className="py-3 pr-3 font-semibold text-[#202124] whitespace-nowrap">
                          {row.branch}
                        </td>
                        <td className="py-3 pr-3 text-[#6B7280] whitespace-nowrap">
                          {row.brandName}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#202124]">
                            {row.modelName}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            Code: {row.modelCode}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right font-bold text-blue-700 tabular-nums">
                          <div>{row.displayQty}</div>
                          {Array.isArray(row.displaySerials) && row.displaySerials.length > 0 && (
                            <div className="text-[10px] font-mono font-normal text-gray-500 mt-0.5 max-w-[160px] ml-auto truncate" title={row.displaySerials.join(", ")}>
                              {row.displaySerials.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right font-bold text-[#E53935] tabular-nums">
                          <div>{row.defectiveQty}</div>
                          {Array.isArray(row.defectiveSerials) && row.defectiveSerials.length > 0 && (
                            <div className="text-[10px] font-mono font-normal text-gray-500 mt-0.5 max-w-[160px] ml-auto truncate" title={row.defectiveSerials.join(", ")}>
                              {row.defectiveSerials.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-[11px] text-[#6B7280] whitespace-nowrap">
                          {formatTimestamp(row.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* REJECTION REASON MODAL (SHARED MOBILE + DESKTOP)                    */}
      {/* =================================================================== */}
      </div>
      <Modal
        isOpen={Boolean(rejectModalReq)}
        onClose={() => {
          if (!processingReqId) {
            setRejectModalReq(null);
            setRejectionReason("");
          }
        }}
        title="Reject Bin Update Request"
        description={
          rejectModalReq
            ? `${rejectModalReq.id} — ${rejectModalReq.modelName} (Qty: ${rejectModalReq.quantity})`
            : ""
        }
        size="sm"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#202124] mb-1.5">
              Rejection Reason <span className="text-[#E53935]">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Provide a clear reason for rejecting this request..."
              className="w-full rounded-lg border border-[#E5E7EB] p-3 text-sm text-[#202124] focus:outline-none focus:border-[#E53935] focus:ring-1 focus:ring-[#E53935]"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(processingReqId)}
              onClick={() => {
                setRejectModalReq(null);
                setRejectionReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={Boolean(processingReqId)}
              disabled={!rejectionReason.trim() || Boolean(processingReqId) || !isOnline}
            >
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BinUpdatePage;
