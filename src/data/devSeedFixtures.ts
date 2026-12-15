/**
 * STRICTLY DEVELOPMENT-ONLY FIXTURES
 *
 * This module MUST NEVER be imported by production UI components, context providers,
 * or runtime app bundles. It exists solely for isolated unit tests and local
 * developer verification scripts.
 */
import type { MarketplaceOrder, SellerProfile, ServiceListing, ServiceReview, UserAccount } from '../types/marketplace';
import { ASSET_IMAGES } from './seedCatalog';

export function createDevTestFixtures(): {
  users: UserAccount[];
  sellers: SellerProfile[];
  services: ServiceListing[];
  orders: MarketplaceOrder[];
  reviews: ServiceReview[];
} {
  const now = '2026-12-15T10:00:00.000Z';

  const users: UserAccount[] = [
    {
      id: 'dev_cust_1',
      uid: 'dev_cust_1',
      email: 'dev-customer@test.local',
      displayName: 'Test Customer',
      role: 'customer',
      isVerified: true,
      isSuspended: false,
      bio: 'Local test fixture',
      savedServiceIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'dev_seller_1',
      uid: 'dev_seller_1',
      email: 'dev-seller@test.local',
      displayName: 'Test Creator',
      role: 'seller',
      isVerified: false,
      isSuspended: false,
      bio: 'Local test fixture',
      savedServiceIds: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const sellers: SellerProfile[] = [
    {
      id: 'dev_seller_1',
      sellerId: 'dev_seller_1',
      displayName: 'Test Creator',
      handle: 'testcreator',
      headline: 'Gaming Thumbnail Artist',
      bio: 'Local test fixture',
      skills: ['Photoshop'],
      experienceYears: 2,
      avatarUrl: ASSET_IMAGES.thumbnailArt,
      coverUrl: ASSET_IMAGES.heroStudio,
      isVerified: false,
      ratingAverage: 0,
      reviewCount: 0,
      completedOrders: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const services: ServiceListing[] = [
    {
      id: 'dev_svc_1',
      sellerId: 'dev_seller_1',
      sellerName: 'Test Creator',
      sellerVerified: false,
      categoryId: 'cat_thumbnail',
      categoryName: 'Gaming Thumbnail Design',
      title: 'Free Fire Ranked Highlight Thumbnail Design',
      description: 'Custom 1280x720 thumbnail crafted for Free Fire gameplay highlights.',
      pricingType: 'fixed',
      basePrice: 250,
      price: 250,
      currency: 'INR',
      deliveryDays: 2,
      revisionCount: 2,
      revisionLimit: 2,
      packageDescription: 'Includes 1 custom 1280x720 PNG thumbnail plus 2 revisions.',
      optionalAdditionalServices: [],
      status: 'published',
      isFeatured: false,
      featuredOrder: 99,
      featuredBadge: '',
      thumbnailUrl: ASSET_IMAGES.thumbnailArt,
      deliverables: ['1280x720 PNG'],
      ratingAverage: 0,
      reviewCount: 0,
      orderCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { users, sellers, services, orders: [], reviews: [] };
}
