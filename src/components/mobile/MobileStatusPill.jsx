const STATUS_STYLES = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-rose-50 text-[#c62828] border-rose-200",
  Delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "In Transit": "bg-blue-50 text-blue-700 border-blue-200",
  Assigned: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Created: "bg-gray-100 text-[#555d6b] border-gray-200",
  Cancelled: "bg-rose-50 text-[#c62828] border-rose-200",
  Failed: "bg-rose-50 text-[#c62828] border-rose-200",
};

const MobileStatusPill = ({ status = "", className = "" }) => {
  const style =
    STATUS_STYLES[status] || "bg-gray-100 text-[#555d6b] border-[#e5e7eb]";
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
};

export default MobileStatusPill;
