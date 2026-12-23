const STATUS_STYLES = {
  Pending: "bg-[#fef3c7] text-[#92400e]",
  "Pending Approval": "bg-[#fef3c7] text-[#92400e]",
  Created: "bg-[#fef3c7] text-[#92400e]",
  "Partially Paid": "bg-[#fef3c7] text-[#92400e]",
  Partial: "bg-[#fef3c7] text-[#92400e]",
  Approved: "bg-[#dcfce7] text-[#14532d]",
  Delivered: "bg-[#dcfce7] text-[#14532d]",
  Completed: "bg-[#dcfce7] text-[#14532d]",
  Active: "bg-[#dcfce7] text-[#14532d]",
  Paid: "bg-[#dcfce7] text-[#14532d]",
  "In Transit": "bg-[#dbeafe] text-[#1e3a8a]",
  "Picked Up": "bg-[#dbeafe] text-[#1e3a8a]",
  Assigned: "bg-[#dbeafe] text-[#1e3a8a]",
  Rejected: "bg-[#fee2e2] text-[#991b1b]",
  Failed: "bg-[#fee2e2] text-[#991b1b]",
  Unpaid: "bg-[#fee2e2] text-[#991b1b]",
  Inactive: "bg-[#fee2e2] text-[#991b1b]",
  Cancelled: "bg-[#fee2e2] text-[#991b1b]",
};

const MobileStatusPill = ({ status = "", className = "" }) => {
  const style =
    STATUS_STYLES[status] || "bg-[#f3f4f6] text-[#374151]";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
};

export default MobileStatusPill;
