import { ArrowRight } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SafeImage } from './SafeImage';

interface CategoriesPageProps {
  onSelectCategory: (categoryId: string) => void;
}

export function CategoriesPage({ onSelectCategory }: CategoriesPageProps) {
  const { state } = useMarketplace();
  const visibleCategories = state.categories
    .filter((c) => c.isEnabled && !c.isArchived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Gaming Service Categories</h1>
        <p className="text-sm text-[#94A0B8] max-w-2xl">
          Dedicated creative specialties tailored for Free Fire, BGMI, Valorant, YouTubers, streamers, and esports organizations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleCategories.map((cat, index) => {
          const count = state.services.filter(
            (s) => s.status === 'published' && s.categoryId === cat.id,
          ).length;

          return (
            <article
              key={cat.id}
              className="glass-panel border border-white/10 hover:border-[#22D3EE]/45 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-5 transition-colors"
            >
              <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#0D111C]">
                <SafeImage
                  src={cat.coverUrl}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-3 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#94A0B8]">
                    <span className="font-mono text-[#8B5CF6] tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="tabular-nums">
                      {count} active {count === 1 ? 'service' : 'services'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-white">{cat.name}</h2>
                  <p className="text-sm text-[#94A0B8] leading-relaxed">{cat.description}</p>
                  {cat.subcategories.length > 0 && (
                    <p className="text-xs text-[#64748B] pt-1">
                      Includes: {cat.subcategories.join(' · ')}
                    </p>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#22D3EE] hover:text-white transition-colors min-h-[40px]"
                  >
                    <span>Browse listings</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
