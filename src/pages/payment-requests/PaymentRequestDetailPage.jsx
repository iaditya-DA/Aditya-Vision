import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { FileCheck2, Check, X, Trash2 } from "lucide-react";
import FormPage from "../../components/layout/FormPage";
import Button from "../../components/common/Button";
import StatusBadge from "../../components/common/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Modal from "../../components/common/Modal";
import Textarea from "../../components/common/Textarea";
import MobileInnerHeader from "../../components/mobile/MobileInnerHeader";
import MobileStatusPill from "../../components/mobile/MobileStatusPill";
import { usePwaStatus } from "../../hooks/usePwaStatus";
import { useAuth } from "../../hooks/useAuth";
import { usePayments } from "../../hooks/usePayments";
import { useToast } from "../../hooks/useToast";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { deletePaymentRequest } from "../../services/deleteService";

const PaymentRequestDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user: currentUser, isSuperAdmin, hasPermission } = useAuth();
  const { isOnline } = usePwaStatus();
  const canDelete = isSuperAdmin || hasPermission("payments.delete") || hasPermission("payments");
  const { paymentRequests, approvePaymentRequest, rejectPaymentRequest, refreshPayments } =
    usePayments();

  const request = paymentRequests?.find((r) => r.id === id);

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteRequest = async ({ reason } = {}) => {
    setIsDeleting(true);
    try {
      await deletePaymentRequest(request.id, currentUser, reason);
      toast.success(`Payment request #${request.id} deleted successfully`);
      if (refreshPayments) await refreshPayments();
      navigate("/payment-requests");
    } catch (err) {
      toast.error(err.message || "Failed to delete payment request");
      setIsDeleting(false);
    }
  };

  const handleApprove = () => {
    approvePaymentRequest(id);
    toast.success(`Payment request ${id} approved.`);
    setApproveOpen(false);
    navigate("/payment-requests");
  };

  const handleRejectSubmit = () => {
    if (!rejectReason.trim()) {
      setRejectError("Rejection reason is mandatory.");
      return;
    }
    rejectPaymentRequest(id, rejectReason.trim());
    toast.error(`Payment request ${id} rejected.`);
    setRejectOpen(false);
    navigate("/payment-requests");
  };

  if (!request) {
    return (
      <div className="max-w-[1100px] mx-auto text-center py-24">
        <FileCheck2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-[#202124] mb-2">Request Not Found</h2>
        <p className="text-sm text-[#6B7280] mb-6">Payment request {id} could not be found.</p>
        <Link
          to="/payment-requests"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E53935] text-white text-sm font-semibold hover:bg-[#C62828]"
        >
          Back to Payment Requests
        </Link>
      </div>
    );
  }

  const fields = [
    ["Request ID", request.id],
    ["Driver Name", request.driverName],
    ["Delivery Reference", request.deliveryReference || "-"],
    ["Requested Amount", formatCurrency(request.requestedAmount)],
    ["Request Date", formatDate(request.requestDate)],
    ["Requested By", request.requestedBy],
    ["Status", <StatusBadge key="st" status={request.status} />],
    ...(request.approvedDate ? [["Approved Date", formatDate(request.approvedDate)]] : []),
    ...(request.rejectionReason ? [["Rejection Reason", request.rejectionReason]] : []),
    ...(request.notes ? [["Notes", request.notes]] : []),
  ];

  return (
    <>
      <div className="md:hidden pb-24 space-y-3">
        <MobileInnerHeader
          title={request.id}
          subtitle="Payment request"
          onBack={() => navigate("/payment-requests")}
        />
        <div className="bg-white rounded-2xl border border-[#e5e7eb] divide-y divide-[#e5e7eb]">
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Status</span>
            <MobileStatusPill status={request.status} />
          </div>
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Amount</span>
            <span className="font-bold text-[#171a21]">{formatCurrency(request.requestedAmount)}</span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Request date</span>
            <span className="font-semibold text-[#171a21]">{formatDate(request.requestDate)}</span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Requested by</span>
            <span className="font-semibold text-[#171a21]">{request.requestedByName || request.requestedBy || "Staff"}</span>
          </div>
        </div>

        <h3 className="text-sm font-extrabold text-[#171a21] font-heading pt-1">
          Driver &amp; delivery
        </h3>
        <div className="bg-white rounded-2xl border border-[#e5e7eb] divide-y divide-[#e5e7eb]">
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Driver</span>
            <span className="font-semibold text-[#171a21]">{request.driverName}</span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[#555d6b]">Delivery</span>
            <span className="font-semibold text-[#171a21]">{request.deliveryReference || request.deliveryId || "—"}</span>
          </div>
        </div>

        {request.rejectionReason && (
          <div className="rounded-2xl bg-[#fee2e2] text-[#991b1b] px-4 py-3 text-xs font-medium">
            Rejection reason: {request.rejectionReason}
          </div>
        )}

        {isSuperAdmin && request.status === "Pending" && (
          <div className="fixed bottom-[calc(66px+env(safe-area-inset-bottom))] left-0 right-0 z-20 bg-white border-t border-[#e5e7eb] px-4 py-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => {
                setRejectReason("");
                setRejectError("");
                setRejectOpen(true);
              }}
              className="h-[52px] rounded-2xl bg-white border border-[#f5c2c7] text-[#c62828] text-[15px] font-bold disabled:opacity-50 cursor-pointer"
            >
              Reject
            </button>
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => setApproveOpen(true)}
              className="h-[52px] rounded-2xl bg-[#171a21] text-white text-[15px] font-bold disabled:opacity-50 cursor-pointer"
            >
              Approve
            </button>
          </div>
        )}
      </div>

      <div className="hidden md:block">
      <FormPage
        title={`Request: ${request.id}`}
        backTo="/payment-requests"
        backLabel="Payment Requests"
        actions={
          <div className="flex items-center gap-2">
            {isSuperAdmin && request.status === "Pending" && (
              <>
                <Button
                  variant="primary"
                  icon={Check}
                  onClick={() => setApproveOpen(true)}
                >
                  Approve
                </Button>
                <Button
                  variant="danger"
                  icon={X}
                  onClick={() => {
                    setRejectReason("");
                    setRejectError("");
                    setRejectOpen(true);
                  }}
                >
                  Reject
                </Button>
              </>
            )}
            {canDelete && (
              <Button
                variant="outline"
                icon={Trash2}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setDeleteDialogOpen(true);
                }}
                className="text-[#DC2626] border-[#FCA5A5] hover:bg-red-50 cursor-pointer"
              >
                Delete
              </Button>
            )}
          </div>
        }
      >
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs p-6">
          <div className="flex items-start gap-4 pb-5 border-b border-[#E5E7EB] mb-6">
            <div className="w-12 h-12 rounded-xl bg-[#FFF1F0] text-[#E53935] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-base font-bold text-[#202124]">{request.driverName}</h2>
                <StatusBadge status={request.status} />
              </div>
              <span className="text-2xl font-bold text-[#E53935]">
                {formatCurrency(request.requestedAmount)}
              </span>
              <p className="text-xs text-[#6B7280] mt-1">
                Submitted on {formatDate(request.requestDate)} by {request.requestedBy}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-[#6B7280] font-medium mb-0.5">{label}</dt>
                <dd className="text-sm font-semibold text-[#202124]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </FormPage>
      </div>

      <ConfirmDialog
        isOpen={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={handleApprove}
        type="info"
        title="Authorize Payment Request"
        message={`Approve requisition ${request.id} for ${formatCurrency(request.requestedAmount)} for driver ${request.driverName}?\n\nNote: Approving authorizes the requisition. Record the actual disbursement in Payment History.`}
        confirmText="Authorize Request"
      />

      {rejectOpen && (
        <Modal
          isOpen={rejectOpen}
          onClose={() => setRejectOpen(false)}
          title={`Reject Requisition – ${request.id}`}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setRejectOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleRejectSubmit}>
                Confirm Rejection
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-[#6B7280]">
              State the reason for declining this payment requisition. The requester will be notified.
            </p>
            <Textarea
              label="Rejection Reason (Mandatory)"
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (e.target.value.trim()) setRejectError("");
              }}
              placeholder="e.g. Rate higher than agreed slab..."
              error={rejectError}
              rows={3}
              required
            />
          </div>
        </Modal>
      )}

      {/* Delete Payment Request Confirm Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Payment Request"
        message="Are you sure you want to permanently delete this payment request? This action deletes the requisition from Firestore."
        recordType="Payment Requisition"
        recordTitle={`#${request.id} — ${request.driverName} (${formatCurrency(request.requestedAmount)})`}
        confirmText="Delete Request"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleDeleteRequest}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </>
  );
};

export default PaymentRequestDetailPage;
