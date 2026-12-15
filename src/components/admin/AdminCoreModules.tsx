import { useState } from 'react';
import { RefreshCw, ShieldCheck, Star } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import type { UserRole } from '../../types/marketplace';
import { formatCurrency, isPublicPricingVisible } from '../../utils/marketplaceEngine';

export type AdminCoreSection =
  | 'overview'
  | 'users'
  | 'sellers'
  | 'categories'
  | 'services'
  | 'orders'
  | 'disputes'
  | 'reviews'
  | 'support';

interface AdminCoreModulesProps {
  section: AdminCoreSection;
  onInspectOrder: (orderId: string) => void;
}

export function AdminCoreModules({ section, onInspectOrder }: AdminCoreModulesProps) {
  const {
    state,
    analytics,
    dataLoading,
    cloudSynced,
    refreshData,
    seedCatalogToFirestore,
    updateUserAdminAction,
    toggleSellerVerification,
    upsertCategory,
    toggleCategoryState,
    toggleServiceFeatured,
    moderateServiceStatus,
    resolveDispute,
    toggleReviewHidden,
    replySupportTicket,
  } = useMarketplace();

  const showPricing = isPublicPricingVisible(state.controls);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSubs, setCatSubs] = useState('');
  const [catOrder, setCatOrder] = useState(String(state.categories.length + 1));

  // Dispute & support reply state
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  if (section === 'overview') {
    const openDisputes = state.disputes.filter(
      (d) => d.status === 'open' || d.status === 'under_review',
    ).length;
    const openTickets = state.tickets.filter((t) => t.status !== 'resolved').length;
    const activeCategories = state.categories.filter((c) => c.isEnabled && !c.isArchived).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Real Firestore Platform Analytics
            </h1>
            <p className="text-xs sm:text-sm text-[#94A0B8]">
              Designated Owner:{' '}
              <span className="font-mono text-[#CBD5E1]">{state.settings.primaryAdminEmail}</span> ·
              Live counts from Cloud Firestore (zero demo data)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={dataLoading}
              className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/12 text-xs font-medium text-white rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              <span>{dataLoading ? 'Refreshing...' : 'Refresh Live Data'}</span>
            </button>
            <button
              type="button"
              onClick={() => void seedCatalogToFirestore()}
              className="min-h-[44px] px-4 accent-gradient-btn text-xs font-medium text-white rounded-xl"
            >
              {cloudSynced ? 'Sync Default Config' : 'Initialize Categories & Config'}
            </button>
          </div>
        </div>

        {/* Account & Catalog Metrics (Metrics 1-4) */}
        <section aria-label="Account and catalog analytics" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
            Users & Catalog (Live Firestore)
          </h2>
          {dataLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-4 h-24 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Total Registered Users</p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {analytics.totalUsers}
                </p>
              </div>
              <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Total Customers</p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {analytics.totalCustomers}
                </p>
              </div>
              <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Total Sellers</p>
                <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">
                  {analytics.totalSellers}
                </p>
              </div>
              <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Total Published Services</p>
                <p className="font-mono text-2xl font-bold text-[#A78BFA] tabular-nums">
                  {analytics.totalPublishedServices}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Order Lifecycle Metrics (Metrics 5-10) */}
        <section aria-label="Order lifecycle analytics" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
            Order Lifecycle Breakdown
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">Total Orders</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {analytics.totalOrders}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">Pending</p>
              <p className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                {analytics.pendingOrders}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">Accepted</p>
              <p className="font-mono text-xl font-bold text-sky-300 tabular-nums">
                {analytics.acceptedOrders}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">In Progress</p>
              <p className="font-mono text-xl font-bold text-[#A78BFA] tabular-nums">
                {analytics.inProgressOrders}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">Completed</p>
              <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
                {analytics.completedOrders}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#94A0B8]">Cancelled</p>
              <p className="font-mono text-xl font-bold text-red-300 tabular-nums">
                {analytics.cancelledOrders}
              </p>
            </div>
          </div>
        </section>

        {/* Reviews, Portfolio & Operations (Metric 11 + Ops) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
            <p className="text-xs text-[#94A0B8]">Total Genuine Reviews</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              {analytics.totalGenuineReviews}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
            <p className="text-xs text-[#94A0B8]">Active Gaming Categories</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              {activeCategories} / {state.categories.length}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1">
            <p className="text-xs text-[#94A0B8]">Open Disputes / Tickets</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              {openDisputes} / {openTickets}
            </p>
          </div>
        </div>

        {/* Phase 1 Monetization Lock Status (No currency/revenue cards while OFF) */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">Phase 1 Free Marketplace Status</h2>
            <span className="text-[11px] font-mono text-emerald-400">
              {showPricing ? 'MONETIZATION ACTIVE' : 'ALL MONETIZATION OFF'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-[#94A0B8]">Payments</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.paymentsEnabled ? 'ENABLED' : 'OFF'}
              </p>
            </div>
            <div>
              <p className="text-[#94A0B8]">Commission</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.commissionEnabled ? `${state.commission.defaultRatePercent}%` : 'OFF (0%)'}
              </p>
            </div>
            <div>
              <p className="text-[#94A0B8]">Memberships</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.membershipsEnabled ? 'ENABLED' : 'OFF'}
              </p>
            </div>
            <div>
              <p className="text-[#94A0B8]">Featured Listings</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.featuredListingsEnabled ? 'ENABLED' : 'OFF'}
              </p>
            </div>
            <div>
              <p className="text-[#94A0B8]">Advertisements</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.advertisementsEnabled ? 'ENABLED' : 'OFF'}
              </p>
            </div>
            <div>
              <p className="text-[#94A0B8]">Platform Fees</p>
              <p className="font-mono text-white mt-0.5">
                {state.controls.platformFeesEnabled ? 'ENABLED' : 'OFF'}
              </p>
            </div>
          </div>
        </div>

        {/* Recent Registrations & Recent Real Orders (Metrics 12 & 13) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="glass-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Recent Registrations ({analytics.recentRegistrations.length})
            </h2>
            {analytics.recentRegistrations.length === 0 ? (
              <p className="text-xs text-[#94A0B8] py-4">
                No registered user records found in Firestore yet.
              </p>
            ) : (
              <div className="divide-y divide-white/8">
                {analytics.recentRegistrations.map((u) => (
                  <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{u.displayName}</p>
                      <p className="text-xs font-mono text-[#94A0B8] truncate">{u.email}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-mono capitalize text-[#22D3EE]">
                        {u.role.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="glass-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Recent Real Orders ({analytics.recentOrders.length})
            </h2>
            {analytics.recentOrders.length === 0 ? (
              <p className="text-xs text-[#94A0B8] py-4">
                No real orders recorded in Firestore yet.
              </p>
            ) : (
              <div className="divide-y divide-white/8">
                {analytics.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#94A0B8]">
                        {order.orderCode} ·{' '}
                        <span className="capitalize text-white">
                          {order.status.replace(/_/g, ' ')}
                        </span>
                      </p>
                      <p className="text-sm font-medium text-white truncate">
                        {order.serviceTitleSnapshot}
                      </p>
                      <p className="text-xs text-[#94A0B8] truncate">
                        {order.customerName} → {order.sellerName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectOrder(order.id)}
                      className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 rounded-xl text-xs font-medium text-white shrink-0"
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  if (section === 'users') {
    return (
      <div className="space-y-5">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          User & Role Management ({state.users.length})
        </h1>
        {state.users.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No users have signed up yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.users.map((u) => (
              <div
                key={u.uid}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-white truncate">{u.displayName}</p>
                  <p className="text-xs font-mono text-[#94A0B8] truncate">{u.email}</p>
                  <p className="text-xs">
                    <span className={u.isSuspended ? 'text-red-300' : 'text-emerald-400'}>
                      {u.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Role for ${u.displayName}`}
                    value={u.role}
                    disabled={u.email.toLowerCase() === state.settings.primaryAdminEmail.toLowerCase()}
                    onChange={(e) =>
                      void updateUserAdminAction(u.uid, {
                        role: e.target.value as Exclude<UserRole, 'guest'>,
                      })
                    }
                    className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
                  >
                    <option value="customer">Customer</option>
                    <option value="seller">Seller</option>
                    <option value="support">Support Staff</option>
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  {u.email.toLowerCase() !== state.settings.primaryAdminEmail.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateUserAdminAction(u.uid, { isSuspended: !u.isSuspended })
                      }
                      className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 rounded-xl text-xs text-[#CBD5E1] hover:text-white"
                    >
                      {u.isSuspended ? 'Restore' : 'Suspend'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'sellers') {
    return (
      <div className="space-y-5">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          Seller Verification ({state.sellers.length})
        </h1>
        {state.sellers.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No seller profiles have been registered yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.sellers.map((seller) => {
              const sampleCount = state.portfolioItems.filter(
                (p) => p.sellerId === seller.sellerId,
              ).length;
              return (
                <div
                  key={seller.sellerId}
                  className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-base font-semibold text-white flex items-center gap-1.5">
                      <span className="truncate">{seller.displayName}</span>
                      {seller.isVerified && (
                        <ShieldCheck className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
                      )}
                    </p>
                    <p className="text-xs text-[#CBD5E1]">{seller.headline || 'Gaming creator'}</p>
                    <p className="text-xs text-[#94A0B8] tabular-nums">
                      {seller.completedOrders} completed orders · {sampleCount} portfolio samples ·{' '}
                      {seller.reviewCount > 0
                        ? `Rating ${seller.ratingAverage.toFixed(1)} (${seller.reviewCount})`
                        : 'No reviews yet'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleSellerVerification(seller.sellerId)}
                    className={`min-h-[44px] px-4 text-xs font-medium rounded-xl shrink-0 ${
                      seller.isVerified
                        ? 'bg-white/5 border border-white/12 text-[#CBD5E1]'
                        : 'accent-gradient-btn text-white'
                    }`}
                  >
                    {seller.isVerified ? 'Revoke Verification' : 'Approve Verification'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (section === 'categories') {
    const handleAddCategory = (e: React.FormEvent) => {
      e.preventDefault();
      if (catName.trim().length < 2) return;
      void upsertCategory({
        name: catName,
        description: catDesc || 'Gaming creator service category.',
        displayOrder: Number(catOrder) || state.categories.length + 1,
        subcategories: catSubs
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setCatName('');
      setCatDesc('');
      setCatSubs('');
      setCatOrder(String(state.categories.length + 2));
    };

    return (
      <div className="space-y-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          Gaming Service Categories ({state.categories.length})
        </h1>

        <form onSubmit={handleAddCategory} className="glass-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Add Gaming Category</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              aria-label="New category name"
              className="md:col-span-2 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            />
            <input
              type="number"
              min={1}
              value={catOrder}
              onChange={(e) => setCatOrder(e.target.value)}
              placeholder="Order"
              aria-label="Category display order"
              className="min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              aria-label="Category description"
              className="md:col-span-2 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            />
            <input
              type="text"
              value={catSubs}
              onChange={(e) => setCatSubs(e.target.value)}
              placeholder="Subcategories (comma separated)"
              aria-label="Category subcategories"
              className="min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] w-full sm:w-auto px-5 accent-gradient-btn text-white text-sm font-medium rounded-xl"
          >
            Add Category
          </button>
        </form>

        <div className="space-y-3">
          {[...state.categories]
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((cat) => (
              <div
                key={cat.id}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-white">
                    <span className="font-mono text-[#64748B] mr-2 tabular-nums">
                      #{cat.displayOrder}
                    </span>
                    {cat.name}
                  </p>
                  <p className="text-xs text-[#94A0B8]">{cat.description}</p>
                  <p className="text-xs text-[#64748B]">
                    Status: {cat.isArchived ? 'Archived' : cat.isEnabled ? 'Enabled' : 'Disabled'}
                    {cat.subcategories.length > 0 ? ` · ${cat.subcategories.join(', ')}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleCategoryState(cat.id, 'isEnabled')}
                    className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 text-xs text-white rounded-xl"
                  >
                    {cat.isEnabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleCategoryState(cat.id, 'isArchived')}
                    className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 text-xs text-[#94A0B8] hover:text-white rounded-xl"
                  >
                    {cat.isArchived ? 'Restore' : 'Archive'}
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    );
  }

  if (section === 'services') {
    return (
      <div className="space-y-5">
        <div className="border-b border-white/10 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Service Listings ({state.services.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
            {showPricing
              ? 'Manage published creator listings and featured placement.'
              : 'Monetization is OFF: seller pricing is stored privately and hidden from public pages.'}
          </p>
        </div>

        {state.services.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No seller services have been published yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.services.map((svc) => (
              <div
                key={svc.id}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{svc.title}</p>
                  <p className="text-xs text-[#94A0B8] tabular-nums">
                    {svc.sellerName} · {svc.categoryName} · {svc.deliveryDays}d delivery ·{' '}
                    {svc.revisionCount} revisions
                    {showPricing ? ` · ${formatCurrency(svc.basePrice, svc.currency)}` : ''} ·{' '}
                    <span className="capitalize text-white">{svc.status}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleServiceFeatured(svc.id, 'Featured')}
                    className={`min-h-[44px] px-3.5 text-xs font-medium rounded-xl border ${
                      svc.isFeatured
                        ? 'bg-[#7C3AED]/20 border-[#8B5CF6] text-[#C4B5FD]'
                        : 'bg-white/5 border-white/10 text-white'
                    }`}
                  >
                    {svc.isFeatured ? 'Unfeature' : 'Feature'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void moderateServiceStatus(
                        svc.id,
                        svc.status === 'published' ? 'paused' : 'published',
                      )
                    }
                    className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 text-xs text-[#CBD5E1] rounded-xl"
                  >
                    {svc.status === 'published' ? 'Pause' : 'Publish'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'orders') {
    return (
      <div className="space-y-5">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          All Marketplace Orders ({state.orders.length})
        </h1>
        {state.orders.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No orders have been submitted yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.orders.map((order) => (
              <div
                key={order.id}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-mono text-[#94A0B8] tabular-nums">
                    {order.orderCode} ·{' '}
                    <span className="capitalize text-[#22D3EE]">
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="text-sm font-medium text-white truncate">
                    {order.serviceTitleSnapshot}
                  </p>
                  <p className="text-xs text-[#94A0B8]">
                    {order.customerName} → {order.sellerName}
                  </p>
                  {showPricing && (
                    <p className="text-xs text-[#64748B] font-mono tabular-nums">
                      Amount: {formatCurrency(order.agreedPrice, order.currency)} · Commission:{' '}
                      {formatCurrency(order.commissionSnapshot.platformCommission, order.currency)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onInspectOrder(order.id)}
                  className="min-h-[44px] px-4 bg-white/5 border border-white/10 text-xs font-medium text-white rounded-xl shrink-0"
                >
                  Inspect Order
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'disputes') {
    return (
      <div className="space-y-5">
        <div className="border-b border-white/10 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Dispute Management ({state.disputes.length})
          </h1>
          <p className="text-xs text-[#94A0B8] mt-1">
            Review order scope, messages, and delivery proof to document resolution guidance.
          </p>
        </div>

        {state.disputes.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No disputes are currently open or recorded.
          </div>
        ) : (
          <div className="space-y-4">
            {state.disputes.map((d) => (
              <div key={d.id} className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A0B8]">
                  <span className="font-mono text-white">
                    {d.orderCode} · Opened by {d.openedByName}
                  </span>
                  <span className="capitalize text-amber-300">{d.status.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-sm text-[#CBD5E1]">{d.reason}</p>
                {d.evidenceNote && <p className="text-xs text-[#94A0B8]">Evidence: {d.evidenceNote}</p>}
                {d.resolutionNote && (
                  <p className="text-xs text-emerald-300">Resolution: {d.resolutionNote}</p>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <input
                    type="text"
                    value={resolutionDrafts[d.id] ?? d.resolutionNote}
                    onChange={(e) =>
                      setResolutionDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    placeholder="Enter admin review & resolution notes..."
                    aria-label={`Resolution notes for ${d.orderCode}`}
                    className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void resolveDispute(
                        d.id,
                        'resolved',
                        resolutionDrafts[d.id] || 'Reviewed evidence and documented resolution guidance.',
                      )
                    }
                    className="min-h-[44px] px-4 accent-gradient-btn text-white text-xs font-medium rounded-xl shrink-0"
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'reviews') {
    return (
      <div className="space-y-5">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          Genuine Review Moderation ({state.reviews.length})
        </h1>
        {state.reviews.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No genuine customer reviews have been submitted yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.reviews.map((rev) => (
              <div
                key={rev.id}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[#94A0B8] flex items-center gap-1.5 flex-wrap">
                    <span className="text-white font-medium">{rev.customerName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-mono text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" aria-hidden="true" />
                      {rev.rating}.0 / 5.0
                    </span>
                    <span>·</span>
                    <span>{rev.isHidden ? 'Hidden' : 'Visible'}</span>
                  </p>
                  <p className="text-sm text-[#CBD5E1]">{rev.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleReviewHidden(rev.id)}
                  className="min-h-[44px] px-4 bg-white/5 border border-white/10 text-xs text-white rounded-xl shrink-0"
                >
                  {rev.isHidden ? 'Restore' : 'Hide'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
        Support Queue ({state.tickets.length})
      </h1>
      {state.tickets.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
          No support tickets submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {state.tickets.map((t) => (
            <div key={t.id} className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap justify-between gap-2 text-xs text-[#94A0B8]">
                <span>
                  <strong className="text-white text-sm">{t.subject}</strong> · {t.userName} (
                  {t.userRole})
                </span>
                <span className="capitalize text-[#22D3EE]">{t.status.replace(/_/g, ' ')}</span>
              </div>
              <p className="text-sm text-[#CBD5E1]">{t.message}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={ticketReplies[t.id] ?? t.adminReply}
                  onChange={(e) =>
                    setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                  }
                  placeholder="Write admin reply..."
                  aria-label={`Reply to ticket ${t.subject}`}
                  className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    void replySupportTicket(
                      t.id,
                      'resolved',
                      ticketReplies[t.id] || 'Resolved by FRAGZIVO support.',
                    )
                  }
                  className="min-h-[44px] px-4 accent-gradient-btn text-white text-xs font-medium rounded-xl shrink-0"
                >
                  Send Reply & Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
