import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  storage,
  signInWithGooglePopup,
  signOutFirebase,
} from '../firebase';
import {
  ASSET_IMAGES,
  createProductionDefaultState,
  DEFAULT_GAMING_CATEGORIES,
  PRIMARY_ADMIN_EMAIL,
  RUNTIME_ADMIN_EMAIL,
} from '../data/seedCatalog';
import type {
  AdvertisementSlot,
  AnnouncementType,
  AppNotification,
  AuditLogEntry,
  CommissionConfig,
  CommissionRuleOverride,
  DisputeCase,
  MarketplaceOrder,
  MembershipPlan,
  OptionalAdditionalService,
  OrderEvent,
  OrderMessage,
  OrderStatus,
  PaymentArrangementStatus,
  PlatformAnalytics,
  PlatformAnnouncement,
  PlatformControls,
  PlatformState,
  PortfolioSample,
  PricingType,
  ReviewRecord,
  SellerProfile,
  ServiceCategory,
  ServiceListing,
  SupportTicket,
  TargetAudience,
  UserAccount,
  UserRole,
  WebsiteSettings,
} from '../types/marketplace';
import {
  calculateCommissionSnapshot,
  canTransitionOrderStatus,
  estimateBroadcastRecipients,
  generateOrderCode,
  slugifyCategory,
  validatePortfolioFile,
  validatePortfolioMetadata,
  validateServiceDraft,
} from '../utils/marketplaceEngine';
import { computeRealPlatformAnalytics } from '../utils/analyticsEngine';

export interface ActiveSession {
  mode: 'guest' | 'firebase';
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isVerified: boolean;
  adminVerifiedByServer: boolean;
}

export interface ServiceDraftInput {
  id?: string;
  title: string;
  description: string;
  categoryId: string;
  pricingType: PricingType;
  basePrice: number;
  price?: number;
  currency: 'INR' | 'USD';
  deliveryDays: number;
  revisionCount: number;
  revisionLimit?: number;
  packageDescription: string;
  optionalAdditionalServices: OptionalAdditionalService[];
  deliverables: string[];
  thumbnailUrl: string;
  status: 'published' | 'paused' | 'archived';
}

interface MarketplaceContextValue {
  state: PlatformState;
  analytics: PlatformAnalytics;
  session: ActiveSession;
  authReady: boolean;
  dataLoading: boolean;
  dataError: string | null;
  permissionDenied: boolean;
  cloudSynced: boolean;
  toast: { message: string; tone: 'info' | 'success' | 'error' } | null;
  clearToast: () => void;
  showToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
  refreshData: () => Promise<void>;
  signInWithGoogle: (intendedRole?: 'customer' | 'seller') => Promise<void>;
  logout: () => Promise<void>;
  seedCatalogToFirestore: () => Promise<void>;
  toggleSavedService: (serviceId: string) => Promise<void>;
  placeOrder: (params: {
    serviceId: string;
    requirements: string;
  }) => Promise<{ ok: boolean; order?: MarketplaceOrder; error?: string }>;
  updateOrderStatus: (params: {
    orderId: string;
    nextStatus: OrderStatus;
    deliveryNote?: string;
    deliveryUrl?: string;
    note?: string;
    cancellationReason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updatePaymentArrangement: (orderId: string, status: PaymentArrangementStatus) => Promise<void>;
  sendOrderMessage: (orderId: string, text: string, attachmentLabel?: string) => Promise<void>;
  submitReview: (params: { orderId: string; rating: number; comment: string }) => Promise<{ ok: boolean; error?: string }>;
  openDispute: (params: { orderId: string; reason: string; evidenceNote: string }) => Promise<void>;
  resolveDispute: (disputeId: string, status: 'under_review' | 'resolved' | 'closed', resolutionNote: string) => Promise<void>;
  createOrUpdateService: (draft: ServiceDraftInput) => Promise<{ ok: boolean; service?: ServiceListing; error?: string }>;
  uploadPortfolioSamples: (params: {
    files: File[];
    title: string;
    description: string;
    serviceId?: string;
    category?: string;
  }) => Promise<{ ok: boolean; uploaded: PortfolioSample[]; error?: string }>;
  updatePortfolioSample: (
    sampleId: string,
    updates: { title: string; description: string; serviceId?: string; category?: string },
  ) => Promise<{ ok: boolean; error?: string }>;
  deletePortfolioSample: (sampleId: string) => Promise<{ ok: boolean; error?: string }>;
  updateSellerProfile: (updates: Partial<SellerProfile>) => Promise<void>;
  createSupportTicket: (params: { subject: string; category: string; message: string }) => Promise<void>;
  replySupportTicket: (ticketId: string, status: 'open' | 'in_progress' | 'resolved', reply: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  // Super Admin actions (enforced by Firestore security rules)
  updateWebsiteSettings: (updates: Partial<WebsiteSettings>) => Promise<void>;
  togglePlatformControl: (key: keyof PlatformControls, value: boolean) => Promise<void>;
  updateCommissionConfig: (updates: Partial<CommissionConfig>, summary: string) => Promise<void>;
  addCommissionOverride: (override: Omit<CommissionRuleOverride, 'id'>) => Promise<void>;
  removeCommissionOverride: (overrideId: string) => Promise<void>;
  upsertCategory: (cat: Partial<ServiceCategory> & { name: string; description: string }) => Promise<void>;
  toggleCategoryState: (categoryId: string, field: 'isEnabled' | 'isArchived') => Promise<void>;
  toggleSellerVerification: (sellerId: string) => Promise<void>;
  updateUserAdminAction: (userId: string, updates: { isSuspended?: boolean; role?: Exclude<UserRole, 'guest'> }) => Promise<void>;
  toggleServiceFeatured: (serviceId: string, badge?: string) => Promise<void>;
  moderateServiceStatus: (serviceId: string, status: 'published' | 'paused' | 'archived') => Promise<void>;
  toggleReviewHidden: (reviewId: string) => Promise<void>;
  publishAnnouncement: (draft: {
    id?: string;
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
  }) => Promise<void>;
  sendBroadcastNotification: (draft: {
    title: string;
    message: string;
    type: string;
    priority: 'normal' | 'high' | 'urgent';
    audience: TargetAudience;
    actionUrl: string;
  }) => Promise<void>;
  upsertMembershipPlan: (plan: Omit<MembershipPlan, 'id'> & { id?: string }) => Promise<void>;
  upsertAdSlot: (ad: Omit<AdvertisementSlot, 'id'> & { id?: string }) => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

const GUEST_SESSION: ActiveSession = {
  mode: 'guest',
  uid: '',
  email: '',
  displayName: 'Guest',
  role: 'guest',
  isVerified: false,
  adminVerifiedByServer: false,
};

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function normalizeServiceDoc(id: string, raw: Record<string, unknown>): ServiceListing {
  const basePrice = Number(raw.basePrice ?? raw.price ?? 0);
  const revisionCount = Number(raw.revisionCount ?? raw.revisionLimit ?? 1);
  return {
    id,
    sellerId: String(raw.sellerId ?? ''),
    sellerName: String(raw.sellerName ?? 'Creator'),
    sellerVerified: Boolean(raw.sellerVerified),
    categoryId: String(raw.categoryId ?? 'cat_custom'),
    categoryName: String(raw.categoryName ?? 'Custom Gaming Creator Services'),
    title: String(raw.title ?? ''),
    description: String(raw.description ?? ''),
    pricingType: raw.pricingType === 'starting_from' ? 'starting_from' : 'fixed',
    basePrice,
    price: basePrice,
    currency: raw.currency === 'USD' ? 'USD' : 'INR',
    deliveryDays: Number(raw.deliveryDays ?? 2),
    revisionCount,
    revisionLimit: revisionCount,
    packageDescription: String(raw.packageDescription ?? raw.description ?? ''),
    optionalAdditionalServices: Array.isArray(raw.optionalAdditionalServices)
      ? (raw.optionalAdditionalServices as OptionalAdditionalService[])
      : [],
    status: raw.status === 'paused' || raw.status === 'archived' ? raw.status : 'published',
    isFeatured: Boolean(raw.isFeatured),
    featuredOrder: Number(raw.featuredOrder ?? 99),
    featuredBadge: String(raw.featuredBadge ?? ''),
    thumbnailUrl: String(raw.thumbnailUrl ?? ASSET_IMAGES.thumbnailArt),
    deliverables: Array.isArray(raw.deliverables) ? (raw.deliverables as string[]) : [],
    ratingAverage: Number(raw.ratingAverage ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    orderCount: Number(raw.orderCount ?? 0),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function normalizeOrderDoc(
  id: string,
  raw: Record<string, unknown>,
  messages: OrderMessage[] = [],
  events: OrderEvent[] = [],
): MarketplaceOrder {
  const defaultCommission = calculateCommissionSnapshot(
    { servicePrice: Number(raw.agreedPrice ?? 0) },
    createProductionDefaultState().commission,
  );
  return {
    id,
    orderCode: String(raw.orderCode ?? id),
    customerId: String(raw.customerId ?? ''),
    customerName: String(raw.customerName ?? 'Customer'),
    sellerId: String(raw.sellerId ?? ''),
    sellerName: String(raw.sellerName ?? 'Creator'),
    serviceId: String(raw.serviceId ?? ''),
    serviceTitleSnapshot: String(raw.serviceTitleSnapshot ?? 'Service'),
    agreedPrice: Number(raw.agreedPrice ?? 0),
    currency: raw.currency === 'USD' ? 'USD' : 'INR',
    requirements: String(raw.requirements ?? ''),
    deadlineIso: toIso(raw.deadlineIso),
    revisionLimit: Number(raw.revisionLimit ?? 0),
    revisionsUsed: Number(raw.revisionsUsed ?? 0),
    status: (raw.status as OrderStatus) ?? 'pending',
    paymentArrangementStatus:
      (raw.paymentArrangementStatus as PaymentArrangementStatus) ?? 'platform_disabled',
    deliveryNote: String(raw.deliveryNote ?? ''),
    deliveryUrl: String(raw.deliveryUrl ?? ''),
    cancellationReason: String(raw.cancellationReason ?? ''),
    commissionSnapshot:
      raw.commissionSnapshot && typeof raw.commissionSnapshot === 'object'
        ? (raw.commissionSnapshot as MarketplaceOrder['commissionSnapshot'])
        : defaultCommission,
    policySnapshot: String(raw.policySnapshot ?? ''),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
    messages,
    events,
  };
}

function mergeControls(base: PlatformControls, patch: Partial<PlatformControls>): PlatformControls {
  return { ...base, ...patch };
}

function isDesignatedBootstrapEmail(email: string | null | undefined, emailVerified: boolean): boolean {
  if (!email || !emailVerified) return false;
  const norm = email.trim().toLowerCase();
  return norm === PRIMARY_ADMIN_EMAIL || norm === RUNTIME_ADMIN_EMAIL;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message) : '';
  return code.includes('permission-denied') || msg.toLowerCase().includes('missing or insufficient permissions');
}

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PlatformState>(() => createProductionDefaultState());
  const [session, setSession] = useState<ActiveSession>(GUEST_SESSION);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Write immutable audit log entry to Firestore (Super Admin only)
  const writeAuditLog = useCallback(
    async (
      actor: ActiveSession,
      action: string,
      targetType: string,
      targetId: string,
      summary: string,
    ): Promise<AuditLogEntry | null> => {
      if (actor.mode !== 'firebase' || !actor.adminVerifiedByServer) return null;
      const nowIso = new Date().toISOString();
      const id = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: AuditLogEntry = {
        id,
        actorId: actor.uid,
        actorEmail: actor.email,
        action,
        targetType,
        targetId,
        summary: summary.slice(0, 600),
        createdAt: nowIso,
      };
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          actorId: entry.actorId,
          actorEmail: entry.actorEmail,
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId,
          summary: entry.summary,
          createdAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs].slice(0, 200) }));
        return entry;
      } catch (err) {
        console.error('Audit log write failed:', err);
        return null;
      }
    },
    [],
  );

