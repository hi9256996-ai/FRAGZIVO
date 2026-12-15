import { Bookmark, Check, Clock, RefreshCw, Scale, Star } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type { ServiceListing } from '../types/marketplace';
import { formatCurrency, isPublicPricingVisible } from '../utils/marketplaceEngine';
import { SafeImage } from './SafeImage';

interface ServiceCardProps {
  service: ServiceListing;
  isSaved?: boolean;
  isCompared?: boolean;
  onOpen: (serviceId: string) => void;
  onToggleSave?: (serviceId: string) => void;
  onToggleCompare?: (serviceId: string) => void;
}

export function ServiceCard({
  service,
  isSaved = false,
  isCompared = false,
  onOpen,
  onToggleSave,
  onToggleCompare,
}: ServiceCardProps) {
  const { state } = useMarketplace();
  const showPrice = isPublicPricingVisible(state.controls);

  return (
    <article className="card-3d group glass-panel border border-white/10 hover:border-[#8B5CF6]/45 rounded-xl overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(service.id)}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] block"
        aria-label={`View service: ${service.title}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#131829]">
          <SafeImage
            src={service.thumbnailUrl}
            alt={service.title}
            fallbackTitle={service.categoryName}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#070912]/90 via-[#070912]/35 to-transparent pointer-events-none" />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-[#CBD5E1]">
            <span className="truncate font-medium">{service.categoryName}</span>
            {service.isFeatured && (
              <span className="text-[#22D3EE] font-medium shrink-0 ml-2">
                {service.featuredBadge || 'Featured'}
              </span>
            )}
          </div>
        </div>
      </button>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#94A0B8]">
            <span className="text-[#CBD5E1] font-medium truncate">{service.sellerName}</span>
            {service.sellerVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#22D3EE] shrink-0">Verified</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" aria-hidden="true" />
              {service.deliveryDays}d delivery
            </span>
          </div>

          <h3 className="text-base font-semibold text-white leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onOpen(service.id)}
              className="text-left hover:text-[#22D3EE] transition-colors focus-visible:outline-none focus-visible:underline"
            >
              {service.title}
            </button>
          </h3>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {showPrice ? (
              <p className="font-mono text-base font-semibold text-white tabular-nums">
                {service.pricingType === 'starting_from' ? 'From ' : ''}
                {formatCurrency(service.basePrice, service.currency)}
              </p>
            ) : (
              <p className="text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 tabular-nums">
                <RefreshCw className="w-3.5 h-3.5 text-[#8B5CF6]" aria-hidden="true" />
                <span>{service.revisionCount} {service.revisionCount === 1 ? 'revision' : 'revisions'}</span>
              </p>
            )}

            {service.reviewCount > 0 ? (
              <p className="text-xs text-[#94A0B8] flex items-center gap-1 tabular-nums mt-0.5">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" aria-hidden="true" />
                <span>{service.ratingAverage.toFixed(1)}</span>
                <span aria-hidden="true">·</span>
                <span>{service.reviewCount} {service.reviewCount === 1 ? 'review' : 'reviews'}</span>
              </p>
            ) : (
              <p className="text-xs text-[#64748B] mt-0.5">New creator listing</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(service.id)}
                aria-label={isCompared ? `Remove ${service.title} from comparison` : `Compare ${service.title}`}
                aria-pressed={isCompared}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border text-xs transition-colors ${
                  isCompared
                    ? 'border-[#22D3EE] bg-[#06B6D4]/15 text-[#22D3EE]'
                    : 'border-white/10 text-[#94A0B8] hover:text-white hover:border-white/25'
                }`}
              >
                {isCompared ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
              </button>
            )}
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(service.id)}
                aria-label={isSaved ? `Unsave ${service.title}` : `Save ${service.title}`}
                aria-pressed={isSaved}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border transition-colors ${
                  isSaved
                    ? 'border-[#8B5CF6] bg-[#7C3AED]/20 text-[#C4B5FD]'
                    : 'border-white/10 text-[#94A0B8] hover:text-white hover:border-white/25'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
