import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCommissionSnapshot,
  canTransitionOrderStatus,
  estimateBroadcastRecipients,
  filterAndSortServices,
  generateOrderCode,
  isMonetizationDisabled,
  isPublicPricingVisible,
  isValidEntityId,
  slugifyCategory,
  validateOrderSubmission,
  validatePortfolioFile,
  validatePortfolioMetadata,
  validateServiceDraft,
} from './marketplaceEngine';
import { computeRealPlatformAnalytics } from './analyticsEngine';
import { prepareFuturePaymentIntent, PAYMENT_SECURITY_POLICIES } from './paymentArchitecture';
import { createProductionDefaultState } from '../data/seedCatalog';

test('Production default state has zero fake users, sellers, services, orders, reviews, or portfolios', () => {
  const state = createProductionDefaultState();
  assert.equal(state.users.length, 0);
  assert.equal(state.sellers.length, 0);
  assert.equal(state.portfolioItems.length, 0);
  assert.equal(state.services.length, 0);
  assert.equal(state.orders.length, 0);
  assert.equal(state.reviews.length, 0);
  assert.equal(state.disputes.length, 0);
  assert.equal(state.announcements.length, 0);
  assert.equal(state.notifications.length, 0);
  assert.equal(state.tickets.length, 0);
  assert.equal(state.auditLogs.length, 0);

  // Free-launch monetization flags all disabled
  assert.equal(state.controls.paymentsEnabled, false);
  assert.equal(state.controls.commissionEnabled, false);
  assert.equal(state.controls.membershipsEnabled, false);
  assert.equal(state.controls.featuredListingsEnabled, false);
  assert.equal(state.controls.advertisementsEnabled, false);
  assert.equal(state.controls.platformFeesEnabled, false);
  assert.equal(state.commission.enabled, false);
  assert.equal(state.commission.defaultRatePercent, 0);
  assert.equal(isMonetizationDisabled(state.controls), true);
  assert.equal(isPublicPricingVisible(state.controls), false);
});

test('Commission Engine returns 0% and 0 fees when disabled in Phase 1 Free Launch', () => {
  const state = createProductionDefaultState();
  const snap = calculateCommissionSnapshot(
    { servicePrice: 1499, serviceId: 'svc_1', sellerId: 'seller_1', categoryId: 'cat_montage' },
    state.commission,
  );
  assert.equal(snap.commissionEnabled, false);
  assert.equal(snap.platformCommission, 0);
  assert.equal(snap.customerPlatformFee, 0);
  assert.equal(snap.sellerShareBeforeExternalFees, 1499);
  assert.equal(snap.appliedScope, 'disabled');
});

test('Commission Engine resolves precedence: service > seller > category > default', () => {
  const baseConfig = createProductionDefaultState().commission;
  const enabledConfig = {
    ...baseConfig,
    enabled: true,
    defaultMode: 'percentage' as const,
    defaultRatePercent: 10,
    customerPlatformFee: 25,
    overrides: [
      { id: 'o1', scope: 'category' as const, targetId: 'cat_logo', targetLabel: 'Logo', mode: 'percentage' as const, value: 8, effectiveDate: '2026-12-15', active: true },
      { id: 'o2', scope: 'seller' as const, targetId: 'seller_1', targetLabel: 'Seller 1', mode: 'percentage' as const, value: 5, effectiveDate: '2026-12-15', active: true },
      { id: 'o3', scope: 'service' as const, targetId: 'svc_1', targetLabel: 'Service 1', mode: 'fixed' as const, value: 50, effectiveDate: '2026-12-15', active: true },
    ],
  };

  const svcSnap = calculateCommissionSnapshot(
    { servicePrice: 1000, serviceId: 'svc_1', sellerId: 'seller_1', categoryId: 'cat_logo' },
    enabledConfig,
  );
  assert.equal(svcSnap.appliedScope, 'service');
  assert.equal(svcSnap.platformCommission, 50);
  assert.equal(svcSnap.sellerShareBeforeExternalFees, 950);

  const sellerSnap = calculateCommissionSnapshot(
    { servicePrice: 1000, serviceId: 'svc_other', sellerId: 'seller_1', categoryId: 'cat_logo' },
    enabledConfig,
  );
  assert.equal(sellerSnap.appliedScope, 'seller');
  assert.equal(sellerSnap.platformCommission, 50);

  const catSnap = calculateCommissionSnapshot(
    { servicePrice: 1000, serviceId: 'svc_other', sellerId: 'seller_other', categoryId: 'cat_logo' },
    enabledConfig,
  );
  assert.equal(catSnap.appliedScope, 'category');
  assert.equal(catSnap.platformCommission, 80);

  const defSnap = calculateCommissionSnapshot(
    { servicePrice: 1000, serviceId: 'svc_other', sellerId: 'seller_other', categoryId: 'cat_other' },
    enabledConfig,
  );
  assert.equal(defSnap.appliedScope, 'default');
  assert.equal(defSnap.platformCommission, 100);
});

