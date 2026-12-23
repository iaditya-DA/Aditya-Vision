import { useState, useMemo, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { PackagePlus, Loader2, Trash2, CheckSquare, X, SlidersHorizontal, Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Button from "../../components/common/Button";
import SearchBar from "../../components/common/SearchBar";
import Select from "../../components/common/Select";
import DateRangeFilter from "../../components/common/DateRangeFilter";
import DeliveriesTable from "../../components/deliveries/DeliveriesTable";
import Pagination from "../../components/common/Pagination";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import MobileInnerHeader from "../../components/mobile/MobileInnerHeader";
import MobileStatusPill from "../../components/mobile/MobileStatusPill";
import MobileCardSkeleton from "../../components/mobile/MobileCardSkeleton";
import MobileFilterSheet from "../../components/mobile/MobileFilterSheet";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { usePaymentStatus } from "../../hooks/usePaymentStatus";
import { deliveryStatuses } from "../../constants/appConstants";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getDeliveriesPaged } from "../../services/deliveryService";
import { getActiveDrivers } from "../../services/driverService";
import { deleteDelivery, deleteDeliveriesBulk } from "../../services/deleteService";
import StaleRefreshNotice from "../../components/common/StaleRefreshNotice";
import { getSwrCache, setSwrCache } from "../../utils/swrCache";

const Deliveries = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user: currentUser, isSuperAdmin, hasPermission } = useAuth();
  const { getPaymentStatus } = usePaymentStatus();
  const canDelete = isSuperAdmin || hasPermission("deliveries.delete") || hasPermission("deliveries");
  const canCreate = isSuperAdmin || hasPermission("deliveries.create") || hasPermission("deliveries");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const querySearchParam = searchParams.get("search") || "";

  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshStale, setRefreshStale] = useState(false);
  const [activeDrivers, setActiveDrivers] = useState([]);

  // Selection & Delete State
  const [selectedDeliveryIds, setSelectedDeliveryIds] = useState([]);
  const [singleDeleteTarget, setSingleDeleteTarget] = useState(null);
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters state
  const [searchQuery, setSearchQuery] = useState(querySearchParam);
  const [statusFilter, setStatusFilter] = useState("");
  const [driverFilter, setDriverFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadData = useCallback(async () => {
    const uid = currentUser?.uid || currentUser?.id;
    const cacheKey = `deliveries:${statusFilter}:${paymentStatusFilter}:${driverFilter}:${startDate}:${endDate}`;
    const cached = getSwrCache(uid, cacheKey);
    const hasCached = Boolean(cached?.data);
    if (hasCached) {
      setDeliveries(cached.data.deliveries || []);
      setActiveDrivers(cached.data.activeDrivers || []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setRefreshStale(false);

    try {
      const [delResult, driversList] = await Promise.all([
        getDeliveriesPaged({
          status: statusFilter,
          paymentStatus: paymentStatusFilter,
          driverId: driverFilter,
          startDate,
          endDate,
          pageSize: 100, // Fetch up to 100 recent rows for smooth client filtering
        }),
        getActiveDrivers(),
      ]);
      setDeliveries(delResult.deliveries);
      setActiveDrivers(driversList);
      setSwrCache(uid, cacheKey, {
        deliveries: delResult.deliveries,
        activeDrivers: driversList,
      });
    } catch (err) {
      console.warn("Deliveries load error:", err);
      if (hasCached) {
        setRefreshStale(true);
      } else {
        toast.error("Could not load deliveries");
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, paymentStatusFilter, driverFilter, startDate, endDate, toast, currentUser]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadData();
    });
  }, [loadData]);

  // Client-side search across loaded rows
  const filteredDeliveries = useMemo(() => {
    if (!searchQuery.trim()) return deliveries;
    const q = searchQuery.toLowerCase().trim();
    return deliveries.filter((d) => {
      const idMatch = d.id?.toLowerCase().includes(q);
      const invMatch = d.invoiceNumber?.toLowerCase().includes(q);
      const custMatch = d.customerName?.toLowerCase().includes(q);
      const mobMatch = d.customerMobile?.includes(q);
      const prodMatch = d.productName?.toLowerCase().includes(q);
      const drvMatch = d.driverName?.toLowerCase().includes(q);
      return idMatch || invMatch || custMatch || mobMatch || prodMatch || drvMatch;
    });
  }, [deliveries, searchQuery]);

  const totalPages = Math.ceil(filteredDeliveries.length / pageSize) || 1;
  const paginatedDeliveries = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredDeliveries.slice(start, start + pageSize);
  }, [filteredDeliveries, currentPage, pageSize]);

  const handleConfirmSingleDelete = async ({ reason } = {}) => {
    if (!singleDeleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteDelivery(singleDeleteTarget.id, currentUser, reason);
      setDeliveries((prev) => prev.filter((d) => d.id !== singleDeleteTarget.id));
      setSelectedDeliveryIds((prev) => prev.filter((id) => id !== singleDeleteTarget.id));
      toast.success(`Delivery #${singleDeleteTarget.id} deleted successfully`);
      setSingleDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || "Failed to delete delivery");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async ({ reason } = {}) => {
    if (!selectedDeliveryIds.length) return;
    setIsDeleting(true);
    try {
      const result = await deleteDeliveriesBulk(selectedDeliveryIds, currentUser, reason);
      const deletedSet = new Set(selectedDeliveryIds);
      setDeliveries((prev) => prev.filter((d) => !deletedSet.has(d.id)));
      setSelectedDeliveryIds([]);
      setBulkDeleteDialogOpen(false);
      toast.success(`Successfully deleted ${result.count} deliveries`);
    } catch (err) {
      toast.error(err.message || "Bulk deletion failed");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* MOBILE VIEW (< 768px) matching 12-Deliveries.png                    */}
      {/* =================================================================== */}
      <div className="md:hidden pb-20 space-y-3">
        <MobileInnerHeader
          fallbackTo="/dashboard"
          title="Customer Deliveries"
          subtitle="Track and manage orders"
        />

        <StaleRefreshNotice visible={refreshStale} onRetry={loadData} />

        <div className="flex items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Invoice, customer, ID"
            className="flex-1 h-12 px-3.5 rounded-[14px] border border-[#d5d9e0] bg-white text-base text-[#171a21] focus:outline-none focus:border-[#c62828]"
          />
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            aria-label="Filter deliveries"
            className="w-12 h-12 rounded-[14px] border border-[#d5d9e0] bg-white flex items-center justify-center text-[#171a21] shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* Status Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["", "Assigned", "In Transit", "Delivered"].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st || "all"}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setCurrentPage(1);
                }}
                className={`shrink-0 h-11 px-4 rounded-full border text-[13px] font-semibold cursor-pointer ${
                  active
                    ? "bg-[#171a21] border-[#171a21] text-white"
                    : "bg-white border-[#e5e7eb] text-[#171a21]"
                }`}
              >
                {st || "All"}
              </button>
            );
          })}
        </div>

        {loading ? (
          <MobileCardSkeleton count={4} />
        ) : filteredDeliveries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
            No delivery records found.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDeliveries.slice(0, 30).map((del) => {
              const totalCharges =
                del.totalCharges ||
                (Number(del.deliveryCharges) || 0) +
                  (Number(del.additionalCharges) || 0);
              const pStatus = del.paymentSummary?.status || getPaymentStatus(del);
              return (
                <button
                  key={del.id}
                  type="button"
                  onClick={() => navigate(`/deliveries/${del.id}`)}
                  className="w-full text-left bg-white rounded-2xl border border-[#e5e7eb] px-3.5 py-3 active:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#171a21] truncate">
                      {del.customerName || "Customer"}
                    </span>
                    <MobileStatusPill status={del.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span className="text-xs text-[#555d6b] truncate">
                      {del.productName || del.category} · {del.driverName || "Unassigned"}
                    </span>
                    <span className="text-sm font-bold text-[#171a21] tabular-nums shrink-0">
                      {formatCurrency(totalCharges)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#555d6b] mt-1 truncate">
                    {del.id} · {del.invoiceNumber} · {formatDate(del.deliveryDate)} · {pStatus}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {canCreate && (
          <div className="fixed bottom-[calc(66px+env(safe-area-inset-bottom))] left-0 right-0 z-20 px-4 py-2.5 bg-[#f6f7f9]/90 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => navigate("/deliveries/new")}
              className="w-full h-[52px] rounded-2xl bg-[#171a21] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>Create Delivery</span>
            </button>
          </div>
        )}

        <MobileFilterSheet
          isOpen={mobileFilterOpen}
          onClose={() => setMobileFilterOpen(false)}
          title="Filters"
          subtitle="Filter customer deliveries"
          onReset={() => {
            setStatusFilter("");
            setPaymentStatusFilter("");
            setDriverFilter("");
            setStartDate("");
            setEndDate("");
            setSearchQuery("");
            setCurrentPage(1);
          }}
        >
          <Select
            label="Status"
            value={statusFilter}
            placeholder=""
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All Delivery Statuses" },
              ...deliveryStatuses.map((s) => ({ value: s, label: s })),
            ]}
          />
          <Select
            label="Payment Status"
            value={paymentStatusFilter}
            placeholder=""
            onChange={(e) => setPaymentStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All Payment Statuses" },
              { value: "Paid", label: "Paid" },
              { value: "Partially Paid", label: "Partially Paid" },
              { value: "Unpaid", label: "Unpaid" },
              { value: "Overpaid", label: "Overpaid" },
              { value: "Refunded", label: "Refunded" },
            ]}
          />
          <Select
            label="Driver"
            value={driverFilter}
            placeholder=""
            onChange={(e) => setDriverFilter(e.target.value)}
            options={[
              { value: "", label: "All Drivers" },
              ...activeDrivers.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.code || d.id})`,
              })),
            ]}
          />
          <DateRangeFilter
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
          />
        </MobileFilterSheet>
      </div>

      {/* =================================================================== */}
      {/* DESKTOP VIEW (>= 768px — UNCHANGED)                                 */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-6">
      <PageHeader
        title="Customer Deliveries"
        description="Create, assign, track and monitor customer appliance orders"
        action={
          <Button
            variant="primary"
            icon={PackagePlus}
            onClick={() => navigate("/deliveries/new")}
          >
            Create Delivery
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-2xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <SearchBar
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
            }}
            placeholder="Search invoice, customer, ID..."
          />

          <Select
            value={statusFilter}
            placeholder=""
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "", label: "All Delivery Statuses" },
              ...deliveryStatuses.map((s) => ({ value: s, label: s })),
            ]}
          />

          <Select
            value={paymentStatusFilter}
            placeholder=""
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "", label: "All Payment Statuses" },
              { value: "Paid", label: "Paid" },
              { value: "Partially Paid", label: "Partially Paid" },
              { value: "Unpaid", label: "Unpaid" },
              { value: "Overpaid", label: "Overpaid" },
              { value: "Refunded", label: "Refunded" },
            ]}
          />

          <Select
            value={driverFilter}
            placeholder=""
            onChange={(e) => {
              setDriverFilter(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "", label: "All Drivers" },
              ...activeDrivers.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.code || d.id})`,
              })),
            ]}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB]">
          <DateRangeFilter
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={(val) => {
              setStartDate(val);
              setCurrentPage(1);
            }}
            onEndDateChange={(val) => {
              setEndDate(val);
              setCurrentPage(1);
            }}
          />

          {(statusFilter || paymentStatusFilter || driverFilter || startDate || endDate || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("");
                setPaymentStatusFilter("");
                setDriverFilter("");
                setStartDate("");
                setEndDate("");
                setSearchQuery("");
                setCurrentPage(1);
              }}
              className="text-xs text-[#E53935] hover:underline font-semibold self-end sm:self-auto cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {canDelete && selectedDeliveryIds.length > 0 && (
        <div className="bg-[#FFF1F0] border border-[#FCA5A5] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#E53935]">
            <CheckSquare className="w-5 h-5 text-[#E53935]" />
            <span>Selected: {selectedDeliveryIds.length} Deliveries</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={X}
              onClick={() => setSelectedDeliveryIds([])}
            >
              Clear
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => setBulkDeleteDialogOpen(true)}
            >
              Delete Selected ({selectedDeliveryIds.length})
            </Button>
          </div>
        </div>
      )}

      {/* Deliveries Table Card */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
            <p className="text-xs text-[#6B7280]">Loading orders from Firestore...</p>
          </div>
        ) : (
          <>
            <DeliveriesTable
              deliveries={paginatedDeliveries}
              selectable={canDelete}
              selectedIds={selectedDeliveryIds}
              onSelectionChange={setSelectedDeliveryIds}
              onViewDetails={(row) => navigate(`/deliveries/${row.id}`)}
              onUpdateStatus={
                isSuperAdmin
                  ? (row) => navigate(`/deliveries/${row.id}/status`)
                  : null
              }
              onEdit={
                isSuperAdmin
                  ? (row) => navigate(`/deliveries/${row.id}/edit`)
                  : null
              }
              onDelete={canDelete ? (row) => setSingleDeleteTarget(row) : null}
              emptyMessage="No deliveries found"
              emptyDescription="No customer orders recorded yet. Click 'Create Delivery' to log the first shipment."
            />

            {filteredDeliveries.length > pageSize && (
              <div className="p-4 border-t border-[#E5E7EB]">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Single Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(singleDeleteTarget)}
        title="Delete Delivery Record"
        message="Are you sure you want to delete this delivery order? This action permanently removes the dispatch record from Firestore."
        recordType="Delivery Order"
        recordTitle={
          singleDeleteTarget
            ? `#${singleDeleteTarget.id} — ${singleDeleteTarget.customerName} (${singleDeleteTarget.productName})`
            : ""
        }
        confirmText="Delete Record"
        cancelText="Cancel"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmSingleDelete}
        onCancel={() => setSingleDeleteTarget(null)}
      />

      {/* Bulk Delete Confirm Dialog with Keyword Gate */}
      <ConfirmDialog
        open={bulkDeleteDialogOpen}
        title="Confirm Bulk Deletion of Deliveries"
        message="You are about to permanently delete multiple delivery records from the system. This action cannot be undone."
        recordType="Customer Deliveries"
        selectedCount={selectedDeliveryIds.length}
        requireKeyword="DELETE"
        confirmText={`Delete ${selectedDeliveryIds.length} Deliveries`}
        cancelText="Cancel"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setBulkDeleteDialogOpen(false)}
      />
      </div>
    </div>
  );
};

export default Deliveries;
