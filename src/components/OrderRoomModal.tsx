import { useState } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type { MarketplaceOrder, PaymentArrangementStatus } from '../types/marketplace';
import { formatCurrency, isPublicPricingVisible } from '../utils/marketplaceEngine';

interface OrderRoomModalProps {
  order: MarketplaceOrder;
  viewAs: 'customer' | 'seller' | 'super_admin';
  onClose: () => void;
}

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  accepted: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
  in_progress: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
  work_submitted: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  revision_requested: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  cancelled: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  rejected: 'bg-red-500/15 text-red-300 border-red-400/30',
  disputed: 'bg-red-500/20 text-red-300 border-red-400/40',
};

export function OrderRoomModal({ order, viewAs, onClose }: OrderRoomModalProps) {
  const {
    state,
    updateOrderStatus,
    updatePaymentArrangement,
    sendOrderMessage,
    submitReview,
    openDispute,
  } = useMarketplace();

  const [msgText, setMsgText] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');
  const [deliveryNote, setDeliveryNote] = useState(order.deliveryNote || '');
  const [deliveryUrl, setDeliveryUrl] = useState(order.deliveryUrl || '');
  const [revisionNote, setRevisionNote] = useState('');
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const showPricing = isPublicPricingVisible(state.controls);
  const alreadyReviewed = state.reviews.some((r) => r.orderId === order.id);

  const runStatusChange = async (
    nextStatus: MarketplaceOrder['status'],
    extra?: { deliveryNote?: string; deliveryUrl?: string; note?: string; cancellationReason?: string },
  ) => {
    setActionError('');
    setBusy(true);
    try {
      const res = await updateOrderStatus({ orderId: order.id, nextStatus, ...extra });
      if (!res.ok) setActionError(res.error || 'Status transition denied.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    await sendOrderMessage(order.id, msgText, attachmentLabel || undefined);
    setMsgText('');
    setAttachmentLabel('');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      const res = await submitReview({ orderId: order.id, rating: reviewRating, comment: reviewComment });
      if (!res.ok) setActionError(res.error || 'Could not submit review.');
      else setReviewComment('');
    } finally {
      setBusy(false);
    }
  };

  const handleDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disputeReason.trim().length < 10) {
      setActionError('Please describe the dispute reason (at least 10 characters).');
      return;
    }
    setBusy(true);
    try {
      await openDispute({
        orderId: order.id,
        reason: disputeReason,
        evidenceNote: disputeEvidence,
      });
      setShowDisputeForm(false);
      setDisputeReason('');
      setDisputeEvidence('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-room-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto"
    >
      <div className="bg-[#0B0F1A] border-t sm:border border-white/12 rounded-t-2xl sm:rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-[#0B0F1A]/95 backdrop-blur border-b border-white/10 px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A0B8]">
              <span className="font-mono text-white tabular-nums">{order.orderCode}</span>
              <span
                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium capitalize ${
                  STATUS_STYLE[order.status] ?? 'bg-white/10 text-white border-white/20'
                }`}
              >
                {order.status.replace(/_/g, ' ')}
              </span>
              <span className="tabular-nums">
                Revisions {order.revisionsUsed}/{order.revisionLimit}
              </span>
            </div>
            <h2 id="order-room-title" className="text-base sm:text-lg font-semibold text-white truncate">
              {order.serviceTitleSnapshot}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#94A0B8] hover:text-white rounded-lg border border-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left: Order Scope, Actions, Delivery & Timeline */}
          <div className="lg:col-span-7 space-y-6">
            {actionError && (
              <div
                role="alert"
                className="bg-red-950/50 border border-red-500/35 rounded-lg p-3 text-xs text-red-200"
              >
                {actionError}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-5 border-b border-white/10 text-sm">
              {showPricing && (
                <div>
                  <p className="text-xs text-[#94A0B8]">Agreed Price</p>
                  <p className="font-mono font-semibold text-white tabular-nums">
                    {formatCurrency(order.agreedPrice, order.currency)}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-[#94A0B8]">Customer</p>
                <p className="font-medium text-white truncate">{order.customerName}</p>
              </div>
              <div>
                <p className="text-xs text-[#94A0B8]">Creator</p>
                <p className="font-medium text-white truncate">{order.sellerName}</p>
              </div>
              <div>
                <p className="text-xs text-[#94A0B8]">Deadline</p>
                <p className="font-mono text-white tabular-nums">
                  {new Date(order.deadlineIso).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-white">Project Requirements</h3>
              <p className="text-sm text-[#CBD5E1] bg-[#101627] border border-white/10 rounded-xl p-4 leading-relaxed whitespace-pre-line">
                {order.requirements}
              </p>
            </div>

            {/* Only render payment status selector when payments are explicitly enabled by Super Admin */}
            {showPricing && (
              <div className="bg-[#101627] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="payment-arrangement" className="text-xs font-semibold text-white">
                    Payment Status
                  </label>
                  <select
                    id="payment-arrangement"
                    value={order.paymentArrangementStatus}
                    onChange={(e) =>
                      void updatePaymentArrangement(order.id, e.target.value as PaymentArrangementStatus)
                    }
                    className="min-h-[40px] px-2.5 py-1.5 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                  >
                    <option value="platform_disabled">Gateway Disabled</option>
                    <option value="external_unarranged">Pending Arrangement</option>
                    <option value="external_agreed">Agreed</option>
                    <option value="external_marked_paid">Marked Settled</option>
                  </select>
                </div>
              </div>
            )}

            {/* Delivery Proof */}
            {(order.deliveryNote || order.deliveryUrl) && (
              <div className="bg-[#0D1E18] border border-emerald-500/30 rounded-xl p-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-emerald-300">Submitted Delivery</h3>
                {order.deliveryNote && <p className="text-sm text-[#CBD5E1]">{order.deliveryNote}</p>}
                {order.deliveryUrl && (
                  <p className="text-xs font-mono text-[#22D3EE] break-all">{order.deliveryUrl}</p>
                )}
              </div>
            )}

            {/* Role-Specific Workflow Actions */}
            <div className="space-y-4 pt-2 border-t border-white/10">
              <h3 className="text-sm font-semibold text-white">Workflow Actions</h3>

              {viewAs === 'seller' && order.status === 'pending' && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runStatusChange('accepted', { note: 'Seller accepted order request.' })
                    }
                    className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                  >
                    Accept Order
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runStatusChange('rejected', { note: 'Seller declined order request.' })
                    }
                    className="w-full sm:w-auto px-5 min-h-[44px] bg-[#131829] border border-white/12 text-red-300 hover:border-red-400/40 text-sm font-medium rounded-lg"
                  >
                    Reject Request
                  </button>
                </div>
              )}

              {viewAs === 'seller' && order.status === 'accepted' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runStatusChange('in_progress', { note: 'Seller started production.' })
                  }
                  className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                >
                  Begin Work (Mark In Progress)
                </button>
              )}

              {viewAs === 'seller' &&
                (order.status === 'in_progress' || order.status === 'revision_requested') && (
                  <div className="space-y-3 bg-[#101627] border border-white/10 rounded-xl p-4">
                    <p className="text-xs font-semibold text-white">Submit Final / Revised Work</p>
                    <input
                      type="text"
                      value={deliveryUrl}
                      onChange={(e) => setDeliveryUrl(e.target.value)}
                      placeholder="Delivery file URL or cloud link (e.g., https://...)"
                      aria-label="Delivery file URL"
                      className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Describe included files, resolutions, and export details..."
                      aria-label="Delivery notes"
                      className="w-full px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runStatusChange('work_submitted', {
                          deliveryNote: deliveryNote || 'Final assets submitted for review.',
                          deliveryUrl,
                          note: 'Seller submitted delivery files for customer review.',
                        })
                      }
                      className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-xs font-medium rounded-lg"
                    >
                      Submit Delivery
                    </button>
                  </div>
                )}

              {viewAs === 'customer' && order.status === 'pending' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runStatusChange('cancelled', {
                      cancellationReason: 'Cancelled by customer before production began.',
                      note: 'Order cancelled by customer.',
                    })
                  }
                  className="w-full sm:w-auto px-5 min-h-[44px] bg-[#131829] border border-white/12 text-red-300 text-sm font-medium rounded-lg"
                >
                  Cancel Pending Request
                </button>
              )}

              {viewAs === 'customer' && order.status === 'work_submitted' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runStatusChange('completed', {
                        note: 'Customer approved delivery and completed the order.',
                      })
                    }
                    className="w-full sm:w-auto px-5 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg"
                  >
                    Accept & Complete Order
                  </button>

                  {order.revisionsUsed < order.revisionLimit && (
                    <div className="bg-[#101627] border border-white/10 rounded-xl p-4 space-y-2.5">
                      <label htmlFor="revision-note" className="text-xs font-medium text-white block">
                        Request Revision ({order.revisionLimit - order.revisionsUsed} remaining)
                      </label>
                      <input
                        id="revision-note"
                        type="text"
                        value={revisionNote}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        placeholder="Specify exact adjustments needed..."
                        className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          void runStatusChange('revision_requested', {
                            note: revisionNote || 'Customer requested a revision within limit.',
                          });
                          setRevisionNote('');
                        }}
                        className="w-full sm:w-auto px-4 min-h-[44px] bg-[#131829] border border-amber-400/40 text-amber-200 text-xs font-medium rounded-lg"
                      >
                        Request Revision
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Verified Review Form */}
              {viewAs === 'customer' && order.status === 'completed' && !alreadyReviewed && (
                <form
                  onSubmit={(e) => void handleReviewSubmit(e)}
                  className="bg-[#101627] border border-white/10 rounded-xl p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-white">Leave a Verified Review</p>
                  <div className="flex items-center gap-3 text-xs">
                    <label htmlFor="review-rating" className="text-[#94A0B8]">
                      Rating
                    </label>
                    <select
                      id="review-rating"
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="min-h-[40px] px-2.5 py-1 bg-[#070912] border border-white/12 rounded text-white"
                    >
                      <option value={5}>5 — Excellent</option>
                      <option value={4}>4 — Very Good</option>
                      <option value={3}>3 — Satisfactory</option>
                      <option value={2}>2 — Needs Work</option>
                      <option value={1}>1 — Poor</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with quality, communication, and turnaround..."
                    aria-label="Review comment"
                    className="w-full px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-xs font-medium rounded-lg"
                  >
                    Publish Review
                  </button>
                </form>
              )}

              {/* Dispute Trigger */}
              {viewAs !== 'super_admin' &&
                order.status !== 'completed' &&
                order.status !== 'cancelled' &&
                order.status !== 'rejected' &&
                order.status !== 'disputed' && (
                  <div className="pt-2">
                    {!showDisputeForm ? (
                      <button
                        type="button"
                        onClick={() => setShowDisputeForm(true)}
                        className="text-xs text-red-300 hover:text-red-200 underline min-h-[36px]"
                      >
                        Report Issue / Open Order Dispute
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => void handleDisputeSubmit(e)}
                        className="bg-red-950/20 border border-red-500/35 rounded-xl p-4 space-y-3"
                      >
                        <p className="text-xs font-semibold text-red-200">
                          Open Order Dispute (Admin Review)
                        </p>
                        <textarea
                          rows={2}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Explain the scope or delivery issue..."
                          aria-label="Dispute reason"
                          className="w-full px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                        />
                        <input
                          type="text"
                          value={disputeEvidence}
                          onChange={(e) => setDisputeEvidence(e.target.value)}
                          placeholder="Optional link to proof or screenshots"
                          aria-label="Dispute evidence"
                          className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={busy}
                            className="px-4 min-h-[44px] bg-red-600 hover:bg-red-500 text-white text-xs font-medium rounded-lg"
                          >
                            Submit Dispute
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDisputeForm(false)}
                            className="px-4 min-h-[44px] text-xs text-[#94A0B8]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
            </div>

            {/* Order Event Timeline */}
            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <h3 className="text-sm font-semibold text-white">Order Event History</h3>
              {order.events.length === 0 ? (
                <p className="text-xs text-[#64748B]">No events logged yet.</p>
              ) : (
                <ul className="space-y-2">
                  {order.events.map((evt) => (
                    <li key={evt.id} className="text-xs text-[#94A0B8] flex items-start justify-between gap-4">
                      <span>
                        <strong className="text-[#CBD5E1] font-medium">{evt.actorName}:</strong>{' '}
                        {evt.note}
                      </span>
                      <span className="font-mono text-[#64748B] shrink-0 tabular-nums">
                        {new Date(evt.createdAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right: Order-Specific Messaging Thread */}
          <div className="lg:col-span-5 bg-[#101627] border border-white/10 rounded-xl flex flex-col min-h-[380px]">
            <div className="px-4 py-3 border-b border-white/10">
              <h3 className="text-sm font-semibold text-white">Order Messages</h3>
              <p className="text-xs text-[#94A0B8]">Scoped to {order.orderCode}</p>
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px]">
              {order.messages.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-8">
                  No messages yet. Start the conversation below.
                </p>
              ) : (
                order.messages.map((m) => (
                  <div key={m.id} className="space-y-1 bg-[#070912] border border-white/10 rounded-lg p-3">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-white truncate">
                        {m.senderName}{' '}
                        <span className="text-[#64748B] font-normal">({m.senderRole})</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums shrink-0">
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{m.text}</p>
                    {m.attachmentLabel && (
                      <p className="text-[11px] text-[#22D3EE] inline-flex items-center gap-1 pt-1">
                        <Paperclip className="w-3 h-3" aria-hidden="true" />
                        <span>{m.attachmentLabel}</span>
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={(e) => void handleSendMessage(e)} className="p-3 border-t border-white/10 space-y-2">
              <input
                type="text"
                value={attachmentLabel}
                onChange={(e) => setAttachmentLabel(e.target.value)}
                placeholder="Optional attachment filename (e.g., draft-v2.png)"
                aria-label="Optional attachment filename"
                className="w-full min-h-[38px] px-3 py-1.5 bg-[#070912] border border-white/10 rounded-lg text-xs text-white placeholder:text-[#64748B]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write an order message..."
                  aria-label="Order message"
                  className="flex-1 min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white placeholder:text-[#64748B]"
                />
                <button
                  type="submit"
                  aria-label="Send order message"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center accent-gradient-btn text-white rounded-lg shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
