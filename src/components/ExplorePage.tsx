import { useMemo, useState } from 'react';
import { PlusCircle, Scale, Search, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  filterAndSortServices,
  formatCurrency,
  isPublicPricingVisible,
} from '../utils/marketplaceEngine';
import { ServiceCard } from './ServiceCard';

interface ExplorePageProps {
  initialQuery?: string;
  initialCategoryId?: string;
  onNavigate: (path: string) => void;
}

export function ExplorePage({
  initialQuery = '',
  initialCategoryId = 'all',
  onNavigate,
}: ExplorePageProps) {
  const { state, session, dataLoading, dataError, refreshData, toggleSavedService } = useMarketplace();
  const [queryText, setQueryText] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating' | 'delivery'>('featured');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const showPricing = isPublicPricingVisible(state.controls);

  const visibleCategories = state.categories
    .filter((c) => c.isEnabled && !c.isArchived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const effectiveSortBy =
    !showPricing && (sortBy === 'price_asc' || sortBy === 'price_desc') ? 'featured' : sortBy;

  const results = useMemo(
    () =>
      filterAndSortServices(state.services, {
        query: queryText,
        categoryId,
        verifiedOnly,
        maxPrice: showPricing && maxPrice ? Number(maxPrice) : null,
        sortBy: effectiveSortBy,
      }),
    [state.services, queryText, categoryId, verifiedOnly, showPricing, maxPrice, effectiveSortBy],
  );

  const totalPublished = state.services.filter((s) => s.status === 'published').length;
  const currentUser = state.users.find((u) => u.uid === session.uid);
  const savedIds = currentUser?.savedServiceIds ?? [];

  const toggleCompare = (serviceId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(serviceId)) return prev.filter((id) => id !== serviceId);
      if (prev.length >= 3) return [...prev.slice(1), serviceId];
      return [...prev, serviceId];
    });
  };

  const comparedServices = state.services.filter((s) => compareIds.includes(s.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Explore Gaming Services</h1>
          <p className="text-sm text-[#94A0B8]">
            Discover, filter, and compare real services published by registered gaming creators.
          </p>
        </div>
        <p className="text-sm font-mono text-[#94A0B8] tabular-nums">
          {results.length} {results.length === 1 ? 'service' : 'services'} available
        </p>
      </div>

      {dataError && (
        <div role="alert" className="bg-red-950/50 border border-red-500/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-100">
          <span>{dataError}</span>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="px-3.5 min-h-[40px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 rounded-lg text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Controls Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className={`${showPricing ? 'md:col-span-5' : 'md:col-span-7'} relative`}>
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="explore-search" className="sr-only">
            Search services by title, creator, or skill
          </label>
          <input
            id="explore-search"
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search Free Fire thumbnails, gaming logos, montage editing..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-[#0D111C] border border-white/10 rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22D3EE]"
          />
        </div>

        {showPricing && (
          <div className="md:col-span-2">
            <label htmlFor="explore-max-price" className="sr-only">
              Maximum price
            </label>
            <input
              id="explore-max-price"
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max price"
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#0D111C] border border-white/10 rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22D3EE] tabular-nums"
            />
          </div>
        )}

        <div className="md:col-span-3">
          <label htmlFor="explore-sort" className="sr-only">
            Sort services
          </label>
          <select
            id="explore-sort"
            value={effectiveSortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#0D111C] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#22D3EE]"
          >
            <option value="featured">Sort: Featured</option>
            {showPricing && <option value="price_asc">Sort: Price Low to High</option>}
            {showPricing && <option value="price_desc">Sort: Price High to Low</option>}
            <option value="rating">Sort: Highest Rated</option>
            <option value="delivery">Sort: Fastest Delivery</option>
          </select>
        </div>

        <div className="md:col-span-2 flex items-center">
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            aria-pressed={verifiedOnly}
            className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
              verifiedOnly
                ? 'bg-[#7C3AED]/20 border-[#8B5CF6] text-[#C4B5FD]'
                : 'bg-[#0D111C] border-white/10 text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            Verified Only
          </button>
        </div>
      </div>

      {/* Category Filter Controls */}
      <div
        className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-2"
        role="group"
        aria-label="Category filters"
      >
        <button
          type="button"
          onClick={() => setCategoryId('all')}
          className={`px-3.5 min-h-[38px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
            categoryId === 'all'
              ? 'accent-gradient-btn text-white'
              : 'bg-[#0D111C] text-[#94A0B8] hover:text-white border border-white/10'
          }`}
        >
          All Categories
        </button>
        {visibleCategories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryId(cat.id)}
            className={`px-3.5 min-h-[38px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              categoryId === cat.id
                ? 'accent-gradient-btn text-white'
                : 'bg-[#0D111C] text-[#94A0B8] hover:text-white border border-white/10'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Compare Bar */}
      {comparedServices.length > 0 && (
        <div className="glass-panel border border-[#22D3EE]/40 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-white">
            <Scale className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
            <span>
              Comparing <strong className="tabular-nums">{comparedServices.length}</strong> of 3 selected services
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCompareOpen((v) => !v)}
              className="px-4 min-h-[40px] text-xs font-medium accent-gradient-btn text-white rounded-lg"
            >
              {compareOpen ? 'Hide Comparison' : 'Compare Side-by-Side'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                setCompareOpen(false);
              }}
              className="text-xs text-[#94A0B8] hover:text-white min-h-[40px] px-2"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Matrix */}
      {compareOpen && comparedServices.length > 0 && (
        <div className="glass-panel border border-white/10 rounded-xl p-5 overflow-x-auto space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Service Comparison</h2>
            <button
              type="button"
              onClick={() => setCompareOpen(false)}
              aria-label="Close comparison table"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A0B8] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[#94A0B8]">
                <th className="py-2.5 pr-4 font-medium">Attribute</th>
                {comparedServices.map((s) => (
                  <th key={s.id} className="py-2.5 px-4 font-semibold text-white">
                    {s.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-[#CBD5E1]">
              <tr>
                <td className="py-2.5 pr-4 text-[#94A0B8]">Creator</td>
                {comparedServices.map((s) => (
                  <td key={s.id} className="py-2.5 px-4">
                    {s.sellerName} {s.sellerVerified ? '(Verified)' : ''}
                  </td>
                ))}
              </tr>
              {showPricing && (
                <tr>
                  <td className="py-2.5 pr-4 text-[#94A0B8]">Price</td>
                  {comparedServices.map((s) => (
                    <td key={s.id} className="py-2.5 px-4 font-mono tabular-nums text-white">
                      {s.pricingType === 'starting_from' ? 'From ' : ''}
                      {formatCurrency(s.basePrice, s.currency)}
                    </td>
                  ))}
                </tr>
              )}
              <tr>
                <td className="py-2.5 pr-4 text-[#94A0B8]">Delivery Time</td>
                {comparedServices.map((s) => (
                  <td key={s.id} className="py-2.5 px-4 tabular-nums">
                    {s.deliveryDays} days
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[#94A0B8]">Revisions</td>
                {comparedServices.map((s) => (
                  <td key={s.id} className="py-2.5 px-4 tabular-nums">
                    {s.revisionCount} included
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[#94A0B8]">Action</td>
                {comparedServices.map((s) => (
                  <td key={s.id} className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/service/${s.id}`)}
                      className="text-xs font-medium text-[#22D3EE] hover:text-white"
                    >
                      Open Service →
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Loading / Empty / Results Grid */}
      {dataLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-panel border border-white/10 rounded-xl p-5 space-y-4 animate-pulse">
              <div className="aspect-[4/3] rounded-lg bg-white/5" />
              <div className="h-4 w-3/4 bg-white/10 rounded" />
              <div className="h-3 w-1/2 bg-white/5 rounded" />
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="glass-panel border border-white/10 rounded-2xl p-8 sm:p-12 text-center space-y-4">
          <h2 className="text-lg font-semibold text-white">
            {totalPublished === 0 ? 'No gaming services published yet' : 'No matching services found'}
          </h2>
          <p className="text-sm text-[#94A0B8] max-w-md mx-auto leading-relaxed">
            {totalPublished === 0
              ? 'FRAGZIVO displays only authentic services published by registered gaming creators. Sign in as a seller to publish the first service listing.'
              : 'Try clearing a filter or searching for a broader gaming service category.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {totalPublished === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate(session.role === 'seller' ? '/dashboard/seller' : '/login')}
                className="px-5 min-h-[44px] text-sm font-medium accent-gradient-btn text-white rounded-lg inline-flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>{session.role === 'seller' ? 'Publish First Service' : 'Join as a Creator'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQueryText('');
                  setCategoryId('all');
                  setVerifiedOnly(false);
                  setMaxPrice('');
                }}
                className="px-5 min-h-[44px] text-sm font-medium accent-gradient-btn text-white rounded-lg"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
          {results.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              isSaved={savedIds.includes(service.id)}
              isCompared={compareIds.includes(service.id)}
              onOpen={(id) => onNavigate(`/service/${id}`)}
              onToggleSave={toggleSavedService}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}
    </div>
  );
}
