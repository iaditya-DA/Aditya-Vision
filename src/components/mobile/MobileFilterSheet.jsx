import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";

const MobileFilterSheet = ({
  isOpen,
  onClose,
  title = "Filters",
  subtitle = "Filter results",
  onReset,
  onApply,
  children,
}) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKey);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex flex-col bg-[#f6f7f9] animate-in slide-in-from-bottom-4 duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Curved Red Header matching 05-Filters.png */}
      <header className="bg-[#c62828] text-white px-4 py-3.5 rounded-b-[24px] flex items-center gap-3 min-h-[80px] shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-11 h-11 rounded-full bg-white text-[#171a21] flex items-center justify-center shadow-xs cursor-pointer shrink-0"
          aria-label="Close filters"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <h2 className="text-xl font-extrabold leading-tight truncate font-heading">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[13px] text-white/90 truncate mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="w-11 shrink-0" />
      </header>

      {/* Filter Fields */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
        {children}

        <div className="grid grid-cols-2 gap-3 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onReset?.();
              onClose();
            }}
            className="h-[52px] rounded-2xl bg-white border border-[#d5d9e0] text-[#171a21] text-[15px] font-bold cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply?.();
              onClose();
            }}
            className="h-[52px] rounded-2xl bg-[#c62828] text-white text-[15px] font-bold cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
};

export default MobileFilterSheet;
