import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import BackgroundDecor from "../components/layout/BackgroundDecor";
import DeveloperFooter from "../components/DeveloperFooter";
import MobileBottomTabs from "../components/mobile/MobileBottomTabs";

const MainLayout = () => {
  const location = useLocation();
  const isVanRoute = location.pathname === "/van";

  return (
    <div
      className={`relative min-h-screen flex flex-col overflow-x-hidden ${
        isVanRoute ? "bg-[#F9FAFB]" : "bg-[#f6f7f9] md:bg-transparent"
      }`}
    >
      {/* Decorative background graphics: suppressed on /van and on mobile app view */}
      {!isVanRoute && (
        <div className="hidden md:block">
          <BackgroundDecor />
        </div>
      )}

      {/* Centered Top Navigation Bar (Desktop >= 768px) */}
      <Navbar />

      {/* Page Content */}
      <main className="relative z-10 flex-1 p-4 pb-24 md:p-6 lg:p-8 max-w-[1600px] w-full mx-auto flex flex-col">
        <div className="flex-1">
          <Outlet />
        </div>
        <div className="hidden md:block">
          <DeveloperFooter />
        </div>
      </main>

      {/* Native-like Bottom Tab Bar (Mobile < 768px) */}
      <MobileBottomTabs />
    </div>
  );
};

export default MainLayout;
