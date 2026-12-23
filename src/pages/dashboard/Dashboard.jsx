import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  PackagePlus,
  UserPlus,
  CreditCard,
  Download,
  ArrowRight,
  Truck,
  Users,
  AlertCircle,
  Wallet,
  Loader2,
  Bell,
  Plus,
  User,
  FileText,
} from "lucide-react";
import DeliveriesTable from "../../components/deliveries/DeliveriesTable";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { usePaymentStatus } from "../../hooks/usePaymentStatus";
import { exportToCSV } from "../../utils/exportUtils";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { getDeliveriesPaged, getDashboardKpiStats } from "../../services/deliveryService";
import { getDriversPaged } from "../../services/driverService";
import { subscribeUserNotifications } from "../../services/notificationService";
import MobileStatusPill from "../../components/mobile/MobileStatusPill";
import MobileCardSkeleton from "../../components/mobile/MobileCardSkeleton";
import MobileNotificationsSheet from "../../components/mobile/MobileNotificationsSheet";
import StaleRefreshNotice from "../../components/common/StaleRefreshNotice";
import { getSwrCache, setSwrCache } from "../../utils/swrCache";

const Dashboard = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const { getPaymentStatus } = usePaymentStatus();

  const [deliveries, setDeliveries] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshStale, setRefreshStale] = useState(false);
  const [activeTableTab, setActiveTableTab] = useState("all");
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [kpiStats, setKpiStats] = useState({
    todayCount: 0,
    inTransitCount: 0,
    deliveredMonthCount: 0,
    paymentDueCount: 0,
    paymentDueAmount: 0,
    statusCounts: {},
  });

  const canCreateDelivery = isSuperAdmin || hasPermission("deliveries");
  const canAddDriver = isSuperAdmin || hasPermission("drivers");
  const canRecordPayment = isSuperAdmin || hasPermission("paymentHistory");
  const canReports = isSuperAdmin || hasPermission("reports");

  useEffect(() => {
    const unsub = subscribeUserNotifications(user, (list) => {
      setNotifications(list);
    });
    return () => unsub();
  }, [user]);

  const unreadNotifCount = notifications.filter((n) => n.unread).length;

  const loadDashboardData = useCallback(async () => {
    const uid = user?.uid || user?.id;
    const cached = getSwrCache(uid, "dashboard");
    const hasCached = Boolean(cached?.data);
    if (hasCached) {
      setDeliveries(cached.data.deliveries || []);
      if (cached.data.kpiStats) setKpiStats(cached.data.kpiStats);
      setDrivers(cached.data.drivers || []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setRefreshStale(false);

    try {
      const [paged, stats, driversRes] = await Promise.all([
        getDeliveriesPaged({ pageSize: 30 }),
        getDashboardKpiStats(),
        getDriversPaged({ pageSize: 100 }).catch((err) => {
          console.warn("Could not load drivers for dashboard stats:", err);
          return { drivers: [] };
        }),
      ]);
      const nextDrivers = driversRes.drivers || [];
      setDeliveries(paged.deliveries);
      setKpiStats(stats);
      setDrivers(nextDrivers);
      setSwrCache(uid, "dashboard", {
        deliveries: paged.deliveries,
        kpiStats: stats,
        drivers: nextDrivers,
      });
    } catch (err) {
      console.warn("Error loading dashboard data:", err);
      if (hasCached) {
        setRefreshStale(true);
      } else {
        toast.error("Could not load latest dashboard metrics");
      }
    } finally {
      setLoading(false);
    }
  }, [toast, user]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadDashboardData();
    });
  }, [loadDashboardData]);

  // Deliveries filtered by active table tab (latest 10)
  const filteredLatestDeliveries = useMemo(() => {
    let result = deliveries;

    if (activeTableTab === "in-transit") {
      result = deliveries.filter(
        (d) => d.status === "In Transit" || d.status === "Picked Up"
      );
    } else if (activeTableTab === "delivered") {
      result = deliveries.filter((d) => d.status === "Delivered");
    } else if (activeTableTab === "payment-due") {
      result = deliveries.filter((d) => {
        const s = d.paymentSummary?.status || getPaymentStatus(d);
        return s === "Unpaid" || s === "Partially Paid" || s === "Partial";
      });
    }

    return result.slice(0, 10);
  }, [deliveries, activeTableTab, getPaymentStatus]);

  const handleDownloadReport = () => {
    if (filteredLatestDeliveries.length === 0) {
      toast.error("No deliveries available to export");
      return;
    }
    const csvRows = filteredLatestDeliveries.map((del) => {
      const totalCharges =
        del.totalCharges ||
        (Number(del.deliveryCharges) || 0) + (Number(del.additionalCharges) || 0);
      const pStatus = del.paymentSummary?.status || getPaymentStatus(del);
      return {
        "Delivery ID": del.id,
        "Invoice No": del.invoiceNumber,
        "Customer Name": del.customerName,
        "Customer Mobile": del.customerMobile,
        Product: del.productName,
        Category: del.category,
        "Assigned Driver": del.driverName || "Unassigned",
        Date: formatDate(del.deliveryDate),
        "Distance (KM)": del.distanceKm,
        "Total Charges (INR)": totalCharges,
        Status: del.status,
        "Payment Status": pStatus,
      };
    });

    exportToCSV(
      csvRows,
      `aditya-vision-deliveries-${new Date().toISOString().split("T")[0]}`
    );
    toast.success("Deliveries report CSV downloaded.");
  };

  // 1. Total Deliveries & Delivered count
  const totalDeliveriesCount = useMemo(() => {
    const statusCountsSum = Object.values(kpiStats.statusCounts || {}).reduce(
      (sum, val) => sum + (Number(val) || 0),
      0
    );
    return statusCountsSum > 0 ? statusCountsSum : deliveries.length;
  }, [kpiStats.statusCounts, deliveries.length]);

  const deliveredDeliveriesCount = useMemo(() => {
    if (kpiStats.statusCounts && typeof kpiStats.statusCounts["Delivered"] === "number") {
      return kpiStats.statusCounts["Delivered"];
    }
    return deliveries.filter(
      (d) => (d.status || "").trim().toLowerCase() === "delivered"
    ).length;
  }, [kpiStats.statusCounts, deliveries]);

  // 2. Total Active Drivers (Rule: active only if 0 non-completed deliveries)
  const { totalDriversCount, activeDriversCount } = useMemo(() => {
    const busyDriverIds = new Set();

    deliveries.forEach((d) => {
      if (!d.driverId) return;
      const status = (d.status || "").trim().toLowerCase();
      // Every status other than delivered/completed and cancelled is "not completed"
      const isCompleted =
        status === "delivered" ||
        status === "completed" ||
        status === "cancelled";
      if (!isCompleted) {
        busyDriverIds.add(String(d.driverId));
      }
    });

    const uniqueDriverIdsInDeliveries = new Set(
      deliveries.map((d) => String(d.driverId)).filter(Boolean)
    );
    const totalCount =
      drivers.length > 0 ? drivers.length : uniqueDriverIdsInDeliveries.size;

    const activeCount =
      drivers.length > 0
        ? drivers.filter((driver) => !busyDriverIds.has(String(driver.id))).length
        : Math.max(0, totalCount - busyDriverIds.size);

    return {
      totalDriversCount: totalCount,
      activeDriversCount: activeCount,
    };
  }, [drivers, deliveries]);

  // 4. Total Paid to Drivers & count of distinct drivers paid
  const { totalPaidToDrivers, paidDriversCount } = useMemo(() => {
    let totalPaid = 0;
    const paidDriverIds = new Set();

    deliveries.forEach((d) => {
      const paid = Number(d.paymentSummary?.totalPaid) || 0;
      if (paid > 0) {
        totalPaid += paid;
        if (d.driverId) {
          paidDriverIds.add(String(d.driverId));
        }
      }
    });

    return {
      totalPaidToDrivers: totalPaid,
      paidDriversCount: paidDriverIds.size,
    };
  }, [deliveries]);

  return (
    <div className="relative z-10">
      {/* =================================================================== */}
      {/* MOBILE APP HOME VIEW (< 768px) matching 02-Main.png                 */}
      {/* =================================================================== */}
      <div className="md:hidden -mx-4 -mt-4 space-y-3">
        {refreshStale && (
          <div className="px-4 pt-2 bg-[#c62828]">
            <StaleRefreshNotice visible={refreshStale} onRetry={loadDashboardData} />
          </div>
        )}
        {/* Left-Aligned Red Curved Header */}
        <header className="bg-[#c62828] text-white px-5 pt-6 pb-[76px] rounded-b-[28px] flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-[46px] h-[46px] rounded-full bg-white text-[#c62828] flex items-center justify-center font-heading text-lg font-extrabold shrink-0"
          >
            {(user?.name || "U").trim().charAt(0).toUpperCase()}
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] leading-[18px] text-white/90">
              Namaste 👋
            </div>
            <h1 className="text-xl font-extrabold leading-[26px] font-heading truncate">
              {user?.name || "Team"}
            </h1>
            <div className="text-xs leading-[17px] text-white/90 truncate">
              {user?.rawStore || user?.store || "Aditya Vision"}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label="Notifications"
            className="relative w-[46px] h-[46px] rounded-full border border-white/80 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-[#c62828]" />
            )}
          </button>
        </header>

        <div className="px-4 space-y-3.5">
          {/* Overlapping 2x2 Unified KPI Card */}
          <div className="-mt-[52px] grid grid-cols-2 bg-white rounded-[20px] shadow-[0_8px_24px_rgba(23,26,33,0.12)] overflow-hidden">
            <div className="p-3.5 border-r border-[#e5e7eb]">
              <div className="text-xs text-[#555d6b]">Total Deliveries</div>
              {loading ? (
                <div className="h-7 w-12 bg-gray-200 animate-pulse rounded mt-1" />
              ) : (
                <div className="text-2xl font-extrabold text-[#171a21] font-heading leading-8 tabular-nums">
                  {totalDeliveriesCount}
                </div>
              )}
              <div className="text-[11px] text-[#555d6b]">
                {deliveredDeliveriesCount} delivered
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-xs text-[#555d6b]">Active Drivers</div>
              {loading ? (
                <div className="h-7 w-12 bg-gray-200 animate-pulse rounded mt-1" />
              ) : (
                <div className="text-2xl font-extrabold text-[#171a21] font-heading leading-8 tabular-nums">
                  {activeDriversCount}
                </div>
              )}
              <div className="text-[11px] text-[#555d6b]">
                Out of {totalDriversCount} {totalDriversCount === 1 ? "driver" : "drivers"}
              </div>
            </div>

            <div className="p-3.5 border-r border-t border-[#e5e7eb]">
              <div className="text-xs text-[#555d6b]">Payment Due</div>
              {loading ? (
                <div className="h-7 w-20 bg-gray-200 animate-pulse rounded mt-1" />
              ) : (
                <div className="text-2xl font-extrabold text-[#b91c1c] font-heading leading-8 tabular-nums truncate">
                  {formatCurrency(kpiStats.paymentDueAmount)}
                </div>
              )}
              <div className="text-[11px] text-[#555d6b]">
                Across {kpiStats.paymentDueCount} deliveries
              </div>
            </div>

            <div className="p-3.5 border-t border-[#e5e7eb]">
              <div className="text-xs text-[#555d6b]">Paid to Drivers</div>
              {loading ? (
                <div className="h-7 w-20 bg-gray-200 animate-pulse rounded mt-1" />
              ) : (
                <div className="text-2xl font-extrabold text-[#15803d] font-heading leading-8 tabular-nums truncate">
                  {formatCurrency(totalPaidToDrivers)}
                </div>
              )}
              <div className="text-[11px] text-[#555d6b]">
                To {paidDriversCount} {paidDriversCount === 1 ? "driver" : "drivers"}
              </div>
            </div>
          </div>

          {/* 4-Column Quick Actions Card */}
          {(canCreateDelivery || canAddDriver || canRecordPayment || canReports) && (
            <div className="bg-white border border-[#e5e7eb] rounded-2xl grid grid-cols-4 py-3 px-1">
              {canCreateDelivery && (
                <Link
                  to="/deliveries/new"
                  className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#171a21] text-center"
                >
                  <span className="w-12 h-12 rounded-[15px] bg-[#fdeaea] text-[#c62828] flex items-center justify-center">
                    <Plus className="w-5 h-5" />
                  </span>
                  <span className="leading-tight">New Delivery</span>
                </Link>
              )}
              {canAddDriver && (
                <Link
                  to="/drivers/new"
                  className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#171a21] text-center"
                >
                  <span className="w-12 h-12 rounded-[15px] bg-[#fdeaea] text-[#c62828] flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </span>
                  <span className="leading-tight">Add Driver</span>
                </Link>
              )}
              {canRecordPayment && (
                <Link
                  to="/payment-history/new"
                  className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#171a21] text-center"
                >
                  <span className="w-12 h-12 rounded-[15px] bg-[#fdeaea] text-[#c62828] flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </span>
                  <span className="leading-tight">Record Payment</span>
                </Link>
              )}
              {canReports && (
                <Link
                  to="/reports"
                  className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#171a21] text-center"
                >
                  <span className="w-12 h-12 rounded-[15px] bg-[#fdeaea] text-[#c62828] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </span>
                  <span className="leading-tight">Report</span>
                </Link>
              )}
            </div>
          )}

          {/* Recent Deliveries Header + Filter Pills */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#171a21] font-heading">
                Recent Deliveries
              </h2>
              <Link
                to="/deliveries"
                className="text-[13px] font-bold text-[#c62828] min-h-[44px] inline-flex items-center"
              >
                View all
              </Link>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {[
                { key: "all", label: "All" },
                { key: "in-transit", label: "In Transit" },
                { key: "delivered", label: "Delivered" },
                { key: "payment-due", label: "Payment Due" },
              ].map((pill) => {
                const active = activeTableTab === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setActiveTableTab(pill.key)}
                    className={`shrink-0 h-11 px-3.5 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? "bg-[#171a21] border-[#171a21] text-white"
                        : "bg-white border-[#e5e7eb] text-[#171a21]"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <MobileCardSkeleton count={3} />
            ) : filteredLatestDeliveries.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
                No deliveries match this filter.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredLatestDeliveries.slice(0, 6).map((del) => {
                  const totalCharges =
                    del.totalCharges ||
                    (Number(del.deliveryCharges) || 0) +
                      (Number(del.additionalCharges) || 0);
                  return (
                    <Link
                      key={del.id}
                      to={`/deliveries/${del.id}`}
                      className="block bg-white rounded-2xl border border-[#e5e7eb] px-3.5 py-3 active:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="text-sm font-bold text-[#171a21] truncate">
                          {del.customerName || "Customer"}
                        </div>
                        <MobileStatusPill status={del.status} />
                      </div>
                      <div className="flex items-center justify-between gap-2.5 mt-1">
                        <div className="text-xs text-[#555d6b] truncate">
                          {del.id} · {del.productName || del.category || "Order"}
                        </div>
                        <span className="text-[13px] font-bold text-[#171a21] tabular-nums shrink-0">
                          {formatCurrency(totalCharges)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <MobileNotificationsSheet
          isOpen={notifOpen}
          onClose={() => setNotifOpen(false)}
          notifications={notifications}
          userUid={user?.uid || user?.id}
        />
      </div>

      {/* =================================================================== */}
      {/* DESKTOP VIEW (>= 768px — UNCHANGED)                                 */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#202124] tracking-tight">
            Namaste, {user?.name || "Team"} 👋
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            Operations & delivery overview for Aditya Vision
          </p>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        {/* Card 1: Total Deliveries */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-rose-100 shadow-2xs flex flex-col justify-between h-full">
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[#6B7280] leading-tight">
                Total Deliveries
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </div>
            </div>
            {loading ? (
              <div className="h-7 sm:h-9 w-16 sm:w-24 bg-gray-200 animate-pulse rounded-md mt-2" />
            ) : (
              <p className="text-2xl sm:text-3xl font-extrabold text-[#202124] mt-2 tracking-tight">
                {totalDeliveriesCount}
              </p>
            )}
          </div>
          <div className="mt-1">
            {loading ? (
              <div className="h-3.5 w-16 bg-gray-100 animate-pulse rounded-sm mt-1" />
            ) : (
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-medium block truncate">
                {deliveredDeliveriesCount} delivered
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Total Active Drivers */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-rose-100 shadow-2xs flex flex-col justify-between h-full">
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[#6B7280] leading-tight">
                Total Active Drivers
              </span>
              <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
            </div>
            {loading ? (
              <div className="h-7 sm:h-9 w-16 sm:w-24 bg-gray-200 animate-pulse rounded-md mt-2" />
            ) : (
              <p className="text-2xl sm:text-3xl font-extrabold text-[#202124] mt-2 tracking-tight">
                {activeDriversCount}
              </p>
            )}
          </div>
          <div className="mt-1">
            {loading ? (
              <div className="h-3.5 w-20 bg-gray-100 animate-pulse rounded-sm mt-1" />
            ) : (
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-medium block truncate">
                Out of {totalDriversCount} {totalDriversCount === 1 ? "driver" : "drivers"}
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Payment Due */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-rose-100 shadow-2xs flex flex-col justify-between h-full">
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[#6B7280] leading-tight">
                Payment Due
              </span>
              <div className="w-8 h-8 rounded-lg bg-red-50 text-[#E53935] flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
            </div>
            {loading ? (
              <div className="h-7 sm:h-9 w-20 sm:w-28 bg-gray-200 animate-pulse rounded-md mt-2" />
            ) : (
              <p className="text-2xl sm:text-3xl font-extrabold text-[#E53935] mt-2 tracking-tight">
                {formatCurrency(kpiStats.paymentDueAmount)}
              </p>
            )}
          </div>
          <div className="mt-1">
            {loading ? (
              <div className="h-3.5 w-24 bg-gray-100 animate-pulse rounded-sm mt-1" />
            ) : (
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-medium block truncate">
                Across {kpiStats.paymentDueCount} deliveries
              </span>
            )}
          </div>
        </div>

        {/* Card 4: Total Paid to Drivers */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-rose-100 shadow-2xs flex flex-col justify-between h-full">
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[#6B7280] leading-tight">
                Total Paid to Drivers
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            {loading ? (
              <div className="h-7 sm:h-9 w-20 sm:w-28 bg-gray-200 animate-pulse rounded-md mt-2" />
            ) : (
              <p className="text-2xl sm:text-3xl font-extrabold text-[#16A34A] mt-2 tracking-tight">
                {formatCurrency(totalPaidToDrivers)}
              </p>
            )}
          </div>
          <div className="mt-1">
            {loading ? (
              <div className="h-3.5 w-16 bg-gray-100 animate-pulse rounded-sm mt-1" />
            ) : (
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-medium block truncate">
                To {paidDriversCount} {paidDriversCount === 1 ? "driver" : "drivers"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* TOP THREE ACTION BUTTONS */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 pt-1 pb-1">
        {canCreateDelivery && (
          <button
            type="button"
            onClick={() => navigate("/deliveries/new")}
            className="w-full sm:w-60 md:w-64 h-14 sm:h-16 px-6 rounded-2xl bg-white border-2 border-[#D1D5DB] hover:border-[#E53935] hover:bg-[#FFF8F7] text-[#202124] hover:text-[#E53935] font-semibold text-base sm:text-lg shadow-2xs hover:shadow-md transition-all flex items-center justify-center gap-3 cursor-pointer group focus:outline-hidden"
          >
            <PackagePlus className="w-5 h-5 text-[#6B7280] group-hover:text-[#E53935] transition-colors shrink-0" />
            <span>Create Delivery</span>
          </button>
        )}

        {canAddDriver && (
          <button
            type="button"
            onClick={() => navigate("/drivers/new")}
            className="w-full sm:w-60 md:w-64 h-14 sm:h-16 px-6 rounded-2xl bg-white border-2 border-[#D1D5DB] hover:border-[#E53935] hover:bg-[#FFF8F7] text-[#202124] hover:text-[#E53935] font-semibold text-base sm:text-lg shadow-2xs hover:shadow-md transition-all flex items-center justify-center gap-3 cursor-pointer group focus:outline-hidden"
          >
            <UserPlus className="w-5 h-5 text-[#6B7280] group-hover:text-[#E53935] transition-colors shrink-0" />
            <span>Add Driver</span>
          </button>
        )}

        {canRecordPayment && (
          <button
            type="button"
            onClick={() => navigate("/payment-history/new")}
            className="w-full sm:w-60 md:w-64 h-14 sm:h-16 px-6 rounded-2xl bg-white border-2 border-[#D1D5DB] hover:border-[#E53935] hover:bg-[#FFF8F7] text-[#202124] hover:text-[#E53935] font-semibold text-base sm:text-lg shadow-2xs hover:shadow-md transition-all flex items-center justify-center gap-3 cursor-pointer group focus:outline-hidden"
          >
            <CreditCard className="w-5 h-5 text-[#6B7280] group-hover:text-[#E53935] transition-colors shrink-0" />
            <span>Record Payment</span>
          </button>
        )}
      </div>

      {/* RECENT DELIVERIES TABLE CONTAINER */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5">
          <div className="inline-flex p-1 bg-gray-100 rounded-xl text-xs font-semibold text-[#6B7280]">
            <button
              type="button"
              onClick={() => setActiveTableTab("all")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${activeTableTab === "all"
                ? "bg-white text-[#202124] shadow-2xs font-bold"
                : "hover:text-[#202124]"
                }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab("in-transit")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${activeTableTab === "in-transit"
                ? "bg-white text-[#2563EB] shadow-2xs font-bold"
                : "hover:text-[#202124]"
                }`}
            >
              In Transit
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab("delivered")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${activeTableTab === "delivered"
                ? "bg-white text-[#16A34A] shadow-2xs font-bold"
                : "hover:text-[#202124]"
                }`}
            >
              Delivered
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab("payment-due")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${activeTableTab === "payment-due"
                ? "bg-white text-[#E53935] shadow-2xs font-bold"
                : "hover:text-[#202124]"
                }`}
            >
              Payment Due
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#6B7280] hover:text-[#E53935] transition-colors cursor-pointer py-1 px-2 rounded-lg hover:bg-white self-end sm:self-auto"
            title="Download visible deliveries as CSV"
          >
            <Download className="w-4 h-4 text-[#E53935]" />
            <span>Download report</span>
          </button>
        </div>

        {/* Deliveries Table */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
              <p className="text-xs text-[#6B7280]">Loading recent deliveries...</p>
            </div>
          ) : (
            <DeliveriesTable
              deliveries={filteredLatestDeliveries}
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
              showPaymentStatus={false}
              emptyMessage="No deliveries found"
              emptyDescription="No orders recorded yet. Click 'Create Delivery' to log the first customer order."
            />
          )}

          {/* Card Footer: View All Deliveries Link */}
          <div className="p-4 border-t border-[#E5E7EB] bg-[#FAFBFD] flex items-center justify-between">
            <Link
              to="/deliveries"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E53935] hover:text-[#C62828] hover:underline"
            >
              <span>View all deliveries</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-[11px] text-[#6B7280] font-medium">
              Showing {filteredLatestDeliveries.length} recent orders
            </span>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default Dashboard;
