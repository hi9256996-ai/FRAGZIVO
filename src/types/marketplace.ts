export type UserRole =
  | 'guest'
  | 'customer'
  | 'seller'
  | 'super_admin'
  | 'admin'
  | 'moderator'
  | 'support';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'in_progress'
  | 'work_submitted'
  | 'revision_requested'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type PaymentArrangementStatus =
  | 'platform_disabled'
  | 'external_unarranged'
  | 'external_agreed'
  | 'external_marked_paid';

export type PricingType = 'fixed' | 'starting_from';

export type AnnouncementType =
  | 'general'
  | 'important'
  | 'maintenance'
  | 'new_feature'
  | 'policy'
  | 'seller'
  | 'customer'
  | 'payment'
  | 'commission'
  | 'security';

export type TargetAudience =
  | 'all'
  | 'customers'
  | 'sellers'
  | 'verified_sellers'
  | 'selected';

export interface UserAccount {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'guest'>;
  isVerified: boolean;
  isSuspended: boolean;
  bio: string;
  savedServiceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioSample {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  description: string;
  serviceId: string;
  serviceTitle: string;
  category: string;
  imageUrl: string;
  storagePath: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerProfile {
  id: string;
  sellerId: string;
  displayName: string;
  handle: string;
  headline: string;
  bio: string;
  skills: string[];
  experienceYears: number;
  avatarUrl: string;
  coverUrl: string;
  isVerified: boolean;
  ratingAverage: number;
  reviewCount: number;
  completedOrders: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  coverUrl: string;
  displayOrder: number;
  isEnabled: boolean;
  isArchived: boolean;
  subcategories: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OptionalAdditionalService {
  id: string;
  title: string;
  description: string;
  extraDays: number;
  extraPrice: number;
}

export interface ServiceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  categoryId: string;
  categoryName: string;
  title: string;
  description: string;
  // Future-ready pricing fields (hidden on public pages while payments & public pricing are disabled)
  pricingType: PricingType;
  basePrice: number;
  price: number;
  currency: 'INR' | 'USD';
  deliveryDays: number;
  revisionCount: number;
  revisionLimit: number;
  packageDescription: string;
  optionalAdditionalServices: OptionalAdditionalService[];
  status: 'published' | 'paused' | 'archived';
  isFeatured: boolean;
  featuredOrder: number;
  featuredBadge: string;
  thumbnailUrl: string;
  deliverables: string[];
  ratingAverage: number;
  reviewCount: number;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionRuleOverride {
  id: string;
  scope: 'category' | 'seller' | 'service';
  targetId: string;
  targetLabel: string;
  mode: 'percentage' | 'fixed';
  value: number;
  effectiveDate: string;
  active: boolean;
}

export interface CommissionConfig {
  enabled: boolean;
  defaultMode: 'percentage' | 'fixed';
  defaultRatePercent: number;
  defaultFixedFee: number;
  customerPlatformFee: number;
  sellerListingFee: number;
  membershipFee: number;
  scheduledEffectiveDate: string;
  ruleVersion: string;
  overrides: CommissionRuleOverride[];
  history: {
    id: string;
    version: string;
    summary: string;
    changedBy: string;
    changedAt: string;
  }[];
}

export interface CommissionSnapshot {
  commissionEnabled: boolean;
  ruleVersion: string;
  appliedScope: 'disabled' | 'default' | 'category' | 'seller' | 'service';
  mode: 'percentage' | 'fixed';
  rateOrAmount: number;
  servicePrice: number;
  platformCommission: number;
  customerPlatformFee: number;
  sellerShareBeforeExternalFees: number;
  capturedAt: string;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'seller' | 'super_admin';
  text: string;
  attachmentLabel?: string;
  attachmentUrl?: string;
  createdAt: string;
}

export interface OrderEvent {
  id: string;
  orderId: string;
  actorId: string;
  actorName: string;
  eventType: string;
  note: string;
  createdAt: string;
}

export interface MarketplaceOrder {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerName: string;
  serviceId: string;
  serviceTitleSnapshot: string;
  agreedPrice: number;
  currency: 'INR' | 'USD';
  requirements: string;
  deadlineIso: string;
  revisionLimit: number;
  revisionsUsed: number;
  status: OrderStatus;
  paymentArrangementStatus: PaymentArrangementStatus;
  deliveryNote: string;
  deliveryUrl: string;
  cancellationReason: string;
  commissionSnapshot: CommissionSnapshot;
  policySnapshot: string;
  createdAt: string;
  updatedAt: string;
  messages: OrderMessage[];
  events: OrderEvent[];
}

export interface ServiceReview {
  id: string;
  orderId: string;
  serviceId: string;
  sellerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  isHidden: boolean;
  createdAt: string;
}

export interface OrderDispute {
  id: string;
  orderId: string;
  orderCode: string;
  openedById: string;
  openedByName: string;
  customerId: string;
  sellerId: string;
  reason: string;
  evidenceNote: string;
  status: 'open' | 'under_review' | 'resolved' | 'closed';
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  audience: TargetAudience;
  status: 'draft' | 'published' | 'archived';
  isPinned: boolean;
  showOnHomepage: boolean;
  showInDashboard: boolean;
  scheduledFor: string;
  expiresAt: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  audience: TargetAudience;
  title: string;
  message: string;
  type: string;
  priority: 'normal' | 'high' | 'urgent';
  isRead: boolean;
  actionUrl: string;
  sentBy: string;
  recipientCount: number;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userRole: 'customer' | 'seller' | 'super_admin';
  subject: string;
  category: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  audience: 'customers' | 'sellers';
  description: string;
  features: string[];
  durationDays: number;
  monthlyListingLimit: number;
  price: number;
  isArchived: boolean;
}

export interface AdvertisementSlot {
  id: string;
  placement: 'homepage' | 'category' | 'service_page';
  title: string;
  description: string;
  bannerUrl: string;
  destinationUrl: string;
  startDate: string;
  endDate: string;
  isEnabled: boolean;
  impressions: number;
  clicks: number;
}

export interface WebsiteSettings {
  siteName: string;
  tagline: string;
  description: string;
  contactEmail: string;
  primaryAdminEmail: string;
  defaultLanguage: string;
  themeMode: 'obsidian' | 'graphite';
  publicWebsiteVisible: boolean;
  footerNote: string;
  heroTitle: string;
  heroSubtitle: string;
  socialLinks: {
    youtube: string;
    discord: string;
    x: string;
    instagram: string;
  };
}

export interface PlatformControls {
  newUserRegistration: boolean;
  sellerRegistration: boolean;
  servicePublishing: boolean;
  orderPlacement: boolean;
  customerMessaging: boolean;
  sellerMessaging: boolean;
  reviewsEnabled: boolean;
  sellerVerificationOpen: boolean;
  publicPortfolioVisibility: boolean;
  announcementDisplay: boolean;
  pushNotificationsEnabled: boolean;
  maintenanceMode: boolean;
  // Canonical Phase 1 Free Launch monetization flags — ALL false by default
  paymentsEnabled: boolean;
  commissionEnabled: boolean;
  membershipsEnabled: boolean;
  featuredListingsEnabled: boolean;
  advertisementsEnabled: boolean;
  platformFeesEnabled: boolean;
}

export interface AdminAuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface PlatformAnalytics {
  totalUsers: number;
  totalCustomers: number;
  totalSellers: number;
  totalPublishedServices: number;
  totalOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalGenuineReviews: number;
  recentRegistrations: UserAccount[];
  recentOrders: MarketplaceOrder[];
}

export interface PlatformState {
  settings: WebsiteSettings;
  controls: PlatformControls;
  commission: CommissionConfig;
  categories: ServiceCategory[];
  sellers: SellerProfile[];
  portfolioItems: PortfolioSample[];
  services: ServiceListing[];
  orders: MarketplaceOrder[];
  reviews: ServiceReview[];
  disputes: OrderDispute[];
  announcements: PlatformAnnouncement[];
  notifications: AppNotification[];
  tickets: SupportTicket[];
  memberships: MembershipPlan[];
  ads: AdvertisementSlot[];
  users: UserAccount[];
  auditLogs: AdminAuditLog[];
}

export type AuditLogEntry = AdminAuditLog;
export type DisputeCase = OrderDispute;
export type ReviewRecord = ServiceReview;

