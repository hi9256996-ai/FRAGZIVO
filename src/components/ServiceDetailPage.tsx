import { useState } from 'react';
import { ArrowLeft, Bookmark, Check, Clock, Image as ImageIcon, RefreshCw, ShieldCheck, Star } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  calculateCommissionSnapshot,
  formatCurrency,
  isPublicPricingVisible,
  validateOrderSubmission,
} from '../utils/marketplaceEngine';
import { SafeImage } from './SafeImage';

interface ServiceDetailPageProps {
  serviceId: string;
  onNavigate: (path: string) => void;
}

export function ServiceDetailPage({ serviceId, onNavigate }: ServiceDetailPageProps) {
  const { state, session, placeOrder, toggleSavedService } = useMarketplace();
  const [requirements, setRequirements] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderCode, setPlacedOrderCode] = useState<string | null>(null);

  const showPricing = isPublicPricingVisible(state.controls);
  const service = state.services.find((s) => s.id === serviceId);

  if (!service) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Service not found</h1>
        <p className="text-sm text-[#94A0B8]">This service listing may have been archived or removed.</p>
        <button
          type="button"
          onClick={() => onNavigate('/explore')}
          className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  const seller = state.sellers.find((s) => s.sellerId === service.sellerId);
  const servicePortfolio = state.portfolioItems.filter(
    (p) => p.sellerId === service.sellerId && (!p.serviceId || p.serviceId === service.id),
  );
  const serviceReviews = state.reviews.filter((r) => r.serviceId === service.id && !r.isHidden);
  const currentUser = state.users.find((u) => u.uid === session.uid);
  const isSaved = currentUser?.savedServiceIds.includes(service.id) ?? false;

  const feePreview = calculateCommissionSnapshot(
    {
      servicePrice: service.basePrice,
      serviceId: service.id,
      sellerId: service.sellerId,
      categoryId: service.categoryId,
    },
    state.commission,
  );

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateOrderSubmission({
      requirements,
      agreedTerms,
      paymentsEnabled: state.controls.paymentsEnabled,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);

    if (session.role === 'guest') {
      setFormErrors(['Please sign in first to submit an order request.']);
      return;
    }

    setSubmitting(true);
    try {
      const res = await placeOrder({ serviceId: service.id, requirements });
      if (!res.ok) {
        setFormErrors([res.error || 'Could not place order.']);
        return;
      }
      setPlacedOrderCode(res.order?.orderCode ?? null);
      setRequirements('');
      setAgreedTerms(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate('/explore')}
        className="inline-flex items-center gap-2 text-sm text-[#94A0B8] hover:text-white transition-colors min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Explore</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Media, Description, Package, Deliverables, Genuine Portfolio & Reviews */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A0B8]">
              <span className="text-[#22D3EE] font-medium">{service.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{service.orderCount} {service.orderCount === 1 ? 'order' : 'orders'}</span>
              {service.reviewCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-[#CBD5E1]">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" aria-hidden="true" />
                    {service.ratingAverage.toFixed(1)} ({service.reviewCount} {service.reviewCount === 1 ? 'review' : 'reviews'})
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              {service.title}
            </h1>
          </div>

          <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-white/10 bg-[#0D111C]">
            <SafeImage
              src={service.thumbnailUrl}
              alt={service.title}
              fallbackTitle={service.title}
              priority
              className="w-full h-full object-cover"
            />
          </div>

          <section className="space-y-4 border-t border-white/10 pt-8">
            <h2 className="text-xl font-semibold text-white">Service Scope & Package Details</h2>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed whitespace-pre-line">
              {service.description}
            </p>
            {service.packageDescription && service.packageDescription !== service.description && (
              <div className="glass-panel border border-white/10 rounded-xl p-4 space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
                  Included Package Summary
                </h3>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">{service.packageDescription}</p>
              </div>
            )}
            {service.deliverables.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h3 className="text-sm font-semibold text-white">Included Deliverables</h3>
                <ul className="space-y-2">
                  {service.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-[#CBD5E1]">
                      <Check className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {service.optionalAdditionalServices.length > 0 && (
              <div className="space-y-2.5 pt-3">
                <h3 className="text-sm font-semibold text-white">Optional Additional Services</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {service.optionalAdditionalServices.map((addon) => (
                    <div key={addon.id} className="glass-panel border border-white/10 rounded-xl p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-white">{addon.title}</p>
                        {showPricing && (
                          <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
                            +{formatCurrency(addon.extraPrice, service.currency)}
                          </span>
                        )}
                      </div>
                      {addon.description && (
                        <p className="text-xs text-[#94A0B8]">{addon.description}</p>
                      )}
                      {addon.extraDays > 0 && (
                        <p className="text-xs text-[#64748B] tabular-nums">+{addon.extraDays} extra days</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Genuine Seller Portfolio Samples */}
          {state.controls.publicPortfolioVisibility && (
            <section className="border-t border-white/10 pt-8 space-y-4">
              <h2 className="text-xl font-semibold text-white">Creator Portfolio Samples</h2>
              {servicePortfolio.length === 0 ? (
                <div className="glass-panel border border-white/10 rounded-xl p-6 text-center space-y-2">
                  <ImageIcon className="w-5 h-5 text-[#64748B] mx-auto" aria-hidden="true" />
                  <p className="text-sm text-[#94A0B8]">
                    This creator has not uploaded portfolio samples for this service yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {servicePortfolio.slice(0, 4).map((sample) => (
                    <article
                      key={sample.id}
                      className="glass-panel border border-white/10 rounded-xl overflow-hidden"
                    >
                      <div className="aspect-[16/10] bg-[#0D111C]">
                        <SafeImage
                          src={sample.imageUrl}
                          alt={sample.title}
                          fallbackTitle={sample.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 space-y-1">
                        <h3 className="text-sm font-semibold text-white">{sample.title}</h3>
                        <p className="text-xs text-[#94A0B8] line-clamp-2">{sample.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Creator Summary Card */}
          {seller && (
            <section className="border-t border-white/10 pt-8 space-y-4">
              <h2 className="text-xl font-semibold text-white">About the Creator</h2>
              <div className="glass-panel border border-white/10 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm flex-wrap">
                    <span className="font-semibold text-white text-base">{seller.displayName}</span>
                    {seller.isVerified && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#22D3EE]">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Verified Creator
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#94A0B8]">{seller.headline}</p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    @{seller.handle} · {seller.completedOrders} completed orders
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/seller/${seller.sellerId}`)}
                  className="px-4 min-h-[44px] text-sm font-medium bg-[#0D111C] hover:bg-[#171E33] border border-white/12 text-white rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  View Creator Profile
                </button>
              </div>
            </section>
          )}

          {/* Verified Reviews */}
          <section className="border-t border-white/10 pt-8 space-y-5">
            <h2 className="text-xl font-semibold text-white">
              Verified Reviews ({serviceReviews.length})
            </h2>
            {serviceReviews.length === 0 ? (
              <p className="text-sm text-[#94A0B8]">
                No reviews published yet for this service. Verified customers can review after order completion.
              </p>
            ) : (
              <div className="space-y-4">
                {serviceReviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="glass-panel border border-white/10 rounded-xl p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs text-[#94A0B8]">
                      <span className="font-medium text-white text-sm">{rev.customerName}</span>
                      <span className="font-mono text-amber-400 tabular-nums">
                        {rev.rating.toFixed(1)} / 5.0
                      </span>
                    </div>
                    <p className="text-sm text-[#CBD5E1] leading-relaxed">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Order Submission Panel (Zero Currency While Payments Disabled) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 glass-panel border border-white/12 rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/10">
            <div className="space-y-1">
              {showPricing ? (
                <>
                  <p className="text-xs text-[#94A0B8]">
                    {service.pricingType === 'starting_from' ? 'Starting Price' : 'Fixed Package Rate'}
                  </p>
                  <p className="font-mono text-3xl font-bold text-white tabular-nums">
                    {formatCurrency(service.basePrice, service.currency)}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#22D3EE] font-medium">Free Launch Marketplace</p>
                  <p className="text-xl font-bold text-white">Direct Creator Order</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => void toggleSavedService(service.id)}
              aria-pressed={isSaved}
              className={`px-3.5 min-h-[44px] rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isSaved
                  ? 'border-[#8B5CF6] bg-[#7C3AED]/20 text-[#C4B5FD]'
                  : 'border-white/12 text-[#CBD5E1] hover:border-white/25'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <Clock className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
              <span className="tabular-nums">{service.deliveryDays}-day delivery</span>
            </div>
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <RefreshCw className="w-4 h-4 text-[#8B5CF6]" aria-hidden="true" />
              <span className="tabular-nums">{service.revisionCount} {service.revisionCount === 1 ? 'revision' : 'revisions'}</span>
            </div>
          </div>

          {showPricing ? (
            <div className="bg-[#080B14] border border-white/10 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#CBD5E1]">
                <span>Service Price</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(feePreview.servicePrice, service.currency)}
                </span>
              </div>
              {state.controls.platformFeesEnabled && (
                <div className="flex items-center justify-between text-[#94A0B8]">
                  <span>Platform Fee</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(feePreview.customerPlatformFee, service.currency)}
                  </span>
                </div>
              )}
              {feePreview.commissionEnabled && (
                <div className="flex items-center justify-between text-[#94A0B8]">
                  <span>Platform Commission</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(feePreview.platformCommission, service.currency)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#080B14] border border-white/10 rounded-xl p-4 text-xs text-[#94A0B8] leading-relaxed">
              Submit your project brief directly to <strong className="text-white">{service.sellerName}</strong>.
              Track order milestones, chat in your dedicated order room, and review deliverables completely free during launch.
            </div>
          )}

          {placedOrderCode ? (
            <div className="bg-[#0D1E18] border border-emerald-500/35 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-white">
                Order {placedOrderCode} Submitted
              </h3>
              <p className="text-sm text-[#CBD5E1]">
                Your order request has been saved and sent to {service.sellerName}. Track status and message the creator from your dashboard.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/customer')}
                className="w-full min-h-[44px] px-4 accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                Open Customer Dashboard
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleOrderSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="order-requirements" className="block text-sm font-medium text-white">
                  Project Requirements
                </label>
                <textarea
                  id="order-requirements"
                  rows={4}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Describe your game title (Free Fire, BGMI, Valorant), channel link, style notes, or clip references..."
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#94A0B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#070912] text-[#8B5CF6]"
                />
                <span>
                  I confirm my project requirements, delivery timeline ({service.deliveryDays} days), and included revision count ({service.revisionCount}).
                </span>
              </label>

              {formErrors.length > 0 && (
                <div
                  role="alert"
                  className="bg-red-950/50 border border-red-500/35 rounded-lg p-3 space-y-1 text-xs text-red-200"
                >
                  {formErrors.map((err) => (
                    <p key={err}>{err}</p>
                  ))}
                </div>
              )}

              {session.role === 'guest' ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="w-full min-h-[46px] px-4 accent-gradient-btn text-white text-sm font-medium rounded-lg transition-all"
                >
                  Sign In to Place Order Request
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!state.controls.orderPlacement || submitting}
                  className="w-full min-h-[46px] px-4 accent-gradient-btn disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-all"
                >
                  {!state.controls.orderPlacement
                    ? 'Order Placement Temporarily Paused'
                    : submitting
                      ? 'Submitting Order...'
                      : 'Submit Order Request'}
                </button>
              )}
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
