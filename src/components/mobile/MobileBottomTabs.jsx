import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Package,
  Truck,
  Users,
  Search,
  MoreHorizontal,
  FileCheck,
  History,
  UserCog,
  BarChart3,
  Settings,
  Database,
  FileSpreadsheet,
  Info,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import BottomSheet from "./BottomSheet";
import { InstallAppButton } from "../pwa/PwaStatusBanners";

const MobileBottomTabs = () => {
  const location = useLocation();
  const { user, logout, isSuperAdmin, hasPermission } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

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

  // Build up to 4 primary tabs based on role/permissions + 1 "More" tab (max 5 total)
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

  // Every route the user has permission for is reachable in "More"
  const allPermittedRoutes = [
    canDashboard && { label: "Dashboard", path: "/dashboard", icon: Home },
    canBinUpdate && { label: "Display / Defective Bin Update", path: "/bin-update", icon: Package },
    canDeliveries && { label: "Deliveries", path: "/deliveries", icon: Truck },
    canDrivers && { label: "Drivers", path: "/drivers", icon: Users },
    canVan && { label: "VAN Lookup", path: "/van", icon: Search },
    canPaymentRequests && { label: "Payment Requests", path: "/payment-requests", icon: FileCheck },
    canPaymentHistory && { label: "Payment History", path: "/payment-history", icon: History },
    canUsers && { label: "Users & Staff", path: "/users", icon: UserCog },
    canReports && { label: "Reports", path: "/reports", icon: BarChart3 },
    canSettings && { label: "Settings", path: "/settings", icon: Settings },
    isSuperAdmin && { label: "Data Management", path: "/settings/data-management", icon: Database },
    isSuperAdmin && { label: "VAN Management", path: "/van/admin", icon: FileSpreadsheet },
    { label: "About Developer", path: "/about-developer", icon: Info },
  ].filter(Boolean);

  const isMoreActive =
    !primaryTabs.some((t) => t.match(location.pathname)) &&
    allPermittedRoutes.some((r) => location.pathname.startsWith(r.path));

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#e5e7eb] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.04)]"
      >
        <div className="flex items-stretch justify-around h-16 px-1">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.match(location.pathname);
            return (
              <Link
                key={tab.key}
                to={tab.path}
                className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-1 transition-colors ${
                  active ? "text-[#c62828]" : "text-[#555d6b]"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className={`text-[11px] leading-none truncate max-w-full ${active ? "font-bold" : "font-medium"}`}>
                  {tab.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-1 transition-colors cursor-pointer ${
              isMoreActive || moreOpen ? "text-[#c62828]" : "text-[#555d6b]"
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className={`text-[11px] leading-none ${isMoreActive || moreOpen ? "font-bold" : "font-medium"}`}>
              More
            </span>
          </button>
        </div>
      </nav>

      <BottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="All Modules"
        subtitle={
          user
            ? `${user.name} · ${user.rawStore || user.store || "No Branch"}`
            : ""
        }
      >
        <div className="space-y-2">
          <InstallAppButton className="w-full mb-3" />

          <div className="divide-y divide-[#e5e7eb] rounded-2xl border border-[#e5e7eb] overflow-hidden bg-white">
            {allPermittedRoutes.map((route) => {
              const Icon = route.icon;
              const active =
                location.pathname === route.path ||
                (route.path !== "/van" &&
                  route.path !== "/dashboard" &&
                  location.pathname.startsWith(route.path));
              return (
                <Link
                  key={route.path}
                  to={route.path}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center justify-between px-4 py-3 min-h-[48px] transition-colors ${
                    active
                      ? "bg-[#FFF1F0] text-[#c62828]"
                      : "text-[#171a21] hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-semibold truncate">
                      {route.label}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#555d6b] shrink-0" />
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              logout();
            }}
            className="w-full mt-3 h-12 rounded-2xl bg-rose-50 text-[#c62828] border border-rose-200 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </BottomSheet>
    </>
  );
};

export default MobileBottomTabs;
