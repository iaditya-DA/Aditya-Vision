import { RefreshCw, WifiOff } from "lucide-react";

const StaleRefreshNotice = ({ visible, onRetry }) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
    >
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span className="truncate">
          Offline / could not refresh — showing cached data
        </span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 font-semibold hover:bg-amber-100/60 shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      )}
    </div>
  );
};

export default StaleRefreshNotice;
