import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const MobileInnerHeader = ({
  title,
  subtitle = "",
  onBack = null,
  rightAction = null,
}) => {
  const navigate = useNavigate();

  return (
    <div className="md:hidden -mx-4 -mt-4 mb-4 sticky top-0 z-20 bg-white border-b border-[#e5e7eb] px-3 py-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => (onBack ? onBack() : navigate(-1))}
          className="w-11 h-11 rounded-xl flex items-center justify-center text-[#171a21] hover:bg-gray-100 active:bg-gray-200 transition-colors cursor-pointer shrink-0"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base font-bold text-[#171a21] truncate leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-[#555d6b] truncate mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {rightAction && <div className="shrink-0">{rightAction}</div>}
    </div>
  );
};

export default MobileInnerHeader;