test('Order workflow enforces roles, transitions, revision caps, and terminal lock', () => {
  assert.equal(canTransitionOrderStatus('pending', 'accepted', 'seller').allowed, true);
  assert.equal(canTransitionOrderStatus('pending', 'accepted', 'customer').allowed, false);
  assert.equal(canTransitionOrderStatus('work_submitted', 'completed', 'customer').allowed, true);
  assert.equal(canTransitionOrderStatus('work_submitted', 'completed', 'seller').allowed, false);
  assert.equal(canTransitionOrderStatus('work_submitted', 'revision_requested', 'customer', 1, 3).allowed, true);
  assert.equal(canTransitionOrderStatus('work_submitted', 'revision_requested', 'customer', 3, 3).allowed, false);
  assert.equal(canTransitionOrderStatus('completed', 'cancelled', 'customer').allowed, false);
});

test('Service draft validation validates pricingType, basePrice, deliveryDays, revisionCount, packageDescription, and add-ons', () => {
  const invalid = validateServiceDraft({
    title: 'Short',
    description: 'Too short',
    categoryId: '',
    pricingType: 'fixed',
    basePrice: -50,
    deliveryDays: 0,
    revisionCount: 99,
    packageDescription: 'tiny',
    optionalAdditionalServices: [{ id: 'a1', title: '', description: '', extraDays: 40, extraPrice: -10 }],
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 6);

  const valid = validateServiceDraft({
    title: 'Custom Free Fire Ranked Montage Thumbnail',
    description: 'High-CTR 1280x720 thumbnail composited for Free Fire highlights and esports matches.',
    categoryId: 'cat_thumbnail',
    pricingType: 'starting_from',
    basePrice: 350,
    deliveryDays: 2,
    revisionCount: 3,
    packageDescription: 'Includes 1 custom 1280x720 PNG thumbnail, custom lighting, and 3 revisions.',
    optionalAdditionalServices: [
      { id: 'a1', title: 'PSD Source File', description: 'Editable Photoshop layers', extraDays: 0, extraPrice: 150 },
    ],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.errors.length, 0);
});

test('Portfolio upload validator enforces MIME types and 5MB cap', () => {
  assert.equal(validatePortfolioFile({ name: 'sample.webp', type: 'image/webp', size: 1024 * 500 }).valid, true);
  assert.equal(validatePortfolioFile({ name: 'bad.gif', type: 'image/gif', size: 1024 }).valid, false);
  assert.equal(validatePortfolioFile({ name: 'huge.png', type: 'image/png', size: 6 * 1024 * 1024 }).valid, false);
  assert.equal(validatePortfolioMetadata({ title: 'BGMI Finals Banner', description: 'Designed for tournament livestream header.' }).valid, true);
  assert.equal(validatePortfolioMetadata({ title: 'No', description: 'Bad' }).valid, false);
});

test('Real platform analytics returns exact zeros on empty DB and deduplicates records without double counting', () => {
  const empty = computeRealPlatformAnalytics({
    users: [],
    services: [],
    orders: [],
    reviews: [],
  });
  assert.equal(empty.totalUsers, 0);
  assert.equal(empty.totalCustomers, 0);
  assert.equal(empty.totalSellers, 0);
  assert.equal(empty.totalPublishedServices, 0);
  assert.equal(empty.totalOrders, 0);
  assert.equal(empty.totalGenuineReviews, 0);

  const now = '2026-12-15T10:00:00.000Z';
  const populated = computeRealPlatformAnalytics({
    users: [
      { id: 'u1', uid: 'u1', email: 'c@x.com', displayName: 'Cust', role: 'customer', isVerified: true, isSuspended: false, bio: '', savedServiceIds: [], createdAt: now, updatedAt: now },
      { id: 'u1', uid: 'u1', email: 'c@x.com', displayName: 'Cust', role: 'customer', isVerified: true, isSuspended: false, bio: '', savedServiceIds: [], createdAt: now, updatedAt: now },
      { id: 'u2', uid: 'u2', email: 's@x.com', displayName: 'Seller', role: 'seller', isVerified: true, isSuspended: false, bio: '', savedServiceIds: [], createdAt: now, updatedAt: now },
    ],
    services: [
      {
        id: 's1', sellerId: 'u2', sellerName: 'Seller', sellerVerified: false, categoryId: 'cat_logo', categoryName: 'Logo',
        title: 'Gaming Logo Design', description: 'Custom esports emblem logo.', pricingType: 'fixed', basePrice: 0, price: 0,
        currency: 'INR', deliveryDays: 2, revisionCount: 2, revisionLimit: 2, packageDescription: 'Vector logo files.',
        optionalAdditionalServices: [], status: 'published', isFeatured: false, featuredOrder: 1, featuredBadge: '',
        thumbnailUrl: '', deliverables: [], ratingAverage: 0, reviewCount: 0, orderCount: 1, createdAt: now, updatedAt: now,
      },
    ],
    orders: [
      {
        id: 'o1', orderCode: 'FZV-2612-0001', customerId: 'u1', customerName: 'Cust', sellerId: 'u2', sellerName: 'Seller',
        serviceId: 's1', serviceTitleSnapshot: 'Gaming Logo Design', agreedPrice: 0, currency: 'INR', requirements: 'Need a clan logo.',
        deadlineIso: now, revisionLimit: 2, revisionsUsed: 0, status: 'pending', paymentArrangementStatus: 'platform_disabled',
        deliveryNote: '', deliveryUrl: '', cancellationReason: '', commissionSnapshot: calculateCommissionSnapshot({ servicePrice: 0 }, createProductionDefaultState().commission),
        policySnapshot: '', createdAt: now, updatedAt: now, messages: [], events: [],
      },
      {
        id: 'o2', orderCode: 'FZV-2612-0002', customerId: 'u1', customerName: 'Cust', sellerId: 'u2', sellerName: 'Seller',
        serviceId: 's1', serviceTitleSnapshot: 'Gaming Logo Design', agreedPrice: 0, currency: 'INR', requirements: 'Second logo request.',
        deadlineIso: now, revisionLimit: 2, revisionsUsed: 0, status: 'completed', paymentArrangementStatus: 'platform_disabled',
        deliveryNote: '', deliveryUrl: '', cancellationReason: '', commissionSnapshot: calculateCommissionSnapshot({ servicePrice: 0 }, createProductionDefaultState().commission),
        policySnapshot: '', createdAt: now, updatedAt: now, messages: [], events: [],
      },
    ],
    reviews: [
      { id: 'r1', orderId: 'o2', serviceId: 's1', sellerId: 'u2', customerId: 'u1', customerName: 'Cust', rating: 5, comment: 'Great logo!', isHidden: false, createdAt: now },
      { id: 'r2', orderId: 'o2', serviceId: 's1', sellerId: 'u2', customerId: 'u1', customerName: 'Cust', rating: 1, comment: 'Hidden spam', isHidden: true, createdAt: now },
    ],
  });

  assert.equal(populated.totalUsers, 2);
  assert.equal(populated.totalCustomers, 1);
  assert.equal(populated.totalSellers, 1);
  assert.equal(populated.totalPublishedServices, 1);
  assert.equal(populated.totalOrders, 2);
  assert.equal(populated.pendingOrders, 1);
  assert.equal(populated.completedOrders, 1);
  assert.equal(populated.totalGenuineReviews, 1);
});

test('Future payment architecture strictly refuses transaction creation while paymentsEnabled is false', () => {
  const defaults = createProductionDefaultState();
  const blocked = prepareFuturePaymentIntent(
    {
      orderId: 'ord_1',
      customerId: 'cust_1',
      sellerId: 'seller_1',
      amount: 500,
      currency: 'INR',
      method: 'upi_intent',
    },
    defaults.controls,
    defaults.commission,
  );
  assert.equal(blocked.ok, false);
  assert.ok(PAYMENT_SECURITY_POLICIES.some((p) => p.includes('screenshots are never accepted')));
  assert.ok(PAYMENT_SECURITY_POLICIES.some((p) => p.includes('signed webhooks')));
  assert.ok(PAYMENT_SECURITY_POLICIES.some((p) => p.includes('never in frontend code')));
});

test('Order submission, broadcast estimator, and utility helpers behave deterministically', () => {
  assert.equal(validateOrderSubmission({ requirements: 'short', agreedTerms: false }).valid, false);
  assert.equal(
    validateOrderSubmission({
      requirements: 'Need a clean 1280x720 Free Fire thumbnail for my rank push video.',
      agreedTerms: true,
      paymentsEnabled: false,
    }).valid,
    true,
  );
  assert.equal(isValidEntityId('svc_thumb_pro'), true);
  assert.equal(isValidEntityId('../etc/passwd'), false);
  assert.equal(slugifyCategory('Gaming Thumbnail Design!'), 'gaming-thumbnail-design');
  assert.equal(generateOrderCode(42, new Date('2026-12-15T00:00:00Z')), 'FZV-2612-0042');
  assert.equal(estimateBroadcastRecipients([], 'all'), 0);
  assert.deepEqual(filterAndSortServices([], { query: 'free fire' }), []);
});
