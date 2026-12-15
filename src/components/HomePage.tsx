import { useState } from 'react';
import { ArrowRight, PlusCircle, Search, Sparkles } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { ASSET_IMAGES } from '../data/seedCatalog';
import { SafeImage } from './SafeImage';
import { ServiceCard } from './ServiceCard';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

export function HomePage({ onNavigate, onSearchSubmit, onSelectCategory }: HomePageProps) {
  const { state, session, dataLoading, toggleSavedService } = useMarketplace();
  const [heroSearch, setHeroSearch] = useState('');

  const publishedServices = state.services.filter((s) => s.status === 'published');
  const featuredServices = publishedServices
    .sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return a.featuredOrder - b.featuredOrder;
    })
    .slice(0, 6);

  const visibleCategories = state.categories
    .filter((c) => c.isEnabled && !c.isArchived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const currentUser = state.users.find((u) => u.uid === session.uid);
  const savedIds = currentUser?.savedServiceIds ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(heroSearch);
  };

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* Section 1: Asymmetric Split Hero + Real Live Metrics Strip */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="hero-depth-grid absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-20 lg:pb-20 space-y-10 sm:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5 sm:space-y-6">
              <p className="text-sm font-medium text-[#22D3EE]">
                {state.settings.tagline}
              </p>
              <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-white leading-[1.08]">
                {state.settings.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-[#94A0B8] leading-relaxed max-w-xl">
                {state.settings.heroSubtitle}
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 pt-1 max-w-xl">
                <label htmlFor="hero-search" className="sr-only">
                  Search gaming services
                </label>
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-search"
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Free Fire thumbnail, gaming logo, montage edit..."
                    className="w-full min-h-[46px] pl-10 pr-4 py-3 bg-[#0D111C] border border-white/12 rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 min-h-[46px] accent-gradient-btn text-white text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
                >
                  <span>Explore Services</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#94A0B8] pt-1">
                <span>Free Launch Marketplace</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span>Genuine Creator Portfolios</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span>Direct Order Rooms & Revisions</span>
              </div>
            </div>

            <div className="lg:col-span-6 perspective-stage flex items-stretch">
              <div className="card-3d relative w-full rounded-2xl overflow-hidden border border-white/12 bg-[#0D111C] min-h-[280px] sm:min-h-[320px]">
                <SafeImage
                  src={ASSET_IMAGES.heroStudio}
                  alt="FRAGZIVO gaming creator studio showcasing montage editing, Free Fire thumbnails, and esports logo design"
                  fallbackTitle="FRAGZIVO Gaming Creator Marketplace"
                  priority
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070912] via-[#070912]/70 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#22D3EE] font-medium">Gaming Creator Production Hub</p>
                    <p className="text-sm sm:text-lg font-semibold text-white leading-snug">
                      Built for Free Fire, BGMI, Valorant, Streamers & Esports Teams
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(session.role === 'guest' ? '/login' : '/explore')}
                    className="px-4 min-h-[44px] w-full sm:w-auto bg-[#0D111C]/95 hover:bg-[#171E33] border border-[#8B5CF6]/50 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    {session.role === 'guest' ? 'Join Free' : 'Browse Catalog'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Platform Strip — Zero Fake Numbers or Currency Figures */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-white/10">
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                Free
              </p>
              <p className="text-sm text-[#94A0B8]">Phase 1 Launch Access</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {visibleCategories.length}
              </p>
              <p className="text-sm text-[#94A0B8]">Gaming Service Categories</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {publishedServices.length}
              </p>
              <p className="text-sm text-[#94A0B8]">Published Creator Services</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {state.sellers.length}
              </p>
              <p className="text-sm text-[#94A0B8]">Registered Gaming Creators</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Live Published Gaming Creator Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Published Creator Services
            </h2>
            <p className="text-sm text-[#94A0B8] max-w-2xl">
              Live listings published directly by registered gaming designers, thumbnail artists, and montage editors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/explore')}
            className="text-sm font-medium text-[#22D3EE] hover:text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[44px]"
          >
            <span>View all services</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {dataLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-panel border border-white/10 rounded-xl p-5 space-y-4 animate-pulse">
                <div className="aspect-[4/3] rounded-lg bg-white/5" />
                <div className="h-4 w-2/3 bg-white/10 rounded" />
                <div className="h-3 w-1/2 bg-white/5 rounded" />
              </div>
            ))}
          </div>
        ) : featuredServices.length === 0 ? (
          <div className="glass-panel border border-white/10 rounded-2xl p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#7C3AED]/15 border border-[#8B5CF6]/30 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6 text-[#22D3EE]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-semibold text-white">No creator services published yet</h3>
              <p className="text-sm text-[#94A0B8] leading-relaxed">
                FRAGZIVO shows only real services published by registered gaming creators. Sign in as a seller to publish the first thumbnail, logo, overlay, or video editing listing.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate(session.role === 'seller' ? '/dashboard/seller' : '/login')}
                className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg inline-flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>{session.role === 'seller' ? 'Publish a Service' : 'Become a Gaming Creator'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/categories')}
                className="px-5 min-h-[44px] bg-[#0D111C] hover:bg-[#171E33] border border-white/12 text-white text-sm font-medium rounded-lg"
              >
                Browse Gaming Categories
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
            {featuredServices.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                isSaved={savedIds.includes(service.id)}
                onOpen={(id) => onNavigate(`/service/${id}`)}
                onToggleSave={toggleSavedService}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: 10 Gaming Service Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Gaming Creative Specialties
            </h2>
            <p className="text-sm text-[#94A0B8] max-w-2xl">
              Dedicated categories covering Free Fire thumbnails, esports logos, channel banners, montage editing, stream overlays, and gaming social graphics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/categories')}
            className="text-sm font-medium text-[#22D3EE] hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
          >
            Explore directory
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {visibleCategories.map((cat, idx) => {
            const count = state.services.filter(
              (s) => s.status === 'published' && s.categoryId === cat.id,
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="text-left p-4 sm:p-5 glass-panel hover:bg-[#141A2E] border border-white/10 hover:border-[#22D3EE]/50 rounded-xl transition-colors flex flex-col justify-between gap-4 min-h-[120px]"
              >
                <div className="space-y-2">
                  <p className="font-mono text-xs text-[#8B5CF6] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </p>
                  <h3 className="text-sm font-semibold text-white leading-snug">{cat.name}</h3>
                </div>
                <p className="text-xs text-[#94A0B8] tabular-nums">
                  {count} {count === 1 ? 'listing' : 'listings'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: How It Works — Clean Free Launch Collaboration */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="glass-panel border border-white/10 rounded-2xl p-6 sm:p-8 lg:p-12 space-y-8 sm:space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Built for gaming creators, completely free to launch
              </h2>
              <p className="text-sm text-[#94A0B8] leading-relaxed">
                Register as a gaming buyer or creative specialist, showcase genuine uploaded portfolio work, and collaborate inside structured order rooms with milestone tracking and revision history.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg transition-all whitespace-nowrap"
              >
                Start Free as Creator or Buyer
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/how-it-works')}
                className="px-5 min-h-[44px] bg-[#0D111C] hover:bg-[#171E33] border border-white/12 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                Read Workflow
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 pt-6 border-t border-white/10">
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-white">01. Select & Submit Brief</h3>
              <p className="text-sm text-[#94A0B8] leading-relaxed">
                Inspect creator portfolios, delivery timelines, and revision allowances, then submit a clear creative brief for your channel.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-white">02. Collaborate & Track</h3>
              <p className="text-sm text-[#94A0B8] leading-relaxed">
                Message inside your dedicated order room, track live order milestones, and request revisions cleanly within scope.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-white">03. Approve & Review</h3>
              <p className="text-sm text-[#94A0B8] leading-relaxed">
                Accept completed deliveries and publish verified reviews tied directly to completed orders.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
