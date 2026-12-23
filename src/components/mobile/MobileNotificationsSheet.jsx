import { useEffect } from "react";
import { ArrowLeft, Bell, CheckCircle2, Truck, FileCheck, Package } from "lucide-react";
import { markNotificationAsRead, markAllNotificationsAsRead } from "../../services/notificationService";

function getNotifIcon(type = "") {
  const t = type.toLowerCase();
  if (t.includes("bin")) return { Icon: Package, cls: "bg-[#dcfce7] text-[#15803d]" };
  if (t.includes("payment")) return { Icon: FileCheck, cls: "bg-[#fef3c7] text-[#b45309]" };
  if (t.includes("delivery")) return { Icon: Truck, cls: "bg-[#dbeafe] text-[#1d4ed8]" };
  return { Icon: Bell, cls: "bg-[#fdeaea] text-[#c62828]" };
}

const MobileNotificationsSheet = ({
  isOpen,
  onClose,
  notifications = [],
  userUid,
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

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex flex-col bg-[#f6f7f9] animate-in slide-in-from-right-4 duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      {/* Curved Red Header matching 04-Notifications.png */}
      <header className="bg-[#c62828] text-white px-4 py-3.5 rounded-b-[24px] flex items-center gap-3 min-h-[80px] shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-11 h-11 rounded-full bg-white text-[#171a21] flex items-center justify-center shadow-xs cursor-pointer shrink-0"
          aria-label="Close notifications"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <h2 className="text-xl font-extrabold leading-tight truncate font-heading">
            Notifications
          </h2>
          <p className="text-[13px] text-white/90 truncate mt-0.5">
            {unreadCount} unread
          </p>
        </div>
        <div className="w-11 shrink-0 flex justify-end">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsAsRead(notifications, userUid)}
              className="w-11 h-11 rounded-full border border-white/50 text-white flex items-center justify-center cursor-pointer"
              title="Mark all as read"
              aria-label="Mark all as read"
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {notifications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 text-center text-sm text-[#555d6b]">
            No notifications yet.
          </div>
        ) : (
          notifications.map((n) => {
            const { Icon, cls } = getNotifIcon(n.type);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (n.unread && userUid) {
                    markNotificationAsRead(n.id, userUid);
                  }
                }}
                className="w-full text-left bg-white rounded-2xl border border-[#e5e7eb] p-3.5 flex items-center gap-3 active:bg-gray-50 transition-colors cursor-pointer"
              >
                <span
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${cls}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-[#171a21] truncate">
                    {n.title}
                  </div>
                  {Array.isArray(n.lines) && n.lines[0] && (
                    <div className="text-xs text-[#555d6b] truncate mt-0.5">
                      {n.lines[0]}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[11px] text-[#555d6b]">{n.time}</span>
                  {n.unread && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#c62828]" />
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default MobileNotificationsSheet;