  // Load real live data directly from Cloud Firestore (zero fake records)
  const loadLiveFirestoreData = useCallback(async (activeSession: ActiveSession) => {
    setDataLoading(true);
    setDataError(null);
    setPermissionDenied(false);

    try {
      const defaults = createProductionDefaultState();

      // 1. Public catalog & storefront config (readable by guests & authenticated users)
      const [
        catSnap,
        pubSvcSnap,
        sellersSnap,
        portfolioSnap,
        annSnap,
        revSnap,
        cfgSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'categories'), limit(60))),
        getDocs(query(collection(db, 'services'), where('status', '==', 'published'), limit(150))),
        getDocs(query(collection(db, 'sellerProfiles'), limit(150))),
        getDocs(query(collection(db, 'portfolioItems'), limit(200))),
        getDocs(query(collection(db, 'announcements'), where('status', '==', 'published'), limit(50))),
        getDocs(query(collection(db, 'reviews'), where('isHidden', '==', false), limit(200))),
        getDocs(query(collection(db, 'platformConfig'), limit(20))),
      ]);

      const categories: ServiceCategory[] = catSnap.empty
        ? DEFAULT_GAMING_CATEGORIES
        : catSnap.docs
            .map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                name: String(raw.name ?? ''),
                slug: String(raw.slug ?? ''),
                description: String(raw.description ?? ''),
                icon: String(raw.icon ?? 'layers'),
                coverUrl: String(raw.coverUrl ?? ASSET_IMAGES.channelBanner),
                displayOrder: Number(raw.displayOrder ?? 1),
                isEnabled: Boolean(raw.isEnabled),
                isArchived: Boolean(raw.isArchived),
                subcategories: Array.isArray(raw.subcategories) ? (raw.subcategories as string[]) : [],
                createdAt: toIso(raw.createdAt),
                updatedAt: toIso(raw.updatedAt),
              };
            })
            .sort((a, b) => a.displayOrder - b.displayOrder);

      let controls = defaults.controls;
      let commission = defaults.commission;
      let settings = defaults.settings;
      let memberships: MembershipPlan[] = [];
      let ads: AdvertisementSlot[] = [];

      cfgSnap.docs.forEach((d) => {
        const payload = d.data().payload as Record<string, unknown> | undefined;
        if (!payload) return;
        if (d.id === 'controls') {
          controls = mergeControls(defaults.controls, payload as Partial<PlatformControls>);
        } else if (d.id === 'commission') {
          commission = { ...defaults.commission, ...(payload as Partial<CommissionConfig>) };
        } else if (d.id === 'general') {
          settings = { ...defaults.settings, ...(payload as Partial<WebsiteSettings>) };
        } else if (d.id === 'memberships' && Array.isArray(payload.items)) {
          memberships = payload.items as MembershipPlan[];
        } else if (d.id === 'ads' && Array.isArray(payload.items)) {
          ads = payload.items as AdvertisementSlot[];
        }
      });

      const portfolioItems: PortfolioSample[] = portfolioSnap.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            sellerId: String(raw.sellerId ?? ''),
            sellerName: String(raw.sellerName ?? 'Creator'),
            title: String(raw.title ?? ''),
            description: String(raw.description ?? ''),
            serviceId: String(raw.serviceId ?? ''),
            serviceTitle: String(raw.serviceTitle ?? ''),
            category: String(raw.category ?? ''),
            imageUrl: String(raw.imageUrl ?? ''),
            storagePath: String(raw.storagePath ?? ''),
            fileSize: Number(raw.fileSize ?? 0),
            mimeType: (raw.mimeType as PortfolioSample['mimeType']) ?? 'image/png',
            createdAt: toIso(raw.createdAt),
            updatedAt: toIso(raw.updatedAt),
          };
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      const sellers: SellerProfile[] = sellersSnap.docs.map((d) => {
        const raw = d.data();
        const sellerId = String(raw.sellerId ?? d.id);
        return {
          id: d.id,
          sellerId,
          displayName: String(raw.displayName ?? 'Creator'),
          handle: String(raw.handle ?? d.id.slice(0, 12)),
          headline: String(raw.headline ?? ''),
          bio: String(raw.bio ?? ''),
          skills: Array.isArray(raw.skills) ? (raw.skills as string[]) : [],
          experienceYears: Number(raw.experienceYears ?? 0),
          avatarUrl: String(raw.avatarUrl ?? ''),
          coverUrl: String(raw.coverUrl ?? ''),
          isVerified: Boolean(raw.isVerified),
          ratingAverage: Number(raw.ratingAverage ?? 0),
          reviewCount: Number(raw.reviewCount ?? 0),
          completedOrders: Number(raw.completedOrders ?? 0),
          portfolioItems: [],
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        };
      });

      const servicesMap = new Map<string, ServiceListing>();
      pubSvcSnap.docs.forEach((d) => {
        servicesMap.set(d.id, normalizeServiceDoc(d.id, d.data()));
      });

      let reviews: ReviewRecord[] = revSnap.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          orderId: String(raw.orderId ?? ''),
          serviceId: String(raw.serviceId ?? ''),
          sellerId: String(raw.sellerId ?? ''),
          customerId: String(raw.customerId ?? ''),
          customerName: String(raw.customerName ?? 'Customer'),
          rating: Number(raw.rating ?? 5),
          comment: String(raw.comment ?? ''),
          isHidden: Boolean(raw.isHidden),
          createdAt: toIso(raw.createdAt),
        };
      });

      let announcements: PlatformAnnouncement[] = annSnap.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          title: String(raw.title ?? ''),
          message: String(raw.message ?? ''),
          type: (raw.type as AnnouncementType) ?? 'general',
          audience: (raw.audience as TargetAudience) ?? 'all',
          status: (raw.status as PlatformAnnouncement['status']) ?? 'published',
          isPinned: Boolean(raw.isPinned),
          showOnHomepage: Boolean(raw.showOnHomepage),
          showInDashboard: Boolean(raw.showInDashboard),
          scheduledFor: String(raw.scheduledFor ?? ''),
          expiresAt: String(raw.expiresAt ?? ''),
          createdBy: String(raw.createdBy ?? ''),
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        };
      });

      let users: UserAccount[] = [];
      let orders: MarketplaceOrder[] = [];
      let disputes: DisputeCase[] = [];
      let notifications: AppNotification[] = [];
      let tickets: SupportTicket[] = [];
      let auditLogs: AuditLogEntry[] = [];

      // 2. Authenticated private & role-scoped collections
      if (activeSession.mode === 'firebase' && activeSession.uid) {
        const isSuperAdmin = activeSession.adminVerifiedByServer && activeSession.role === 'super_admin';

        if (isSuperAdmin) {
          // Server-verified Super Admin loads complete live analytics datasets
          const [
            allUsersSnap,
            allSvcSnap,
            allOrdSnap,
            allRevSnap,
            allDispSnap,
            allAnnSnap,
            allNotifSnap,
            allTktSnap,
            allAuditSnap,
          ] = await Promise.all([
            getDocs(query(collection(db, 'users'), limit(250))),
            getDocs(query(collection(db, 'services'), limit(250))),
            getDocs(query(collection(db, 'orders'), limit(250))),
            getDocs(query(collection(db, 'reviews'), limit(250))),
            getDocs(query(collection(db, 'disputes'), limit(150))),
            getDocs(query(collection(db, 'announcements'), limit(100))),
            getDocs(query(collection(db, 'notifications'), limit(150))),
            getDocs(query(collection(db, 'supportTickets'), limit(150))),
            getDocs(query(collection(db, 'auditLogs'), limit(200))),
          ]);

          users = allUsersSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              uid: String(raw.uid ?? d.id),
              email: String(raw.email ?? ''),
              displayName: String(raw.displayName ?? 'Member'),
              role: (raw.role as Exclude<UserRole, 'guest'>) ?? 'customer',
              isVerified: Boolean(raw.isVerified),
              isSuspended: Boolean(raw.isSuspended),
              bio: String(raw.bio ?? ''),
              savedServiceIds: Array.isArray(raw.savedServiceIds) ? (raw.savedServiceIds as string[]) : [],
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            };
          });

          servicesMap.clear();
          allSvcSnap.docs.forEach((d) => {
            servicesMap.set(d.id, normalizeServiceDoc(d.id, d.data()));
          });

          orders = await Promise.all(
            allOrdSnap.docs.map(async (d) => {
              const [msgSnap, evtSnap] = await Promise.all([
                getDocs(query(collection(db, 'orders', d.id, 'messages'), limit(100))),
                getDocs(query(collection(db, 'orders', d.id, 'events'), limit(100))),
              ]);
              const msgs: OrderMessage[] = msgSnap.docs
                .map((m) => ({
                  id: m.id,
                  orderId: d.id,
                  senderId: String(m.data().senderId ?? ''),
                  senderName: String(m.data().senderName ?? ''),
                  senderRole: (m.data().senderRole as OrderMessage['senderRole']) ?? 'customer',
                  text: String(m.data().text ?? ''),
                  attachmentLabel: m.data().attachmentLabel ? String(m.data().attachmentLabel) : undefined,
                  attachmentUrl: m.data().attachmentUrl ? String(m.data().attachmentUrl) : undefined,
                  createdAt: toIso(m.data().createdAt),
                }))
                .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
              const evts: OrderEvent[] = evtSnap.docs
                .map((e) => ({
                  id: e.id,
                  orderId: d.id,
                  actorId: String(e.data().actorId ?? ''),
                  actorName: String(e.data().actorName ?? ''),
                  eventType: String(e.data().eventType ?? ''),
                  note: String(e.data().note ?? ''),
                  createdAt: toIso(e.data().createdAt),
                }))
                .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
              return normalizeOrderDoc(d.id, d.data(), msgs, evts);
            }),
          );

          reviews = allRevSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              orderId: String(raw.orderId ?? ''),
              serviceId: String(raw.serviceId ?? ''),
              sellerId: String(raw.sellerId ?? ''),
              customerId: String(raw.customerId ?? ''),
              customerName: String(raw.customerName ?? 'Customer'),
              rating: Number(raw.rating ?? 5),
              comment: String(raw.comment ?? ''),
              isHidden: Boolean(raw.isHidden),
              createdAt: toIso(raw.createdAt),
            };
          });

          disputes = allDispSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              orderId: String(raw.orderId ?? ''),
              orderCode: String(raw.orderCode ?? ''),
              openedById: String(raw.openedById ?? ''),
              openedByName: String(raw.openedByName ?? ''),
              customerId: String(raw.customerId ?? ''),
              sellerId: String(raw.sellerId ?? ''),
              reason: String(raw.reason ?? ''),
              evidenceNote: String(raw.evidenceNote ?? ''),
              status: (raw.status as DisputeCase['status']) ?? 'open',
              resolutionNote: String(raw.resolutionNote ?? ''),
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            };
          });

          announcements = allAnnSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              title: String(raw.title ?? ''),
              message: String(raw.message ?? ''),
              type: (raw.type as AnnouncementType) ?? 'general',
              audience: (raw.audience as TargetAudience) ?? 'all',
              status: (raw.status as PlatformAnnouncement['status']) ?? 'published',
              isPinned: Boolean(raw.isPinned),
              showOnHomepage: Boolean(raw.showOnHomepage),
              showInDashboard: Boolean(raw.showInDashboard),
              scheduledFor: String(raw.scheduledFor ?? ''),
              expiresAt: String(raw.expiresAt ?? ''),
              createdBy: String(raw.createdBy ?? ''),
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            };
          });

          notifications = allNotifSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              userId: String(raw.userId ?? ''),
              audience: (raw.audience as TargetAudience) ?? 'all',
              title: String(raw.title ?? ''),
              message: String(raw.message ?? ''),
              type: String(raw.type ?? 'general'),
              priority: (raw.priority as AppNotification['priority']) ?? 'normal',
              isRead: Boolean(raw.isRead),
              actionUrl: String(raw.actionUrl ?? ''),
              sentBy: String(raw.sentBy ?? ''),
              recipientCount: Number(raw.recipientCount ?? 1),
              createdAt: toIso(raw.createdAt),
            };
          });

          tickets = allTktSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              userId: String(raw.userId ?? ''),
              userName: String(raw.userName ?? ''),
              userRole: (raw.userRole as SupportTicket['userRole']) ?? 'customer',
              subject: String(raw.subject ?? ''),
              category: String(raw.category ?? ''),
              message: String(raw.message ?? ''),
              status: (raw.status as SupportTicket['status']) ?? 'open',
              adminReply: String(raw.adminReply ?? ''),
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            };
          });

          auditLogs = allAuditSnap.docs
            .map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                actorId: String(raw.actorId ?? ''),
                actorEmail: String(raw.actorEmail ?? ''),
                action: String(raw.action ?? ''),
                targetType: String(raw.targetType ?? ''),
                targetId: String(raw.targetId ?? ''),
                summary: String(raw.summary ?? ''),
                createdAt: toIso(raw.createdAt),
              };
            })
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        } else {
          // Authenticated Customer or Seller — strictly scoped to own records
          const uid = activeSession.uid;
          const [
            myUserSnap,
            myCustOrdSnap,
            mySellOrdSnap,
            mySvcSnap,
            myNotifSnap,
            broadcastNotifSnap,
            myTktSnap,
            myCustDispSnap,
            mySellDispSnap,
          ] = await Promise.all([
            getDoc(doc(db, 'users', uid)),
            getDocs(query(collection(db, 'orders'), where('customerId', '==', uid), limit(100))),
            getDocs(query(collection(db, 'orders'), where('sellerId', '==', uid), limit(100))),
            getDocs(query(collection(db, 'services'), where('sellerId', '==', uid), limit(100))),
            getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50))),
            getDocs(query(collection(db, 'notifications'), where('userId', '==', 'broadcast'), limit(50))),
            getDocs(query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(50))),
            getDocs(query(collection(db, 'disputes'), where('customerId', '==', uid), limit(50))),
            getDocs(query(collection(db, 'disputes'), where('sellerId', '==', uid), limit(50))),
          ]);

          if (myUserSnap.exists()) {
            const raw = myUserSnap.data();
            users = [
              {
                id: myUserSnap.id,
                uid: String(raw.uid ?? myUserSnap.id),
                email: String(raw.email ?? ''),
                displayName: String(raw.displayName ?? activeSession.displayName),
                role: (raw.role as Exclude<UserRole, 'guest'>) ?? 'customer',
                isVerified: Boolean(raw.isVerified),
                isSuspended: Boolean(raw.isSuspended),
                bio: String(raw.bio ?? ''),
                savedServiceIds: Array.isArray(raw.savedServiceIds) ? (raw.savedServiceIds as string[]) : [],
                createdAt: toIso(raw.createdAt),
                updatedAt: toIso(raw.updatedAt),
              },
            ];
          }

          mySvcSnap.docs.forEach((d) => {
            servicesMap.set(d.id, normalizeServiceDoc(d.id, d.data()));
          });

          const ordMap = new Map<string, { id: string; data: Record<string, unknown> }>();
          [...myCustOrdSnap.docs, ...mySellOrdSnap.docs].forEach((d) => {
            ordMap.set(d.id, { id: d.id, data: d.data() });
          });

          orders = await Promise.all(
            Array.from(ordMap.values()).map(async ({ id, data }) => {
              const [msgSnap, evtSnap] = await Promise.all([
                getDocs(query(collection(db, 'orders', id, 'messages'), limit(100))),
                getDocs(query(collection(db, 'orders', id, 'events'), limit(100))),
              ]);
              const msgs: OrderMessage[] = msgSnap.docs
                .map((m) => ({
                  id: m.id,
                  orderId: id,
                  senderId: String(m.data().senderId ?? ''),
                  senderName: String(m.data().senderName ?? ''),
                  senderRole: (m.data().senderRole as OrderMessage['senderRole']) ?? 'customer',
                  text: String(m.data().text ?? ''),
                  attachmentLabel: m.data().attachmentLabel ? String(m.data().attachmentLabel) : undefined,
                  attachmentUrl: m.data().attachmentUrl ? String(m.data().attachmentUrl) : undefined,
                  createdAt: toIso(m.data().createdAt),
                }))
                .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
              const evts: OrderEvent[] = evtSnap.docs
                .map((e) => ({
                  id: e.id,
                  orderId: id,
                  actorId: String(e.data().actorId ?? ''),
                  actorName: String(e.data().actorName ?? ''),
                  eventType: String(e.data().eventType ?? ''),
                  note: String(e.data().note ?? ''),
                  createdAt: toIso(e.data().createdAt),
                }))
                .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
              return normalizeOrderDoc(id, data, msgs, evts);
            }),
          );

          const notifMap = new Map<string, AppNotification>();
          [...myNotifSnap.docs, ...broadcastNotifSnap.docs].forEach((d) => {
            const raw = d.data();
            notifMap.set(d.id, {
              id: d.id,
              userId: String(raw.userId ?? ''),
              audience: (raw.audience as TargetAudience) ?? 'all',
              title: String(raw.title ?? ''),
              message: String(raw.message ?? ''),
              type: String(raw.type ?? 'general'),
              priority: (raw.priority as AppNotification['priority']) ?? 'normal',
              isRead: Boolean(raw.isRead),
              actionUrl: String(raw.actionUrl ?? ''),
              sentBy: String(raw.sentBy ?? ''),
              recipientCount: Number(raw.recipientCount ?? 1),
              createdAt: toIso(raw.createdAt),
            });
          });
          notifications = Array.from(notifMap.values()).sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
          );

          tickets = myTktSnap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              userId: String(raw.userId ?? ''),
              userName: String(raw.userName ?? ''),
              userRole: (raw.userRole as SupportTicket['userRole']) ?? 'customer',
              subject: String(raw.subject ?? ''),
              category: String(raw.category ?? ''),
              message: String(raw.message ?? ''),
              status: (raw.status as SupportTicket['status']) ?? 'open',
              adminReply: String(raw.adminReply ?? ''),
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            };
          });

          const dispMap = new Map<string, DisputeCase>();
          [...myCustDispSnap.docs, ...mySellDispSnap.docs].forEach((d) => {
            const raw = d.data();
            dispMap.set(d.id, {
              id: d.id,
              orderId: String(raw.orderId ?? ''),
              orderCode: String(raw.orderCode ?? ''),
              openedById: String(raw.openedById ?? ''),
              openedByName: String(raw.openedByName ?? ''),
              customerId: String(raw.customerId ?? ''),
              sellerId: String(raw.sellerId ?? ''),
              reason: String(raw.reason ?? ''),
              evidenceNote: String(raw.evidenceNote ?? ''),
              status: (raw.status as DisputeCase['status']) ?? 'open',
              resolutionNote: String(raw.resolutionNote ?? ''),
              createdAt: toIso(raw.createdAt),
              updatedAt: toIso(raw.updatedAt),
            });
          });
          disputes = Array.from(dispMap.values());
        }
      }

      const services = Array.from(servicesMap.values()).sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      );
      orders.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      setState({
        settings,
        controls,
        commission,
        categories,
        sellers,
        portfolioItems,
        services,
        orders,
        reviews,
        disputes,
        announcements,
        notifications,
        tickets,
        memberships,
        ads,
        users,
        auditLogs,
      });
      setCloudSynced(true);
    } catch (err) {
      console.error('Firestore live load error:', err);
      if (isPermissionDeniedError(err)) {
        setPermissionDenied(true);
        setDataError('Access denied by Firebase security rules for one or more protected collections.');
      } else {
        setDataError('Could not load live marketplace records from Firebase Firestore. Please retry.');
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  // Auth listener with server-enforced Admin verification (NO frontend-only email bypass)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
      if (!fbUser) {
        setSession(GUEST_SESSION);
        setAuthReady(true);
        await loadLiveFirestoreData(GUEST_SESSION);
        return;
      }

      try {
        let resolvedRole: Exclude<UserRole, 'guest'> = 'customer';
        let adminVerifiedByServer = false;

        // 1. Check Firebase Auth custom claims first
        const tokenResult = await fbUser.getIdTokenResult();
        const claims = tokenResult.claims;
        if (claims.superAdmin === true || claims.role === 'super_admin') {
          resolvedRole = 'super_admin';
          adminVerifiedByServer = true;
        }

        // 2. Verify against server-enforced /admins/{uid} registry
        if (!adminVerifiedByServer) {
          try {
            const adminRef = doc(db, 'admins', fbUser.uid);
            const adminDoc = await getDoc(adminRef);
            if (adminDoc.exists()) {
              const adminRole = adminDoc.data().role;
              if (
                adminRole === 'super_admin' ||
                adminRole === 'admin' ||
                adminRole === 'moderator' ||
                adminRole === 'support'
              ) {
                resolvedRole = adminRole;
                adminVerifiedByServer = true;
              }
            } else if (isDesignatedBootstrapEmail(fbUser.email, fbUser.emailVerified)) {
              // Attempt server-verified bootstrap write; Firestore rules will ONLY allow this for verified owner email
              await setDoc(adminRef, {
                email: fbUser.email ?? PRIMARY_ADMIN_EMAIL,
                role: 'super_admin',
                grantedBy: 'firestore_rules_owner_bootstrap',
                createdAt: serverTimestamp(),
              });
              resolvedRole = 'super_admin';
              adminVerifiedByServer = true;
            }
          } catch {
            // Firestore rules rejected admin access — user remains non-admin
            adminVerifiedByServer = false;
          }
        }

        // 3. Load or initialize private /users/{uid} record
        const userRef = doc(db, 'users', fbUser.uid);
        const existingUser = await getDoc(userRef);
        const pendingRole = window.sessionStorage.getItem('fragzivo_intended_role');
        const cleanDisplayName = (fbUser.displayName ?? fbUser.email?.split('@')[0] ?? 'FRAGZIVO Member').slice(0, 80);

        if (existingUser.exists()) {
          const data = existingUser.data();
          if (!adminVerifiedByServer) {
            resolvedRole = data.role === 'seller' ? 'seller' : 'customer';
          }
        } else {
          const initialRole: Exclude<UserRole, 'guest'> = adminVerifiedByServer
            ? 'super_admin'
            : pendingRole === 'seller'
              ? 'seller'
              : 'customer';
          resolvedRole = initialRole;
          await setDoc(userRef, {
            uid: fbUser.uid,
            email: fbUser.email ?? '',
            displayName: cleanDisplayName,
            role: initialRole,
            isVerified: adminVerifiedByServer,
            isSuspended: false,
            bio: '',
            savedServiceIds: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // If new seller registered, initialize clean SellerProfile (zero fake stats)
          if (initialRole === 'seller') {
            const safeHandle = cleanDisplayName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '')
              .slice(0, 20) || `creator_${fbUser.uid.slice(0, 6)}`;
            await setDoc(doc(db, 'sellerProfiles', fbUser.uid), {
              sellerId: fbUser.uid,
              displayName: cleanDisplayName,
              handle: `${safeHandle}_${fbUser.uid.slice(0, 4)}`.slice(0, 40),
              headline: 'Gaming Creator & Service Specialist',
              bio: 'Registered gaming creator on FRAGZIVO.',
              skills: [],
              experienceYears: 0,
              avatarUrl: fbUser.photoURL ?? '',
              coverUrl: '',
              isVerified: false,
              ratingAverage: 0,
              reviewCount: 0,
              completedOrders: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        window.sessionStorage.removeItem('fragzivo_intended_role');

        const nextSession: ActiveSession = {
          mode: 'firebase',
          uid: fbUser.uid,
          email: fbUser.email ?? '',
          displayName: cleanDisplayName,
          role: resolvedRole,
          isVerified: Boolean(fbUser.emailVerified),
          adminVerifiedByServer,
        };

        setSession(nextSession);
        setAuthReady(true);
        await loadLiveFirestoreData(nextSession);
      } catch (err) {
        console.error('Auth sync error:', err);
        setSession(GUEST_SESSION);
        setAuthReady(true);
        setDataLoading(false);
        setDataError('Authentication session could not be synchronized with Firebase.');
      }
    });

    return () => unsubscribe();
  }, [loadLiveFirestoreData]);

  const refreshData = useCallback(async () => {
    await loadLiveFirestoreData(session);
  }, [loadLiveFirestoreData, session]);

  const signInWithGoogle = useCallback(
    async (intendedRole: 'customer' | 'seller' = 'customer') => {
      if (intendedRole === 'customer' && !state.controls.newUserRegistration) {
        showToast('New user registration is currently paused by the administrator.', 'error');
        return;
      }
      if (intendedRole === 'seller' && !state.controls.sellerRegistration) {
        showToast('Seller registration is currently paused by the administrator.', 'error');
        return;
      }
      window.sessionStorage.setItem('fragzivo_intended_role', intendedRole);
      try {
        const res = await signInWithGooglePopup();
        showToast(`Signed in as ${res.user.displayName ?? res.user.email}`, 'success');
      } catch (err) {
        window.sessionStorage.removeItem('fragzivo_intended_role');
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
        showToast(msg.includes('popup') ? 'Google sign-in popup was closed.' : 'Could not complete Google sign-in.', 'error');
      }
    },
    [showToast, state.controls.newUserRegistration, state.controls.sellerRegistration],
  );

  const logout = useCallback(async () => {
    if (session.mode === 'firebase') {
      await signOutFirebase();
    }
    setSession(GUEST_SESSION);
    showToast('Signed out of FRAGZIVO.', 'info');
  }, [session.mode, showToast]);

  const seedCatalogToFirestore = useCallback(async () => {
    if (session.mode !== 'firebase' || !session.adminVerifiedByServer) {
      showToast('Super Admin authentication is required to initialize platform configuration.', 'error');
      return;
    }
    try {
      for (const cat of state.categories) {
        await setDoc(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          icon: cat.icon,
          coverUrl: cat.coverUrl,
          displayOrder: cat.displayOrder,
          isEnabled: cat.isEnabled,
          isArchived: cat.isArchived,
          subcategories: cat.subcategories,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'platformConfig', 'controls'), {
        configKey: 'controls',
        payload: state.controls,
        updatedBy: session.uid,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'platformConfig', 'commission'), {
        configKey: 'commission',
        payload: state.commission,
        updatedBy: session.uid,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'platformConfig', 'general'), {
        configKey: 'general',
        payload: state.settings,
        updatedBy: session.uid,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(session, 'PLATFORM_CONFIG_SYNCED', 'platformConfig', 'all', 'Synchronized categories and Phase 1 Free Launch platform configuration to Cloud Firestore.');
      showToast('Categories and free-launch platform settings synced to Cloud Firestore.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to sync configuration to Cloud Firestore.', 'error');
    }
  }, [session, showToast, state.categories, state.commission, state.controls, state.settings, writeAuditLog]);

  const toggleSavedService = useCallback(
    async (serviceId: string) => {
      if (session.mode !== 'firebase' || !session.uid) {
        showToast('Please sign in with Google to save services to your account.', 'info');
        return;
      }
      const existing = state.users.find((u) => u.uid === session.uid);
      const currentSaved = existing?.savedServiceIds ?? [];
      const nextSaved = currentSaved.includes(serviceId)
        ? currentSaved.filter((id) => id !== serviceId)
        : [...currentSaved, serviceId].slice(0, 100);

      try {
        await updateDoc(doc(db, 'users', session.uid), {
          savedServiceIds: nextSaved,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.uid === session.uid ? { ...u, savedServiceIds: nextSaved, updatedAt: new Date().toISOString() } : u,
          ),
        }));
      } catch (err) {
        console.error('Saved service update failed:', err);
        showToast('Could not update saved services right now.', 'error');
      }
    },
    [session, showToast, state.users],
  );

  const placeOrder = useCallback(
    async (params: { serviceId: string; requirements: string }) => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Please sign in with Google to submit an order request.' };
      }
      if (!state.controls.orderPlacement) {
        return { ok: false, error: 'Order placement is temporarily disabled by the administrator.' };
      }
      const svc = state.services.find((s) => s.id === params.serviceId);
      if (!svc || svc.status !== 'published') {
        return { ok: false, error: 'This service is no longer available for new orders.' };
      }
      if (svc.sellerId === session.uid) {
        return { ok: false, error: 'You cannot place an order on your own service listing.' };
      }

      const nowIso = new Date().toISOString();
      const deadline = new Date(Date.now() + svc.deliveryDays * 86400_000).toISOString();
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const orderCode = generateOrderCode(1000 + state.orders.length + 1);
      // Do NOT record financial charges when payments are disabled
      const effectivePrice = state.controls.paymentsEnabled ? svc.basePrice : 0;
      const commissionSnapshot = calculateCommissionSnapshot(
        {
          servicePrice: effectivePrice,
          serviceId: svc.id,
          sellerId: svc.sellerId,
          categoryId: svc.categoryId,
          nowIso,
        },
        state.commission,
      );

      const newOrder: MarketplaceOrder = {
        id: orderId,
        orderCode,
        customerId: session.uid,
        customerName: session.displayName,
        sellerId: svc.sellerId,
        sellerName: svc.sellerName,
        serviceId: svc.id,
        serviceTitleSnapshot: svc.title,
        agreedPrice: effectivePrice,
        currency: svc.currency,
        requirements: params.requirements.trim(),
        deadlineIso: deadline,
        revisionLimit: svc.revisionCount,
        revisionsUsed: 0,
        status: 'pending',
        paymentArrangementStatus: 'platform_disabled',
        deliveryNote: '',
        deliveryUrl: '',
        cancellationReason: '',
        commissionSnapshot,
        policySnapshot: state.controls.paymentsEnabled
          ? 'Authorized platform checkout terms apply.'
          : 'FRAGZIVO Free Launch Marketplace — No platform payments or fees collected.',
        createdAt: nowIso,
        updatedAt: nowIso,
        messages: [],
        events: [],
      };

      try {
        const { id: _id, messages: _m, events: _e, ...firestoreOrder } = newOrder;
        await setDoc(doc(db, 'orders', orderId), {
          ...firestoreOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const msgId = `msg_${Date.now()}`;
        const evtId = `evt_${Date.now()}`;
        const initMsg: OrderMessage = {
          id: msgId,
          orderId,
          senderId: session.uid,
          senderName: session.displayName,
          senderRole: 'customer',
          text: `Order submitted: ${params.requirements.trim()}`.slice(0, 2000),
          createdAt: nowIso,
        };
        const initEvt: OrderEvent = {
          id: evtId,
          orderId,
          actorId: session.uid,
          actorName: session.displayName,
          eventType: 'order_created',
          note: `Order ${orderCode} created.`,
          createdAt: nowIso,
        };

        await Promise.all([
          setDoc(doc(db, 'orders', orderId, 'messages', msgId), {
            orderId,
            senderId: initMsg.senderId,
            senderName: initMsg.senderName,
            senderRole: initMsg.senderRole,
            text: initMsg.text,
            createdAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'orders', orderId, 'events', evtId), {
            orderId,
            actorId: initEvt.actorId,
            actorName: initEvt.actorName,
            eventType: initEvt.eventType,
            note: initEvt.note,
            createdAt: serverTimestamp(),
          }),
        ]);

        const fullOrder: MarketplaceOrder = { ...newOrder, messages: [initMsg], events: [initEvt] };
        setState((prev) => ({ ...prev, orders: [fullOrder, ...prev.orders] }));
        showToast(`Order ${orderCode} submitted successfully.`, 'success');
        return { ok: true, order: fullOrder };
      } catch (err) {
        console.error('Order submission failed:', err);
        return { ok: false, error: 'Could not save order to Firebase Firestore. Please try again.' };
      }
    },
    [session, showToast, state.commission, state.controls, state.orders.length, state.services],
  );

  const updateOrderStatus = useCallback(
    async (params: {
      orderId: string;
      nextStatus: OrderStatus;
      deliveryNote?: string;
      deliveryUrl?: string;
      note?: string;
      cancellationReason?: string;
    }) => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Authentication required.' };
      }
      const target = state.orders.find((o) => o.id === params.orderId);
      if (!target) return { ok: false, error: 'Order not found.' };

      const actorRole: 'customer' | 'seller' | 'super_admin' =
        session.adminVerifiedByServer && session.role === 'super_admin'
          ? 'super_admin'
          : target.sellerId === session.uid
            ? 'seller'
            : 'customer';

      const check = canTransitionOrderStatus(
        target.status,
        params.nextStatus,
        actorRole,
        target.revisionsUsed,
        target.revisionLimit,
      );
      if (!check.allowed) {
        return { ok: false, error: check.reason };
      }

      const nowIso = new Date().toISOString();
      const nextRevisionsUsed =
        params.nextStatus === 'revision_requested' ? target.revisionsUsed + 1 : target.revisionsUsed;

      const updatePayload: Record<string, unknown> = {
        status: params.nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (actorRole === 'seller' || actorRole === 'super_admin') {
        if (params.deliveryNote !== undefined) updatePayload.deliveryNote = params.deliveryNote;
        if (params.deliveryUrl !== undefined) updatePayload.deliveryUrl = params.deliveryUrl;
      }
      if (actorRole === 'customer' || actorRole === 'super_admin') {
        if (params.nextStatus === 'revision_requested') updatePayload.revisionsUsed = nextRevisionsUsed;
        if (params.cancellationReason !== undefined) updatePayload.cancellationReason = params.cancellationReason;
      }

      try {
        await updateDoc(doc(db, 'orders', params.orderId), updatePayload);
        const evtId = `evt_${Date.now()}`;
        const evtNote = params.note || `Order status updated to ${params.nextStatus.replace(/_/g, ' ')}.`;
        await setDoc(doc(db, 'orders', params.orderId, 'events', evtId), {
          orderId: params.orderId,
          actorId: session.uid,
          actorName: session.displayName,
          eventType: 'status_changed',
          note: evtNote.slice(0, 500),
          createdAt: serverTimestamp(),
        });

        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === params.orderId
              ? {
                  ...o,
                  status: params.nextStatus,
                  revisionsUsed: nextRevisionsUsed,
                  deliveryNote: params.deliveryNote !== undefined ? params.deliveryNote : o.deliveryNote,
                  deliveryUrl: params.deliveryUrl !== undefined ? params.deliveryUrl : o.deliveryUrl,
                  cancellationReason:
                    params.cancellationReason !== undefined ? params.cancellationReason : o.cancellationReason,
                  updatedAt: nowIso,
                  events: [
                    ...o.events,
                    {
                      id: evtId,
                      orderId: o.id,
                      actorId: session.uid,
                      actorName: session.displayName,
                      eventType: 'status_changed',
                      note: evtNote,
                      createdAt: nowIso,
                    },
                  ],
                }
              : o,
          ),
        }));

        showToast(`Order ${target.orderCode} updated to ${params.nextStatus.replace(/_/g, ' ')}.`, 'success');
        return { ok: true };
      } catch (err) {
        console.error('Order status update failed:', err);
        return { ok: false, error: 'Could not update order status in Firestore.' };
      }
    },
    [session, showToast, state.orders],
  );

  const updatePaymentArrangement = useCallback(
    async (orderId: string, status: PaymentArrangementStatus) => {
      if (!state.controls.paymentsEnabled) return;
      if (session.mode !== 'firebase') return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          paymentArrangementStatus: status,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, paymentArrangementStatus: status, updatedAt: new Date().toISOString() } : o,
          ),
        }));
      } catch (err) {
        console.error('Payment arrangement update failed:', err);
      }
    },
    [session.mode, state.controls.paymentsEnabled],
  );

  const sendOrderMessage = useCallback(
    async (orderId: string, text: string, attachmentLabel?: string) => {
      const clean = text.trim();
      if (!clean || session.mode !== 'firebase' || !session.uid) return;
      if (session.role === 'customer' && !state.controls.customerMessaging) {
        showToast('Customer messaging is currently disabled by administrator.', 'error');
        return;
      }
      if (session.role === 'seller' && !state.controls.sellerMessaging) {
        showToast('Seller messaging is currently disabled by administrator.', 'error');
        return;
      }

      const nowIso = new Date().toISOString();
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const senderRole: OrderMessage['senderRole'] =
        session.adminVerifiedByServer && session.role === 'super_admin'
          ? 'super_admin'
          : session.role === 'seller'
            ? 'seller'
            : 'customer';

      const msgPayload: Record<string, unknown> = {
        orderId,
        senderId: session.uid,
        senderName: session.displayName,
        senderRole,
        text: clean.slice(0, 2000),
        createdAt: serverTimestamp(),
      };
      if (attachmentLabel?.trim()) {
        msgPayload.attachmentLabel = attachmentLabel.trim().slice(0, 120);
      }

      try {
        await setDoc(doc(db, 'orders', orderId, 'messages', msgId), msgPayload);
        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  updatedAt: nowIso,
                  messages: [
                    ...o.messages,
                    {
                      id: msgId,
                      orderId,
                      senderId: session.uid,
                      senderName: session.displayName,
                      senderRole,
                      text: clean.slice(0, 2000),
                      attachmentLabel: attachmentLabel?.trim() || undefined,
                      createdAt: nowIso,
                    },
                  ],
                }
              : o,
          ),
        }));
      } catch (err) {
        console.error('Message send failed:', err);
        showToast('Could not deliver message to Firestore.', 'error');
      }
    },
    [session, showToast, state.controls.customerMessaging, state.controls.sellerMessaging],
  );

  const submitReview = useCallback(
    async (params: { orderId: string; rating: number; comment: string }) => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Please sign in to submit a verified review.' };
      }
      if (!state.controls.reviewsEnabled) {
        return { ok: false, error: 'Reviews are currently disabled by the administrator.' };
      }
      const order = state.orders.find((o) => o.id === params.orderId);
      if (!order || order.status !== 'completed') {
        return { ok: false, error: 'Only completed orders are eligible for verified reviews.' };
      }
      if (state.reviews.some((r) => r.orderId === order.id)) {
        return { ok: false, error: 'A review has already been submitted for this order.' };
      }
      const clean = params.comment.trim();
      if (clean.length < 5) {
        return { ok: false, error: 'Please write at least 5 characters in your review.' };
      }
      const nowIso = new Date().toISOString();
      const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const newRev: ReviewRecord = {
        id: reviewId,
        orderId: order.id,
        serviceId: order.serviceId,
        sellerId: order.sellerId,
        customerId: session.uid,
        customerName: session.displayName,
        rating: Math.max(1, Math.min(5, Math.round(params.rating))),
        comment: clean.slice(0, 1200),
        isHidden: false,
        createdAt: nowIso,
      };
      try {
        const { id: _id, ...docData } = newRev;
        await setDoc(doc(db, 'reviews', reviewId), {
          ...docData,
          createdAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, reviews: [newRev, ...prev.reviews] }));
        showToast('Verified review published.', 'success');
        return { ok: true };
      } catch (err) {
        console.error('Review submission failed:', err);
        return { ok: false, error: 'Could not publish review to Firestore.' };
      }
    },
    [session, showToast, state.controls.reviewsEnabled, state.orders, state.reviews],
  );

  const openDispute = useCallback(
    async (params: { orderId: string; reason: string; evidenceNote: string }) => {
      if (session.mode !== 'firebase' || !session.uid) return;
      const order = state.orders.find((o) => o.id === params.orderId);
      if (!order) return;
      const nowIso = new Date().toISOString();
      const dispId = `disp_${Date.now()}`;
      const newDispute: DisputeCase = {
        id: dispId,
        orderId: order.id,
        orderCode: order.orderCode,
        openedById: session.uid,
        openedByName: session.displayName,
        customerId: order.customerId,
        sellerId: order.sellerId,
        reason: params.reason.trim().slice(0, 1200),
        evidenceNote: params.evidenceNote.trim().slice(0, 1200),
        status: 'open',
        resolutionNote: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      try {
        const { id: _id, ...docData } = newDispute;
        await Promise.all([
          setDoc(doc(db, 'disputes', dispId), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          updateDoc(doc(db, 'orders', order.id), {
            status: 'disputed',
            updatedAt: serverTimestamp(),
          }),
        ]);
        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === order.id ? { ...o, status: 'disputed', updatedAt: nowIso } : o,
          ),
          disputes: [newDispute, ...prev.disputes],
        }));
        showToast(`Dispute opened for ${order.orderCode}. Admin review notified.`, 'info');
      } catch (err) {
        console.error('Open dispute failed:', err);
        showToast('Could not open dispute right now.', 'error');
      }
    },
    [session, showToast, state.orders],
  );

  const resolveDispute = useCallback(
    async (disputeId: string, status: 'under_review' | 'resolved' | 'closed', resolutionNote: string) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'disputes', disputeId), {
          status,
          resolutionNote: resolutionNote.slice(0, 1200),
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          disputes: prev.disputes.map((d) =>
            d.id === disputeId ? { ...d, status, resolutionNote, updatedAt: nowIso } : d,
          ),
        }));
        await writeAuditLog(session, 'DISPUTE_UPDATED', 'disputes', disputeId, `Dispute ${disputeId} set to ${status}.`);
        showToast('Dispute status updated.', 'success');
      } catch (err) {
        console.error('Resolve dispute failed:', err);
        showToast('Failed to update dispute.', 'error');
      }
    },
    [session, showToast, writeAuditLog],
  );

  const createOrUpdateService = useCallback(
    async (draft: ServiceDraftInput): Promise<{ ok: boolean; service?: ServiceListing; error?: string }> => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Please sign in as a registered seller to publish services.' };
      }
      if (!state.controls.servicePublishing && !session.adminVerifiedByServer) {
        return { ok: false, error: 'Service publishing is currently paused by the administrator.' };
      }

      const check = validateServiceDraft({
        title: draft.title,
        description: draft.description,
        categoryId: draft.categoryId,
        pricingType: draft.pricingType,
        basePrice: draft.basePrice,
        deliveryDays: draft.deliveryDays,
        revisionCount: draft.revisionCount,
        packageDescription: draft.packageDescription,
        optionalAdditionalServices: draft.optionalAdditionalServices,
      });
      if (!check.valid) {
        return { ok: false, error: check.errors[0] };
      }

      const nowIso = new Date().toISOString();
      const cat = state.categories.find((c) => c.id === draft.categoryId);
      const seller = state.sellers.find((s) => s.sellerId === session.uid);
      const existing = draft.id ? state.services.find((s) => s.id === draft.id) : undefined;
      const serviceId = existing ? existing.id : `svc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

      const listing: ServiceListing = existing
        ? {
            ...existing,
            title: draft.title.trim(),
            description: draft.description.trim(),
            categoryId: draft.categoryId,
            categoryName: cat?.name ?? existing.categoryName,
            pricingType: draft.pricingType,
            basePrice: draft.basePrice,
            price: draft.basePrice,
            currency: draft.currency,
            deliveryDays: draft.deliveryDays,
            revisionCount: draft.revisionCount,
            revisionLimit: draft.revisionCount,
            packageDescription: draft.packageDescription.trim(),
            optionalAdditionalServices: draft.optionalAdditionalServices,
            deliverables: draft.deliverables.filter(Boolean).slice(0, 15),
            thumbnailUrl: draft.thumbnailUrl || existing.thumbnailUrl,
            status: draft.status,
            updatedAt: nowIso,
          }
        : {
            id: serviceId,
            sellerId: session.uid,
            sellerName: seller?.displayName || session.displayName,
            sellerVerified: seller?.isVerified ?? false,
            categoryId: draft.categoryId,
            categoryName: cat?.name ?? 'Custom Gaming Creator Services',
            title: draft.title.trim(),
            description: draft.description.trim(),
            pricingType: draft.pricingType,
            basePrice: draft.basePrice,
            price: draft.basePrice,
            currency: draft.currency,
            deliveryDays: draft.deliveryDays,
            revisionCount: draft.revisionCount,
            revisionLimit: draft.revisionCount,
            packageDescription: draft.packageDescription.trim(),
            optionalAdditionalServices: draft.optionalAdditionalServices,
            status: draft.status,
            isFeatured: false,
            featuredOrder: 99,
            featuredBadge: '',
            thumbnailUrl: draft.thumbnailUrl || cat?.coverUrl || ASSET_IMAGES.thumbnailArt,
            deliverables: draft.deliverables.filter(Boolean).slice(0, 15),
            ratingAverage: 0,
            reviewCount: 0,
            orderCount: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      try {
        const { id: _id, ...firestoreListing } = listing;
        if (existing) {
          await updateDoc(doc(db, 'services', serviceId), {
            categoryId: listing.categoryId,
            categoryName: listing.categoryName,
            title: listing.title,
            description: listing.description,
            pricingType: listing.pricingType,
            basePrice: listing.basePrice,
            price: listing.price,
            currency: listing.currency,
            deliveryDays: listing.deliveryDays,
            revisionCount: listing.revisionCount,
            revisionLimit: listing.revisionLimit,
            packageDescription: listing.packageDescription,
            optionalAdditionalServices: listing.optionalAdditionalServices,
            status: listing.status,
            thumbnailUrl: listing.thumbnailUrl,
            deliverables: listing.deliverables,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'services', serviceId), {
            ...firestoreListing,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setState((prev) => ({
          ...prev,
          services: existing
            ? prev.services.map((s) => (s.id === existing.id ? listing : s))
            : [listing, ...prev.services],
        }));

        showToast(existing ? 'Service listing updated.' : 'Service published to FRAGZIVO.', 'success');
        return { ok: true, service: listing };
      } catch (err) {
        console.error('Service save failed:', err);
        return { ok: false, error: 'Could not save service to Firestore. Verify your seller account is active.' };
      }
    },
    [session, showToast, state.categories, state.controls.servicePublishing, state.sellers, state.services],
  );

  // Genuine Seller Portfolio Sample Upload (Firebase Storage + Firestore /portfolioItems)
  const uploadPortfolioSamples = useCallback(
    async (params: {
      files: File[];
      title: string;
      description: string;
      serviceId?: string;
      category?: string;
    }): Promise<{ ok: boolean; uploaded: PortfolioSample[]; error?: string }> => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, uploaded: [], error: 'Please sign in as a registered seller to upload portfolio samples.' };
      }
      if (!params.files.length) {
        return { ok: false, uploaded: [], error: 'Select at least one image file to upload.' };
      }
      const metaCheck = validatePortfolioMetadata({ title: params.title, description: params.description });
      if (!metaCheck.valid) {
        return { ok: false, uploaded: [], error: metaCheck.errors[0] };
      }
      for (const file of params.files) {
        const fCheck = validatePortfolioFile(file);
        if (!fCheck.valid) {
          return { ok: false, uploaded: [], error: fCheck.error };
        }
      }

      const seller = state.sellers.find((s) => s.sellerId === session.uid);
      const relatedSvc = params.serviceId ? state.services.find((s) => s.id === params.serviceId) : undefined;
      const uploaded: PortfolioSample[] = [];

      try {
        for (let idx = 0; idx < params.files.length; idx++) {
          const file = params.files[idx];
          const sampleId = `port_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
          const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
          const storagePath = `portfolios/${session.uid}/${sampleId}_${safeFileName}`;
          const fileRef = storageRef(storage, storagePath);

          await uploadBytes(fileRef, file, { contentType: file.type });
          const imageUrl = await getDownloadURL(fileRef);
          const nowIso = new Date().toISOString();

          const sampleTitle =
            params.files.length > 1 ? `${params.title.trim()} (${idx + 1})` : params.title.trim();

          const sampleDoc: PortfolioSample = {
            id: sampleId,
            sellerId: session.uid,
            sellerName: seller?.displayName || session.displayName,
            title: sampleTitle.slice(0, 120),
            description: params.description.trim().slice(0, 600),
            serviceId: relatedSvc?.id ?? '',
            serviceTitle: relatedSvc?.title ?? '',
            category: params.category || relatedSvc?.categoryName || 'Gaming Design',
            imageUrl,
            storagePath,
            fileSize: file.size,
            mimeType: file.type as PortfolioSample['mimeType'],
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          const { id: _id, ...firestoreSample } = sampleDoc;
          await setDoc(doc(db, 'portfolioItems', sampleId), {
            ...firestoreSample,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          uploaded.push(sampleDoc);
        }

        setState((prev) => ({
          ...prev,
          portfolioItems: [...uploaded, ...prev.portfolioItems],
        }));

        showToast(
          uploaded.length === 1
            ? 'Portfolio sample uploaded successfully.'
            : `${uploaded.length} portfolio samples uploaded successfully.`,
          'success',
        );
        return { ok: true, uploaded };
      } catch (err) {
        console.error('Portfolio upload failed:', err);
        return {
          ok: false,
          uploaded,
          error: 'Upload failed. Ensure Firebase Storage is enabled for this project and your seller account is active.',
        };
      }
    },
    [session, showToast, state.sellers, state.services],
  );

  const updatePortfolioSample = useCallback(
    async (
      sampleId: string,
      updates: { title: string; description: string; serviceId?: string; category?: string },
    ): Promise<{ ok: boolean; error?: string }> => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Authentication required.' };
      }
      const check = validatePortfolioMetadata({ title: updates.title, description: updates.description });
      if (!check.valid) return { ok: false, error: check.errors[0] };

      const relatedSvc = updates.serviceId ? state.services.find((s) => s.id === updates.serviceId) : undefined;
      const nowIso = new Date().toISOString();

      try {
        await updateDoc(doc(db, 'portfolioItems', sampleId), {
          title: updates.title.trim(),
          description: updates.description.trim(),
          serviceId: relatedSvc?.id ?? '',
          serviceTitle: relatedSvc?.title ?? '',
          category: updates.category ?? relatedSvc?.categoryName ?? 'Gaming Design',
          updatedAt: serverTimestamp(),
        });

        setState((prev) => ({
          ...prev,
          portfolioItems: prev.portfolioItems.map((item) =>
            item.id === sampleId
              ? {
                  ...item,
                  title: updates.title.trim(),
                  description: updates.description.trim(),
                  serviceId: relatedSvc?.id ?? '',
                  serviceTitle: relatedSvc?.title ?? '',
                  category: updates.category ?? relatedSvc?.categoryName ?? item.category,
                  updatedAt: nowIso,
                }
              : item,
          ),
        }));
        showToast('Portfolio sample updated.', 'success');
        return { ok: true };
      } catch (err) {
        console.error('Portfolio sample update failed:', err);
        return { ok: false, error: 'Could not update portfolio sample.' };
      }
    },
    [session, showToast, state.services],
  );

  const deletePortfolioSample = useCallback(
    async (sampleId: string): Promise<{ ok: boolean; error?: string }> => {
      if (session.mode !== 'firebase' || !session.uid) {
        return { ok: false, error: 'Authentication required.' };
      }
      const target = state.portfolioItems.find((p) => p.id === sampleId);
      if (!target) return { ok: false, error: 'Portfolio sample not found.' };

      try {
        await deleteDoc(doc(db, 'portfolioItems', sampleId));
        if (target.storagePath) {
          try {
            await deleteObject(storageRef(storage, target.storagePath));
          } catch {
            // Storage object may already be removed
          }
        }
        setState((prev) => ({
          ...prev,
          portfolioItems: prev.portfolioItems.filter((p) => p.id !== sampleId),
        }));
        showToast('Portfolio sample deleted.', 'info');
        return { ok: true };
      } catch (err) {
        console.error('Portfolio delete failed:', err);
        return { ok: false, error: 'Could not delete portfolio sample.' };
      }
    },
    [session, showToast, state.portfolioItems],
  );

  const updateSellerProfile = useCallback(
    async (updates: Partial<SellerProfile>) => {
      if (session.mode !== 'firebase' || !session.uid) return;
      const nowIso = new Date().toISOString();
      const existing = state.sellers.find((s) => s.sellerId === session.uid);

      const safeUpdate = {
        displayName: (updates.displayName ?? existing?.displayName ?? session.displayName).slice(0, 80),
        handle: (updates.handle ?? existing?.handle ?? `creator_${session.uid.slice(0, 6)}`)
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 40),
        headline: (updates.headline ?? existing?.headline ?? '').slice(0, 140),
        bio: (updates.bio ?? existing?.bio ?? '').slice(0, 1200),
        skills: (updates.skills ?? existing?.skills ?? []).slice(0, 20),
        experienceYears: Number(updates.experienceYears ?? existing?.experienceYears ?? 0),
        avatarUrl: updates.avatarUrl ?? existing?.avatarUrl ?? '',
        coverUrl: updates.coverUrl ?? existing?.coverUrl ?? '',
        updatedAt: serverTimestamp(),
      };

      try {
        if (existing) {
          await updateDoc(doc(db, 'sellerProfiles', session.uid), safeUpdate);
        } else {
          await setDoc(doc(db, 'sellerProfiles', session.uid), {
            sellerId: session.uid,
            ...safeUpdate,
            isVerified: false,
            ratingAverage: 0,
            reviewCount: 0,
            completedOrders: 0,
            createdAt: serverTimestamp(),
          });
        }

        setState((prev) => {
          const nextProfile: SellerProfile = {
            id: session.uid,
            sellerId: session.uid,
            displayName: safeUpdate.displayName,
            handle: safeUpdate.handle,
            headline: safeUpdate.headline,
            bio: safeUpdate.bio,
            skills: safeUpdate.skills,
            experienceYears: safeUpdate.experienceYears,
            avatarUrl: safeUpdate.avatarUrl,
            coverUrl: safeUpdate.coverUrl,
            isVerified: existing?.isVerified ?? false,
            ratingAverage: existing?.ratingAverage ?? 0,
            reviewCount: existing?.reviewCount ?? 0,
            completedOrders: existing?.completedOrders ?? 0,
            createdAt: existing?.createdAt ?? nowIso,
            updatedAt: nowIso,
          };
          return {
            ...prev,
            sellers: existing
              ? prev.sellers.map((s) => (s.sellerId === session.uid ? nextProfile : s))
              : [nextProfile, ...prev.sellers],
          };
        });
        showToast('Seller profile updated.', 'success');
      } catch (err) {
        console.error('Seller profile update failed:', err);
        showToast('Could not update seller profile.', 'error');
      }
    },
    [session, showToast, state.sellers],
  );

  const createSupportTicket = useCallback(
    async (params: { subject: string; category: string; message: string }) => {
      if (session.mode !== 'firebase' || !session.uid) {
        showToast('Please sign in to submit a support ticket.', 'info');
        return;
      }
      const nowIso = new Date().toISOString();
      const ticketId = `tkt_${Date.now()}`;
      const ticket: SupportTicket = {
        id: ticketId,
        userId: session.uid,
        userName: session.displayName,
        userRole:
          session.role === 'seller'
            ? 'seller'
            : session.role === 'super_admin'
              ? 'super_admin'
              : 'customer',
        subject: params.subject.trim().slice(0, 140),
        category: params.category,
        message: params.message.trim().slice(0, 2000),
        status: 'open',
        adminReply: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      try {
        const { id: _id, ...docData } = ticket;
        await setDoc(doc(db, 'supportTickets', ticketId), {
          ...docData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, tickets: [ticket, ...prev.tickets] }));
        showToast('Support ticket submitted.', 'success');
      } catch (err) {
        console.error('Support ticket create failed:', err);
        showToast('Could not submit support ticket.', 'error');
      }
    },
    [session, showToast],
  );

  const replySupportTicket = useCallback(
    async (ticketId: string, status: 'open' | 'in_progress' | 'resolved', reply: string) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'supportTickets', ticketId), {
          status,
          adminReply: reply.slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id === ticketId ? { ...t, status, adminReply: reply, updatedAt: nowIso } : t,
          ),
        }));
        await writeAuditLog(session, 'SUPPORT_TICKET_UPDATED', 'supportTickets', ticketId, `Ticket ${ticketId} marked ${status}.`);
        showToast('Support ticket updated.', 'success');
      } catch (err) {
        console.error('Reply ticket failed:', err);
        showToast('Could not update support ticket.', 'error');
      }
    },
    [session, showToast, writeAuditLog],
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      const target = state.notifications.find((n) => n.id === notificationId);
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n,
        ),
      }));
      if (session.mode === 'firebase' && target && target.userId === session.uid) {
        try {
          await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
        } catch {
          // Ignore broadcast read updates
        }
      }
    },
    [session.mode, session.uid, state.notifications],
  );

  // --- Super Admin Actions (Server-Enforced via Firestore Rules) ---
  const updateWebsiteSettings = useCallback(
    async (updates: Partial<WebsiteSettings>) => {
      if (!session.adminVerifiedByServer) return;
      const nextSettings = { ...state.settings, ...updates };
      try {
        await setDoc(doc(db, 'platformConfig', 'general'), {
          configKey: 'general',
          payload: nextSettings,
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, settings: nextSettings }));
        await writeAuditLog(session, 'WEBSITE_SETTINGS_UPDATED', 'platformConfig', 'general', `Updated website settings (${Object.keys(updates).join(', ')}).`);
        showToast('Website settings saved to Cloud Firestore.', 'success');
      } catch (err) {
        console.error('Update website settings failed:', err);
        showToast('Failed to save website settings.', 'error');
      }
    },
    [session, showToast, state.settings, writeAuditLog],
  );

  const togglePlatformControl = useCallback(
    async (key: keyof PlatformControls, value: boolean) => {
      if (!session.adminVerifiedByServer) return;
      const nextControls = mergeControls(state.controls, { [key]: value });

      try {
        await setDoc(doc(db, 'platformConfig', 'controls'), {
          configKey: 'controls',
          payload: nextControls,
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, controls: nextControls }));
        await writeAuditLog(session, 'PLATFORM_CONTROL_TOGGLED', 'platformConfig', key, `Set "${key}" to ${value ? 'ENABLED' : 'DISABLED'}.`);
        showToast(`Control "${key}" ${value ? 'enabled' : 'disabled'}.`, 'success');
      } catch (err) {
        console.error('Toggle platform control failed:', err);
        showToast('Failed to save platform control.', 'error');
      }
    },
    [session, showToast, state.controls, writeAuditLog],
  );

  const updateCommissionConfig = useCallback(
    async (updates: Partial<CommissionConfig>, summary: string) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      const nextVersion = `v1.${state.commission.history.length + 1}`;
      const nextCommission: CommissionConfig = {
        ...state.commission,
        ...updates,
        ruleVersion: updates.ruleVersion || nextVersion,
        history: [
          {
            id: `comm_hist_${Date.now()}`,
            version: updates.ruleVersion || nextVersion,
            summary,
            changedBy: session.email || PRIMARY_ADMIN_EMAIL,
            changedAt: nowIso,
          },
          ...state.commission.history,
        ],
      };
      const nextControls = mergeControls(state.controls, {
        commissionEnabled: nextCommission.enabled,
        platformFeesEnabled: nextCommission.customerPlatformFee > 0 || nextCommission.sellerListingFee > 0,
      });

      try {
        await Promise.all([
          setDoc(doc(db, 'platformConfig', 'commission'), {
            configKey: 'commission',
            payload: nextCommission,
            updatedBy: session.uid,
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'platformConfig', 'controls'), {
            configKey: 'controls',
            payload: nextControls,
            updatedBy: session.uid,
            updatedAt: serverTimestamp(),
          }),
        ]);
        setState((prev) => ({ ...prev, commission: nextCommission, controls: nextControls }));
        await writeAuditLog(session, 'COMMISSION_UPDATED', 'platformConfig', 'commission', summary);
        showToast('Commission settings saved. Existing orders keep their original snapshot.', 'success');
      } catch (err) {
        console.error('Commission update failed:', err);
        showToast('Failed to save commission settings.', 'error');
      }
    },
    [session, showToast, state.commission, state.controls, writeAuditLog],
  );

  const addCommissionOverride = useCallback(
    async (override: Omit<CommissionRuleOverride, 'id'>) => {
      if (!session.adminVerifiedByServer) return;
      const id = `ov_${Date.now()}`;
      const nextCommission: CommissionConfig = {
        ...state.commission,
        overrides: [{ ...override, id }, ...state.commission.overrides],
      };
      try {
        await setDoc(doc(db, 'platformConfig', 'commission'), {
          configKey: 'commission',
          payload: nextCommission,
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, commission: nextCommission }));
        await writeAuditLog(session, 'COMMISSION_OVERRIDE_ADDED', 'commission', id, `Added ${override.scope} commission override for ${override.targetLabel}.`);
        showToast('Commission override added.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to add commission override.', 'error');
      }
    },
    [session, showToast, state.commission, writeAuditLog],
  );

  const removeCommissionOverride = useCallback(
    async (overrideId: string) => {
      if (!session.adminVerifiedByServer) return;
      const nextCommission: CommissionConfig = {
        ...state.commission,
        overrides: state.commission.overrides.filter((o) => o.id !== overrideId),
      };
      try {
        await setDoc(doc(db, 'platformConfig', 'commission'), {
          configKey: 'commission',
          payload: nextCommission,
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, commission: nextCommission }));
        await writeAuditLog(session, 'COMMISSION_OVERRIDE_REMOVED', 'commission', overrideId, `Removed commission override ${overrideId}.`);
        showToast('Commission override removed.', 'info');
      } catch (err) {
        console.error(err);
        showToast('Failed to remove commission override.', 'error');
      }
    },
    [session, showToast, state.commission, writeAuditLog],
  );

  const upsertCategory = useCallback(
    async (cat: Partial<ServiceCategory> & { name: string; description: string }) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      const existing = cat.id ? state.categories.find((c) => c.id === cat.id) : undefined;
      const id = existing ? existing.id : `cat_${Date.now()}`;
      const record: ServiceCategory = existing
        ? {
            ...existing,
            ...cat,
            slug: slugifyCategory(cat.name),
            updatedAt: nowIso,
          }
        : {
            id,
            name: cat.name.trim(),
            slug: slugifyCategory(cat.name),
            description: cat.description.trim(),
            icon: cat.icon || 'layers',
            coverUrl: cat.coverUrl || ASSET_IMAGES.channelBanner,
            displayOrder: cat.displayOrder ?? state.categories.length + 1,
            isEnabled: cat.isEnabled ?? true,
            isArchived: false,
            subcategories: cat.subcategories ?? [],
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      try {
        const { id: _id, ...docData } = record;
        if (existing) {
          await setDoc(doc(db, 'categories', id), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'categories', id), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setState((prev) => ({
          ...prev,
          categories: existing
            ? prev.categories.map((c) => (c.id === id ? record : c))
            : [...prev.categories, record],
        }));
        await writeAuditLog(session, existing ? 'CATEGORY_UPDATED' : 'CATEGORY_CREATED', 'categories', id, `${existing ? 'Updated' : 'Created'} category "${record.name}".`);
        showToast(`Category "${record.name}" saved.`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to save category.', 'error');
      }
    },
    [session, showToast, state.categories, writeAuditLog],
  );

  const toggleCategoryState = useCallback(
    async (categoryId: string, field: 'isEnabled' | 'isArchived') => {
      if (!session.adminVerifiedByServer) return;
      const target = state.categories.find((c) => c.id === categoryId);
      if (!target) return;
      const nextVal = !target[field];
      try {
        await setDoc(
          doc(db, 'categories', categoryId),
          {
            name: target.name,
            slug: target.slug,
            description: target.description,
            icon: target.icon,
            coverUrl: target.coverUrl,
            displayOrder: target.displayOrder,
            isEnabled: field === 'isEnabled' ? nextVal : target.isEnabled,
            isArchived: field === 'isArchived' ? nextVal : target.isArchived,
            subcategories: target.subcategories,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === categoryId ? { ...c, [field]: nextVal, updatedAt: new Date().toISOString() } : c,
          ),
        }));
        await writeAuditLog(session, 'CATEGORY_STATE_CHANGED', 'categories', categoryId, `Set "${target.name}" ${field} to ${String(nextVal)}.`);
        showToast('Category updated.', 'info');
      } catch (err) {
        console.error(err);
        showToast('Failed to update category.', 'error');
      }
    },
    [session, showToast, state.categories, writeAuditLog],
  );

  const toggleSellerVerification = useCallback(
    async (sellerId: string) => {
      if (!session.adminVerifiedByServer) return;
      const target = state.sellers.find((s) => s.sellerId === sellerId);
      if (!target) return;
      const nextVerified = !target.isVerified;
      try {
        await updateDoc(doc(db, 'sellerProfiles', sellerId), {
          isVerified: nextVerified,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', sellerId), {
          isVerified: nextVerified,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);

        setState((prev) => ({
          ...prev,
          sellers: prev.sellers.map((s) =>
            s.sellerId === sellerId ? { ...s, isVerified: nextVerified } : s,
          ),
          services: prev.services.map((svc) =>
            svc.sellerId === sellerId ? { ...svc, sellerVerified: nextVerified } : svc,
          ),
          users: prev.users.map((u) =>
            u.uid === sellerId ? { ...u, isVerified: nextVerified } : u,
          ),
        }));
        await writeAuditLog(session, 'SELLER_VERIFICATION_CHANGED', 'sellerProfiles', sellerId, `${nextVerified ? 'Verified' : 'Revoked verification for'} ${target.displayName}.`);
        showToast('Seller verification status updated.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to update seller verification.', 'error');
      }
    },
    [session, showToast, state.sellers, writeAuditLog],
  );

  const updateUserAdminAction = useCallback(
    async (userId: string, updates: { isSuspended?: boolean; role?: Exclude<UserRole, 'guest'> }) => {
      if (!session.adminVerifiedByServer) return;
      const target = state.users.find((u) => u.uid === userId);
      if (!target) return;
      try {
        await updateDoc(doc(db, 'users', userId), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.uid === userId ? { ...u, ...updates, updatedAt: new Date().toISOString() } : u,
          ),
        }));
        await writeAuditLog(session, 'USER_ACCOUNT_MODIFIED', 'users', userId, `Updated user ${target.email}: ${JSON.stringify(updates)}`);
        showToast('User account updated.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to update user account.', 'error');
      }
    },
    [session, showToast, state.users, writeAuditLog],
  );

  const toggleServiceFeatured = useCallback(
    async (serviceId: string, badge = 'Featured') => {
      if (!session.adminVerifiedByServer) return;
      const target = state.services.find((s) => s.id === serviceId);
      if (!target) return;
      const nextFeatured = !target.isFeatured;
      try {
        await updateDoc(doc(db, 'services', serviceId), {
          isFeatured: nextFeatured,
          featuredBadge: nextFeatured ? badge : '',
          featuredOrder: nextFeatured ? 1 : 99,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) =>
            s.id === serviceId
              ? {
                  ...s,
                  isFeatured: nextFeatured,
                  featuredBadge: nextFeatured ? badge : '',
                  featuredOrder: nextFeatured ? 1 : 99,
                }
              : s,
          ),
        }));
        await writeAuditLog(session, 'FEATURED_LISTING_UPDATED', 'services', serviceId, `${nextFeatured ? 'Featured' : 'Unfeatured'} "${target.title}".`);
        showToast('Featured listing state updated.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to update featured status.', 'error');
      }
    },
    [session, showToast, state.services, writeAuditLog],
  );

  const moderateServiceStatus = useCallback(
    async (serviceId: string, status: 'published' | 'paused' | 'archived') => {
      if (!session.adminVerifiedByServer) return;
      const target = state.services.find((s) => s.id === serviceId);
      if (!target) return;
      try {
        await updateDoc(doc(db, 'services', serviceId), {
          status,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === serviceId ? { ...s, status } : s)),
        }));
        await writeAuditLog(session, 'SERVICE_MODERATED', 'services', serviceId, `Set "${target.title}" to ${status}.`);
        showToast(`Service status set to ${status}.`, 'info');
      } catch (err) {
        console.error(err);
        showToast('Failed to moderate service.', 'error');
      }
    },
    [session, showToast, state.services, writeAuditLog],
  );

  const toggleReviewHidden = useCallback(
    async (reviewId: string) => {
      if (!session.adminVerifiedByServer) return;
      const target = state.reviews.find((r) => r.id === reviewId);
      if (!target) return;
      const nextHidden = !target.isHidden;
      try {
        await updateDoc(doc(db, 'reviews', reviewId), { isHidden: nextHidden });
        setState((prev) => ({
          ...prev,
          reviews: prev.reviews.map((r) => (r.id === reviewId ? { ...r, isHidden: nextHidden } : r)),
        }));
        await writeAuditLog(session, 'REVIEW_MODERATED', 'reviews', reviewId, `Review ${reviewId} visibility toggled.`);
        showToast('Review visibility updated.', 'info');
      } catch (err) {
        console.error(err);
        showToast('Failed to moderate review.', 'error');
      }
    },
    [session, showToast, state.reviews, writeAuditLog],
  );

  const publishAnnouncement = useCallback(
    async (draft: {
      id?: string;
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
    }) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      const existing = draft.id ? state.announcements.find((a) => a.id === draft.id) : undefined;
      const id = existing ? existing.id : `ann_${Date.now()}`;
      const record: PlatformAnnouncement = {
        id,
        title: draft.title.trim(),
        message: draft.message.trim(),
        type: draft.type,
        audience: draft.audience,
        status: draft.status,
        isPinned: draft.isPinned,
        showOnHomepage: draft.showOnHomepage,
        showInDashboard: draft.showInDashboard,
        scheduledFor: draft.scheduledFor || nowIso,
        expiresAt: draft.expiresAt || '',
        createdBy: session.email || PRIMARY_ADMIN_EMAIL,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      try {
        const { id: _id, ...docData } = record;
        await setDoc(doc(db, 'announcements', id), {
          ...docData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          announcements: existing
            ? prev.announcements.map((a) => (a.id === id ? record : a))
            : [record, ...prev.announcements],
        }));
        await writeAuditLog(session, 'ANNOUNCEMENT_PUBLISHED', 'announcements', id, `${draft.status.toUpperCase()}: "${record.title}".`);
        showToast(`Announcement "${record.title}" saved.`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to publish announcement.', 'error');
      }
    },
    [session, showToast, state.announcements, writeAuditLog],
  );

  const sendBroadcastNotification = useCallback(
    async (draft: {
      title: string;
      message: string;
      type: string;
      priority: 'normal' | 'high' | 'urgent';
      audience: TargetAudience;
      actionUrl: string;
    }) => {
      if (!session.adminVerifiedByServer) return;
      const nowIso = new Date().toISOString();
      const id = `notif_${Date.now()}`;
      const recipientCount = estimateBroadcastRecipients(state.users, draft.audience);
      const record: AppNotification = {
        id,
        userId: 'broadcast',
        audience: draft.audience,
        title: draft.title.trim(),
        message: draft.message.trim(),
        type: draft.type,
        priority: draft.priority,
        isRead: false,
        actionUrl: draft.actionUrl.trim() || '/explore',
        sentBy: session.email || PRIMARY_ADMIN_EMAIL,
        recipientCount,
        createdAt: nowIso,
      };
      try {
        const { id: _id, ...docData } = record;
        await setDoc(doc(db, 'notifications', id), {
          ...docData,
          createdAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, notifications: [record, ...prev.notifications] }));
        await writeAuditLog(session, 'NOTIFICATION_BROADCAST', 'notifications', id, `Sent "${record.title}" to ${draft.audience} (${recipientCount} users).`);
        showToast(`Notification sent to ${draft.audience}.`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to send notification.', 'error');
      }
    },
    [session, showToast, state.users, writeAuditLog],
  );

  const upsertMembershipPlan = useCallback(
    async (plan: Omit<MembershipPlan, 'id'> & { id?: string }) => {
      if (!session.adminVerifiedByServer) return;
      const id = plan.id ?? `mem_${Date.now()}`;
      const exists = state.memberships.some((m) => m.id === id);
      const nextList = exists
        ? state.memberships.map((m) => (m.id === id ? { ...plan, id } : m))
        : [{ ...plan, id }, ...state.memberships];
      try {
        await setDoc(doc(db, 'platformConfig', 'memberships'), {
          configKey: 'memberships',
          payload: { items: nextList },
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, memberships: nextList }));
        await writeAuditLog(session, 'MEMBERSHIP_PLAN_UPDATED', 'platformConfig', id, `Saved future membership plan "${plan.name}".`);
        showToast(`Membership plan "${plan.name}" saved.`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to save membership plan.', 'error');
      }
    },
    [session, showToast, state.memberships, writeAuditLog],
  );

  const upsertAdSlot = useCallback(
    async (ad: Omit<AdvertisementSlot, 'id'> & { id?: string }) => {
      if (!session.adminVerifiedByServer) return;
      const id = ad.id ?? `ad_${Date.now()}`;
      const exists = state.ads.some((a) => a.id === id);
      const nextList = exists
        ? state.ads.map((a) => (a.id === id ? { ...ad, id } : a))
        : [{ ...ad, id }, ...state.ads];
      try {
        await setDoc(doc(db, 'platformConfig', 'ads'), {
          configKey: 'ads',
          payload: { items: nextList },
          updatedBy: session.uid,
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({ ...prev, ads: nextList }));
        await writeAuditLog(session, 'ADVERTISEMENT_SLOT_UPDATED', 'platformConfig', id, `Saved ad slot "${ad.title}".`);
        showToast(`Advertisement slot "${ad.title}" saved.`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to save ad slot.', 'error');
      }
    },
    [session, showToast, state.ads, writeAuditLog],
  );

  const analytics = useMemo(
    () =>
      computeRealPlatformAnalytics({
        users: state.users,
        services: state.services,
        orders: state.orders,
        reviews: state.reviews,
      }),
    [state.orders, state.reviews, state.services, state.users],
  );

  const value = useMemo<MarketplaceContextValue>(
    () => ({
      state,
      analytics,
      session,
      authReady,
      dataLoading,
      dataError,
      permissionDenied,
      cloudSynced,
      toast,
      clearToast,
      showToast,
      refreshData,
      signInWithGoogle,
      logout,
      seedCatalogToFirestore,
      toggleSavedService,
      placeOrder,
      updateOrderStatus,
      updatePaymentArrangement,
      sendOrderMessage,
      submitReview,
      openDispute,
      resolveDispute,
      createOrUpdateService,
      uploadPortfolioSamples,
      updatePortfolioSample,
      deletePortfolioSample,
      updateSellerProfile,
      createSupportTicket,
      replySupportTicket,
      markNotificationRead,
      updateWebsiteSettings,
      togglePlatformControl,
      updateCommissionConfig,
      addCommissionOverride,
      removeCommissionOverride,
      upsertCategory,
      toggleCategoryState,
      toggleSellerVerification,
      updateUserAdminAction,
      toggleServiceFeatured,
      moderateServiceStatus,
      toggleReviewHidden,
      publishAnnouncement,
      sendBroadcastNotification,
      upsertMembershipPlan,
      upsertAdSlot,
    }),
    [
      state,
      analytics,
      session,
      authReady,
      dataLoading,
      dataError,
      permissionDenied,
      cloudSynced,
      toast,
      clearToast,
      showToast,
      refreshData,
      signInWithGoogle,
      logout,
      seedCatalogToFirestore,
      toggleSavedService,
      placeOrder,
      updateOrderStatus,
      updatePaymentArrangement,
      sendOrderMessage,
      submitReview,
      openDispute,
      resolveDispute,
      createOrUpdateService,
      uploadPortfolioSamples,
      updatePortfolioSample,
      deletePortfolioSample,
      updateSellerProfile,
      createSupportTicket,
      replySupportTicket,
      markNotificationRead,
      updateWebsiteSettings,
      togglePlatformControl,
      updateCommissionConfig,
      addCommissionOverride,
      removeCommissionOverride,
      upsertCategory,
      toggleCategoryState,
      toggleSellerVerification,
      updateUserAdminAction,
      toggleServiceFeatured,
      moderateServiceStatus,
      toggleReviewHidden,
      publishAnnouncement,
      sendBroadcastNotification,
      upsertMembershipPlan,
      upsertAdSlot,
    ],
  );

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
}
