import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

/**
 * Mobile inner screen header matching design-handoff/screens:
 * Curved red (#c62828, rounded-b-[24px]) with centered title + subtitle,
 * optional white circular back button on the left and optional right action.
 */
const MobileInnerHeader = ({
  title,
  subtitle = "",
  showBack = true,
  onBack = null,
  rightAction = null,
}) => {
  const navigate = useNavigate();

  return (
    <header className="md:hidden -mx-4 -mt-4 mb-4 bg-[#c62828] text-white px-4 py-3.5 rounded-b-[24px] flex items-center gap-3 min-h-[80px]">
      <div className="w-11 flex-none flex items-center justify-start">
        {showBack && (
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate(-1))}
            className="w-11 h-11 rounded-full bg-white text-[#171a21] flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-1 min-w-0 text-center">
        <h1 className="text-xl font-extrabold leading-tight truncate font-heading">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-white/90 truncate mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="w-11 flex-none flex items-center justify-end">
        {rightAction}
      </div>
    </header>
  );
};

export default MobileInnerHeader;
