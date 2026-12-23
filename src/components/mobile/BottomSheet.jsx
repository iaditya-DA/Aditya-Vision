import { useEffect } from "react";
import { X } from "lucide-react";

const BottomSheet = ({
  isOpen,
  onClose,
  title,
  subtitle = "",
  children,
  footer = null,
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg bg-white rounded-t-[24px] md:rounded-2xl shadow-2xl border border-[#e5e7eb] max-h-[85vh] flex flex-col animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile) */}
        <div className="md:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-[#d5d9e0]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between px-5 py-3 border-b border-[#e5e7eb]">
          <div className="min-w-0 pr-2">
            {title && (
              <h3 className="text-base font-bold text-[#171a21] truncate">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[#555d6b] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-[#555d6b] hover:bg-gray-100 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="px-5 py-3 border-t border-[#e5e7eb] bg-[#f6f7f9] pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
        {!footer && (
          <div className="pb-[env(safe-area-inset-bottom)]" />
        )}
      </div>
    </div>
  );
};

export default BottomSheet;
