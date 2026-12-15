import { ArrowLeft, Image as ImageIcon, ShieldCheck, Star } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SafeImage } from './SafeImage';
import { ServiceCard } from './ServiceCard';

interface SellerProfilePageProps {
  sellerId: string;
  onNavigate: (path: string) => void;
}

export function SellerProfilePage({ sellerId, onNavigate }: SellerProfilePageProps) {
  const { state, session, toggleSavedService } = useMarketplace();
  const seller = state.sellers.find((s) => s.sellerId === sellerId);

  if (!seller) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Creator profile not found</h1>
        <p className="text-sm text-[#94A0B8]">This creator profile does not exist or has not been published yet.</p>
        <button
          type="button"
          onClick={() => onNavigate('/explore')}
          className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
        >
          Explore Services
        </button>
      </div>
    );
  }

  const sellerServices = state.services.filter(
    (s) => s.sellerId === seller.sellerId && s.status === 'published',
  );
  const sellerPortfolio = state.portfolioItems.filter((p) => p.sellerId === seller.sellerId);
  const sellerReviews = state.reviews.filter(
    (r) => r.sellerId === seller.sellerId && !r.isHidden,
  );
  const currentUser = state.users.find((u) => u.uid === session.uid);
  const savedIds = currentUser?.savedServiceIds ?? [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10 sm:space-y-12">
      <button
        type="button"
        onClick={() => onNavigate('/explore')}
        className="inline-flex items-center gap-2 text-sm text-[#94A0B8] hover:text-white min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Explore</span>
      </button>

      {/* Cover & Creator Identity */}
      <section className="glass-panel border border-white/10 rounded-2xl overflow-hidden">
        <div className="h-40 sm:h-52 w-full relative bg-[#111629]">
          <SafeImage
            src={seller.coverUrl}
            alt={`${seller.displayName} studio cover`}
            fallbackTitle={seller.displayName}
            priority
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D111C] via-[#0D111C]/45 to-transparent" />
        </div>

        <div className="px-5 sm:px-8 pb-7 -mt-10 relative space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold text-white">{seller.displayName}</h1>
                {seller.isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE]">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    Verified Creator
                  </span>
                )}
              </div>
              <p className="text-sm text-[#CBD5E1]">{seller.headline}</p>
              <p className="text-xs text-[#94A0B8] tabular-nums">
                @{seller.handle} · {seller.completedOrders} completed orders
              </p>
            </div>

            {seller.reviewCount > 0 ? (
              <div className="flex items-center gap-2 text-sm font-mono tabular-nums text-white">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" aria-hidden="true" />
                <span>{seller.ratingAverage.toFixed(1)}</span>
                <span className="text-[#94A0B8] font-sans text-xs">({seller.reviewCount} reviews)</span>
              </div>
            ) : (
              <span className="text-xs text-[#64748B]">No reviews yet</span>
            )}
          </div>

          <p className="text-sm text-[#94A0B8] max-w-3xl leading-relaxed">{seller.bio}</p>

          {seller.skills.length > 0 && (
            <p className="text-xs text-[#CBD5E1]">
              <span className="text-[#64748B]">Core Skills: </span>
              {seller.skills.join(' · ')}
            </p>
          )}
        </div>
      </section>

      {/* Genuine Uploaded Portfolio Showcase */}
      {state.controls.publicPortfolioVisibility ? (
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Portfolio Samples ({sellerPortfolio.length})
          </h2>
          {sellerPortfolio.length === 0 ? (
            <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-2">
              <ImageIcon className="w-6 h-6 text-[#64748B] mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-white">No portfolio samples uploaded yet</p>
              <p className="text-xs text-[#94A0B8] max-w-md mx-auto">
                FRAGZIVO only displays authentic portfolio images directly uploaded by this creator.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {sellerPortfolio.map((item) => (
                <article
                  key={item.id}
                  className="glass-panel border border-white/10 rounded-xl overflow-hidden"
                >
                  <div className="aspect-[16/10] bg-[#0D111C]">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackTitle={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    {item.category && <p className="text-xs text-[#22D3EE]">{item.category}</p>}
                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                    <p className="text-sm text-[#94A0B8] leading-relaxed">{item.description}</p>
                    {item.serviceTitle && (
                      <p className="text-xs text-[#64748B] pt-1">Related service: {item.serviceTitle}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="glass-panel border border-white/10 rounded-xl p-6 text-sm text-[#94A0B8]">
          Public portfolio galleries are currently hidden by platform settings.
        </div>
      )}

      {/* Published Services */}
      <section className="space-y-5">
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          Published Services ({sellerServices.length})
        </h2>
        {sellerServices.length === 0 ? (
          <p className="text-sm text-[#94A0B8]">This creator has not published any active services yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sellerServices.map((svc) => (
              <ServiceCard
                key={svc.id}
                service={svc}
                isSaved={savedIds.includes(svc.id)}
                onOpen={(id) => onNavigate(`/service/${id}`)}
                onToggleSave={toggleSavedService}
              />
            ))}
          </div>
        )}
      </section>

      {/* Genuine Reviews */}
      {sellerReviews.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold text-white">Verified Customer Reviews</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sellerReviews.map((rev) => (
              <article
                key={rev.id}
                className="glass-panel border border-white/10 rounded-xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-[#94A0B8]">
                  <span className="font-semibold text-white text-sm">{rev.customerName}</span>
                  <span className="font-mono text-amber-400 tabular-nums">{rev.rating.toFixed(1)} / 5.0</span>
                </div>
                <p className="text-sm text-[#CBD5E1]">{rev.comment}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
