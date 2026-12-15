import type {
  MarketplaceOrder,
  PlatformAnalytics,
  ServiceListing,
  ServiceReview,
  UserAccount,
} from '../types/marketplace';

/**
 * Pure, deduplicated analytics aggregator backed solely by actual Firestore records.
 * Never fabricates statistics; returns exact zeros on an empty database.
 */
export function computeRealPlatformAnalytics(input: {
  users: UserAccount[];
  services: ServiceListing[];
  orders: MarketplaceOrder[];
  reviews: ServiceReview[];
}): PlatformAnalytics {
  // Deduplicate by primary ID so merged listeners or repeated snapshots never double-count
  const uniqueUsers = Array.from(new Map(input.users.map((u) => [u.uid || u.id, u])).values());
  const uniqueServices = Array.from(new Map(input.services.map((s) => [s.id, s])).values());
  const uniqueOrders = Array.from(new Map(input.orders.map((o) => [o.id, o])).values());
  const uniqueReviews = Array.from(new Map(input.reviews.map((r) => [r.id, r])).values());

  const totalUsers = uniqueUsers.length;
  const totalCustomers = uniqueUsers.filter((u) => u.role === 'customer').length;
  const totalSellers = uniqueUsers.filter((u) => u.role === 'seller').length;
  const totalPublishedServices = uniqueServices.filter((s) => s.status === 'published').length;

  const totalOrders = uniqueOrders.length;
  const pendingOrders = uniqueOrders.filter((o) => o.status === 'pending').length;
  const acceptedOrders = uniqueOrders.filter((o) => o.status === 'accepted').length;
  const inProgressOrders = uniqueOrders.filter(
    (o) => o.status === 'in_progress' || o.status === 'work_submitted' || o.status === 'revision_requested',
  ).length;
  const completedOrders = uniqueOrders.filter((o) => o.status === 'completed').length;
  const cancelledOrders = uniqueOrders.filter(
    (o) => o.status === 'cancelled' || o.status === 'rejected',
  ).length;

  const totalGenuineReviews = uniqueReviews.filter((r) => !r.isHidden).length;

  const sortDescByCreated = <T extends { createdAt: string }>(arr: T[]): T[] =>
    [...arr].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    totalUsers,
    totalCustomers,
    totalSellers,
    totalPublishedServices,
    totalOrders,
    pendingOrders,
    acceptedOrders,
    inProgressOrders,
    completedOrders,
    cancelledOrders,
    totalGenuineReviews,
    recentRegistrations: sortDescByCreated(uniqueUsers).slice(0, 8),
    recentOrders: sortDescByCreated(uniqueOrders).slice(0, 8),
  };
}
