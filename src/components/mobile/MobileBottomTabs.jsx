import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Package,
  Truck,
  Users,
  Search,
  LayoutGrid,
  FileCheck,
  History,
  UserCog,
  BarChart3,
  Settings,
  Database,
  FileSpreadsheet,
  User,
  LogOut,
  Bell,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { usePwaStatus } from "../../hooks/usePwaStatus";
import { InstallAppButton } from "../pwa/PwaStatusBanners";
import { subscribeUserNotifications } from "../../services/notificationService";
import MobileNotificationsSheet from "./MobileNotificationsSheet";

const MobileBottomTabs = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isSuperAdmin, hasPermission } = useAuth();
  const { canInstall, isInstalled } = usePwaStatus();
  const searchParams = new URLSearchParams(location.search);
  const moreOpen = searchParams.get("more") === "1";
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const openMore = () => {
    const next = new URLSearchParams(location.search);
    next.set("more", "1");
    navigate(`${location.pathname}?${next.toString()}`);
  };

  const closeMore = () => {
    if (!moreOpen) return;
    if (
      window.history.state &&
      typeof window.history.state.idx === "number" &&
      window.history.state.idx > 0
    ) {
      navigate(-1);
    } else {
      const next = new URLSearchParams(location.search);
      next.delete("more");
      const qs = next.toString();
      navigate(`${location.pathname}${qs ? `?${qs}` : ""}`, { replace: true });
    }
  };

  useEffect(() => {
    const unsub = subscribeUserNotifications(user, (list) => {
      setNotifications(list);
    });
    return () => unsub();
  }, [user]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const canDashboard = isSuperAdmin || hasPermission("dashboard");
  const canBinUpdate = isSuperAdmin || hasPermission("binUpdate");
  const canDeliveries = isSuperAdmin || hasPermission("deliveries");
  const canDrivers = isSuperAdmin || hasPermission("drivers");
  const canVan = isSuperAdmin || hasPermission("van.view") || hasPermission("van");
  const canPaymentRequests = isSuperAdmin || hasPermission("paymentRequests");
  const canPaymentHistory = isSuperAdmin || hasPermission("paymentHistory");
  const canUsers = isSuperAdmin || hasPermission("users.view") || hasPermission("users");
  const canReports = isSuperAdmin || hasPermission("reports");
  const canSettings = isSuperAdmin || hasPermission("settings.view") || hasPermission("settings");

  // Up to 4 primary tabs based on permissions + "More" (max 5 total)
  const primaryPool = [
    canDashboard && {
      key: "dashboard",
      label: "Home",
      path: "/dashboard",
      icon: Home,
      match: (p) => p === "/dashboard",
    },
    canBinUpdate && {
      key: "bin-update",
      label: "Bin Update",
      path: "/bin-update",
      icon: Package,
      match: (p) => p.startsWith("/bin-update"),
    },
    canDeliveries && {
      key: "deliveries",
      label: "Deliveries",
      path: "/deliveries",
      icon: Truck,
      match: (p) => p.startsWith("/deliveries"),
    },
    canVan && {
      key: "van",
      label: "VAN",
      path: "/van",
      icon: Search,
      match: (p) => p === "/van",
    },
    canDrivers && {
      key: "drivers",
      label: "Drivers",
      path: "/drivers",
      icon: Users,
      match: (p) => p.startsWith("/drivers"),
    },
    canPaymentRequests && {
      key: "payment-requests",
      label: "Payouts",
      path: "/payment-requests",
      icon: FileCheck,
      match: (p) => p.startsWith("/payment-requests"),
    },
  ].filter(Boolean);

  const primaryTabs = primaryPool.slice(0, 4);

  const operationsTiles = [
    canDrivers && {
      label: "Drivers",
      path: "/drivers",
      icon: Truck,
      tileCls: "bg-[#dbeafe] text-[#1d4ed8]",
    },
    canPaymentRequests && {
      label: "Payment Requests",
      path: "/payment-requests",
      icon: FileCheck,
      tileCls: "bg-[#fef3c7] text-[#b45309]",
    },
    canPaymentHistory && {
      label: "Payment History",
      path: "/payment-history",
      icon: History,
      tileCls: "bg-[#dcfce7] text-[#15803d]",
    },
    canDeliveries &&
      !primaryTabs.some((t) => t.key === "deliveries") && {
        label: "Deliveries",
        path: "/deliveries",
        icon: Truck,
        tileCls: "bg-[#fdeaea] text-[#c62828]",
      },
    canVan &&
      !primaryTabs.some((t) => t.key === "van") && {
        label: "VAN Lookup",
        path: "/van",
        icon: Search,
        tileCls: "bg-[#f3f4f6] text-[#171a21]",
      },
    canBinUpdate &&
      !primaryTabs.some((t) => t.key === "bin-update") && {
        label: "Bin Update",
        path: "/bin-update",
        icon: Package,
        tileCls: "bg-[#fdeaea] text-[#c62828]",
      },
  ].filter(Boolean);

  const adminTiles = [
    canUsers && {
      label: "Users & Staff",
      path: "/users",
      icon: UserCog,
      tileCls: "bg-[#fdeaea] text-[#c62828]",
    },
    canReports && {
      label: "Reports",
      path: "/reports",
      icon: BarChart3,
      tileCls: "bg-[#dbeafe] text-[#1d4ed8]",
    },
    canSettings && {
      label: "Settings",
      path: "/settings",
      icon: Settings,
      tileCls: "bg-[#f3f4f6] text-[#171a21]",
    },
    isSuperAdmin && {
      label: "Data Management",
      path: "/settings/data-management",
      icon: Database,
      tileCls: "bg-[#fef3c7] text-[#b45309]",
    },
    isSuperAdmin && {
      label: "VAN Manage",
      path: "/van/admin",
      icon: FileSpreadsheet,
      tileCls: "bg-[#dcfce7] text-[#15803d]",
    },
    {
      label: "About Developer",
      path: "/about-developer",
      icon: User,
      tileCls: "bg-[#f3f4f6] text-[#555d6b]",
    },
  ].filter(Boolean);

  const isMoreActive =
    moreOpen ||
    (!primaryTabs.some((t) => t.match(location.pathname)) &&
      [...operationsTiles, ...adminTiles].some((r) =>
        location.pathname.startsWith(r.path)
      ));

  const userInitial = (user?.name || "U").trim().charAt(0).toUpperCase();
  const userBranch = user?.rawStore || user?.store || "No Branch Assigned";

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#e5e7eb] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[66px] px-1 pt-1.5 pb-1">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = !moreOpen && tab.match(location.pathname);
            return (
              <Link
                key={tab.key}
                to={tab.path}
                onClick={(e) => {
                  if (moreOpen && tab.match(location.pathname)) {
                    e.preventDefault();
                    closeMore();
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? "text-[#c62828]" : "text-[#555d6b]"
                }`}
              >
                <span
                  className={`w-[52px] h-[30px] rounded-full flex items-center justify-center transition-colors ${
                    active ? "bg-[#fdeaea]" : "bg-transparent"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.9} />
                </span>
                <span
                  className={`text-[11px] leading-none truncate max-w-full ${
                    active ? "font-bold" : "font-medium"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => (moreOpen ? closeMore() : openMore())}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
              isMoreActive ? "text-[#c62828]" : "text-[#555d6b]"
            }`}
          >
            <span
              className={`w-[52px] h-[30px] rounded-full flex items-center justify-center transition-colors ${
                isMoreActive ? "bg-[#fdeaea]" : "bg-transparent"
              }`}
            >
              <LayoutGrid className="w-5 h-5" strokeWidth={isMoreActive ? 2.2 : 1.9} />
            </span>
            <span
              className={`text-[11px] leading-none ${
                isMoreActive ? "font-bold" : "font-medium"
              }`}
            >
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Full Mobile "More" Overlay matching 03-More.png */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 bottom-[calc(66px+env(safe-area-inset-bottom))] z-30 bg-[#f6f7f9] overflow-y-auto animate-in fade-in-50 duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="More menu"
        >
          {/* Red Curved User Header */}
          <header className="relative bg-[#c62828] text-white px-5 pt-6 pb-7 rounded-b-[28px] text-center">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="absolute right-4 top-5 w-11 h-11 rounded-full border border-white/70 text-white flex items-center justify-center cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-[#c62828]" />
              )}
            </button>

            <div className="w-14 h-14 mx-auto rounded-full bg-white text-[#c62828] flex items-center justify-center text-xl font-extrabold font-heading shadow-xs">
              {userInitial}
            </div>
            <h2 className="mt-2.5 text-lg font-extrabold font-heading leading-tight">
              {user?.name || "Staff Member"}
            </h2>
            <p className="text-xs text-white/90 mt-0.5">
              {user?.role || "Staff"} · {userBranch}
            </p>
          </header>

          <div className="px-4 py-5 space-y-5">
            {operationsTiles.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#171a21] font-heading">
                  Operations
                </h3>
                <div className="grid grid-cols-3 gap-2.5">
                  {operationsTiles.map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <Link
                        key={tile.path}
                        to={tile.path}
                        className="bg-white rounded-2xl border border-[#e5e7eb] p-3 flex flex-col items-center justify-center gap-2 text-center min-h-[104px] active:bg-gray-50"
                      >
                        <span
                          className={`w-11 h-11 rounded-xl flex items-center justify-center ${tile.tileCls}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="text-xs font-semibold text-[#171a21] leading-tight">
                          {tile.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {adminTiles.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#171a21] font-heading">
                  Administration
                </h3>
                <div className="grid grid-cols-3 gap-2.5">
                  {adminTiles.map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <Link
                        key={tile.path}
                        to={tile.path}
                        className="bg-white rounded-2xl border border-[#e5e7eb] p-3 flex flex-col items-center justify-center gap-2 text-center min-h-[104px] active:bg-gray-50"
                      >
                        <span
                          className={`w-11 h-11 rounded-xl flex items-center justify-center ${tile.tileCls}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="text-xs font-semibold text-[#171a21] leading-tight">
                          {tile.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            <div
              className={`grid gap-3 pt-1 ${
                !isInstalled && canInstall ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              <InstallAppButton className="w-full h-[52px] rounded-2xl" />
              <button
                type="button"
                onClick={() => {
                  logout();
                }}
                className="w-full h-[52px] rounded-2xl bg-white border border-[#f5c2c7] text-[#c62828] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileNotificationsSheet
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        userUid={user?.uid || user?.id}
      />
    </>
  );
};

export default MobileBottomTabs;
