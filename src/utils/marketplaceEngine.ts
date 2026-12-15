import type {
  CommissionConfig,
  CommissionSnapshot,
  OptionalAdditionalService,
  OrderStatus,
  PlatformControls,
  PricingType,
  ServiceListing,
  TargetAudience,
  UserAccount,
} from '../types/marketplace';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  SERVICE_TITLE_MIN: 8,
  SERVICE_TITLE_MAX: 120,
  SERVICE_DESC_MIN: 20,
  SERVICE_DESC_MAX: 2500,
  PACKAGE_DESC_MIN: 10,
  PACKAGE_DESC_MAX: 1000,
  ORDER_REQ_MIN: 10,
  ORDER_REQ_MAX: 3000,
  MESSAGE_MAX: 2000,
  ANNOUNCEMENT_TITLE_MIN: 3,
  ANNOUNCEMENT_TITLE_MAX: 140,
  ANNOUNCEMENT_MSG_MIN: 5,
  ANNOUNCEMENT_MSG_MAX: 1500,
  CATEGORY_NAME_MIN: 2,
  CATEGORY_NAME_MAX: 80,
  PORTFOLIO_TITLE_MIN: 3,
  PORTFOLIO_TITLE_MAX: 120,
  PORTFOLIO_DESC_MIN: 5,
  PORTFOLIO_DESC_MAX: 600,
} as const;

export const PORTFOLIO_UPLOAD_LIMITS = {
  MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
} as const;

export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'completed',
  'cancelled',
  'rejected',
]);

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['in_progress', 'cancelled', 'disputed'],
  rejected: [],
  in_progress: ['work_submitted', 'cancelled', 'disputed'],
  work_submitted: ['completed', 'revision_requested', 'disputed'],
  revision_requested: ['work_submitted', 'disputed', 'cancelled'],
  completed: [],
  cancelled: [],
  disputed: ['completed', 'cancelled', 'in_progress'],
};

/**
 * Returns true while all monetization features are turned OFF (Phase 1 free launch).
 */
export function isMonetizationDisabled(controls: PlatformControls): boolean {
  return (
    !controls.paymentsEnabled &&
    !controls.commissionEnabled &&
    !controls.membershipsEnabled &&
    !controls.featuredListingsEnabled &&
    !controls.advertisementsEnabled &&
    !controls.platformFeesEnabled
  );
}

/**
 * Controls whether any prices, currency symbols, or earnings UI may appear on public/customer/seller screens.
 * Strictly FALSE while paymentsEnabled is disabled.
 */
export function isPublicPricingVisible(controls: PlatformControls): boolean {
  return Boolean(controls.paymentsEnabled);
}

export function isValidEntityId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    id.length <= 128 &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function generateOrderCode(sequence: number, date = new Date()): string {
  const year = date.getUTCFullYear().toString().slice(-2);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const seq = String(Math.max(1, sequence)).padStart(4, '0');
  return `FZV-${year}${month}-${seq}`;
}

export function canTransitionOrderStatus(
  current: OrderStatus,
  next: OrderStatus,
  actorRole: 'customer' | 'seller' | 'super_admin',
  revisionsUsed = 0,
  revisionLimit = 0,
): { allowed: boolean; reason?: string } {
  if (current === next) {
    return { allowed: false, reason: 'Order is already in this status.' };
  }

  if (TERMINAL_ORDER_STATUSES.has(current) && actorRole !== 'super_admin') {
    return {
      allowed: false,
      reason: `Orders in "${current}" state are locked and cannot be modified.`,
    };
  }

  const validTargets = ALLOWED_ORDER_TRANSITIONS[current] ?? [];
  if (!validTargets.includes(next)) {
    return {
      allowed: false,
      reason: `Cannot transition order from "${current}" to "${next}".`,
    };
  }

  if (next === 'revision_requested') {
    if (actorRole !== 'customer' && actorRole !== 'super_admin') {
      return { allowed: false, reason: 'Only the customer can request a revision.' };
    }
    if (revisionsUsed >= revisionLimit) {
      return {
        allowed: false,
        reason: `Revision limit (${revisionLimit}) has been reached for this order.`,
      };
    }
  }

  if (
    (next === 'accepted' || next === 'rejected' || next === 'in_progress' || next === 'work_submitted') &&
    actorRole === 'customer'
  ) {
    return { allowed: false, reason: 'Only the seller or admin can perform this fulfillment step.' };
  }

  if (next === 'completed' && actorRole === 'seller') {
    return { allowed: false, reason: 'Only the customer or admin can accept and complete delivery.' };
  }

  return { allowed: true };
}

/**
 * Pure Commission Calculation Engine.
 * Precedence: service override > seller override > category override > default rule.
 * Returns 0% / 0 fee when commission is disabled (Phase 1 launch default).
 */
export function calculateCommissionSnapshot(
  params: {
    servicePrice: number;
    serviceId?: string;
    sellerId?: string;
    categoryId?: string;
    nowIso?: string;
  },
  config: CommissionConfig,
): CommissionSnapshot {
  const safePrice = Math.max(0, Math.round(params.servicePrice * 100) / 100);
  const capturedAt = params.nowIso ?? new Date().toISOString();

  if (!config.enabled) {
    return {
      commissionEnabled: false,
      ruleVersion: config.ruleVersion,
      appliedScope: 'disabled',
      mode: 'percentage',
      rateOrAmount: 0,
      servicePrice: safePrice,
      platformCommission: 0,
      customerPlatformFee: 0,
      sellerShareBeforeExternalFees: safePrice,
      capturedAt,
    };
  }

  const activeOverrides = config.overrides.filter((o) => o.active);
  const serviceOverride = params.serviceId
    ? activeOverrides.find((o) => o.scope === 'service' && o.targetId === params.serviceId)
    : undefined;
  const sellerOverride = params.sellerId
    ? activeOverrides.find((o) => o.scope === 'seller' && o.targetId === params.sellerId)
    : undefined;
  const categoryOverride = params.categoryId
    ? activeOverrides.find((o) => o.scope === 'category' && o.targetId === params.categoryId)
    : undefined;

  const matched = serviceOverride ?? sellerOverride ?? categoryOverride;

  const appliedScope: CommissionSnapshot['appliedScope'] = matched
    ? matched.scope
    : 'default';
  const mode = matched ? matched.mode : config.defaultMode;
  const rateOrAmount = matched
    ? Math.max(0, matched.value)
    : mode === 'percentage'
      ? Math.max(0, Math.min(100, config.defaultRatePercent))
      : Math.max(0, config.defaultFixedFee);

  const rawCommission =
    mode === 'percentage' ? (safePrice * rateOrAmount) / 100 : rateOrAmount;
  const platformCommission = Math.min(
    safePrice,
    Math.round(rawCommission * 100) / 100,
  );
  const sellerShareBeforeExternalFees = Math.max(
    0,
    Math.round((safePrice - platformCommission) * 100) / 100,
  );

  return {
    commissionEnabled: true,
    ruleVersion: config.ruleVersion,
    appliedScope,
    mode,
    rateOrAmount,
    servicePrice: safePrice,
    platformCommission,
    customerPlatformFee: Math.max(0, Math.round(config.customerPlatformFee * 100) / 100),
    sellerShareBeforeExternalFees,
    capturedAt,
  };
}

export interface ServiceFilterParams {
  query?: string;
  categoryId?: string;
  verifiedOnly?: boolean;
  maxPrice?: number | null;
  sortBy?: 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'delivery';
}

export function filterAndSortServices(
  services: ServiceListing[],
  filters: ServiceFilterParams,
): ServiceListing[] {
  const q = (filters.query ?? '').trim().toLowerCase();

  const filtered = services.filter((svc) => {
    if (svc.status !== 'published') return false;
    if (filters.categoryId && filters.categoryId !== 'all' && svc.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.verifiedOnly && !svc.sellerVerified) {
      return false;
    }
    if (typeof filters.maxPrice === 'number' && filters.maxPrice > 0 && svc.price > filters.maxPrice) {
      return false;
    }
    if (q) {
      const hay = `${svc.title} ${svc.description} ${svc.packageDescription} ${svc.categoryName} ${svc.sellerName} ${svc.deliverables.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy ?? 'featured';
  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'rating':
        return b.ratingAverage - a.ratingAverage || b.reviewCount - a.reviewCount;
      case 'delivery':
        return a.deliveryDays - b.deliveryDays;
      case 'featured':
      default:
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return a.featuredOrder - b.featuredOrder || b.orderCount - a.orderCount;
    }
  });
}

export function validateServiceDraft(draft: {
  title: string;
  description: string;
  categoryId: string;
  pricingType?: PricingType;
  basePrice?: number;
  price?: number;
  deliveryDays: number;
  revisionCount?: number;
  revisionLimit?: number;
  packageDescription?: string;
  optionalAdditionalServices?: OptionalAdditionalService[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const title = draft.title.trim();
  const description = draft.description.trim();
  const pricingType = draft.pricingType ?? 'fixed';
  const effectivePrice = draft.basePrice ?? draft.price ?? 0;
  const effectiveRevisions = draft.revisionCount ?? draft.revisionLimit ?? 0;
  const packageDesc = (draft.packageDescription ?? draft.description).trim();

  if (title.length < BLUEPRINT_LIMITS.SERVICE_TITLE_MIN) {
    errors.push(`Title must be at least ${BLUEPRINT_LIMITS.SERVICE_TITLE_MIN} characters.`);
  }
  if (title.length > BLUEPRINT_LIMITS.SERVICE_TITLE_MAX) {
    errors.push(`Title must not exceed ${BLUEPRINT_LIMITS.SERVICE_TITLE_MAX} characters.`);
  }
  if (description.length < BLUEPRINT_LIMITS.SERVICE_DESC_MIN) {
    errors.push(`Description must be at least ${BLUEPRINT_LIMITS.SERVICE_DESC_MIN} characters.`);
  }
  if (description.length > BLUEPRINT_LIMITS.SERVICE_DESC_MAX) {
    errors.push(`Description must not exceed ${BLUEPRINT_LIMITS.SERVICE_DESC_MAX} characters.`);
  }
  if (!draft.categoryId) {
    errors.push('Please select a service category.');
  }
  if (pricingType !== 'fixed' && pricingType !== 'starting_from') {
    errors.push('Pricing type must be Fixed Price or Starting From.');
  }
  if (!Number.isFinite(effectivePrice) || effectivePrice < 0 || effectivePrice > 500000) {
    errors.push('Base price must be between 0 and 500,000.');
  }
  if (!Number.isInteger(draft.deliveryDays) || draft.deliveryDays < 1 || draft.deliveryDays > 90) {
    errors.push('Delivery time must be between 1 and 90 days.');
  }
  if (!Number.isInteger(effectiveRevisions) || effectiveRevisions < 0 || effectiveRevisions > 20) {
    errors.push('Revision count must be between 0 and 20.');
  }
  if (packageDesc.length < BLUEPRINT_LIMITS.PACKAGE_DESC_MIN) {
    errors.push(`Package description must be at least ${BLUEPRINT_LIMITS.PACKAGE_DESC_MIN} characters.`);
  }
  if (packageDesc.length > BLUEPRINT_LIMITS.PACKAGE_DESC_MAX) {
    errors.push(`Package description must not exceed ${BLUEPRINT_LIMITS.PACKAGE_DESC_MAX} characters.`);
  }
  if (draft.optionalAdditionalServices) {
    if (draft.optionalAdditionalServices.length > 10) {
      errors.push('You can add at most 10 optional additional services.');
    }
    draft.optionalAdditionalServices.forEach((addon, idx) => {
      if (!addon.title.trim() || addon.title.trim().length < 2) {
        errors.push(`Add-on #${idx + 1} needs a title.`);
      }
      if (!Number.isFinite(addon.extraPrice) || addon.extraPrice < 0 || addon.extraPrice > 500000) {
        errors.push(`Add-on #${idx + 1} extra price must be between 0 and 500,000.`);
      }
      if (!Number.isInteger(addon.extraDays) || addon.extraDays < 0 || addon.extraDays > 30) {
        errors.push(`Add-on #${idx + 1} extra days must be between 0 and 30.`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

export function validatePortfolioFile(file: {
  name?: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const allowed: readonly string[] = PORTFOLIO_UPLOAD_LIMITS.ALLOWED_MIME_TYPES;
  if (!allowed.includes(file.type)) {
    return {
      valid: false,
      error: `${file.name ? `"${file.name}" ` : ''}Unsupported file type. Upload JPEG, PNG, or WebP images only.`,
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: 'Selected image file appears to be empty.' };
  }
  if (file.size > PORTFOLIO_UPLOAD_LIMITS.MAX_BYTES) {
    return {
      valid: false,
      error: `${file.name ? `"${file.name}" ` : ''}Exceeds the 5 MB upload limit.`,
    };
  }
  return { valid: true };
}

export function validatePortfolioMetadata(input: {
  title: string;
  description: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const title = input.title.trim();
  const desc = input.description.trim();
  if (title.length < BLUEPRINT_LIMITS.PORTFOLIO_TITLE_MIN) {
    errors.push(`Sample title must be at least ${BLUEPRINT_LIMITS.PORTFOLIO_TITLE_MIN} characters.`);
  }
  if (title.length > BLUEPRINT_LIMITS.PORTFOLIO_TITLE_MAX) {
    errors.push(`Sample title must not exceed ${BLUEPRINT_LIMITS.PORTFOLIO_TITLE_MAX} characters.`);
  }
  if (desc.length < BLUEPRINT_LIMITS.PORTFOLIO_DESC_MIN) {
    errors.push(`Sample description must be at least ${BLUEPRINT_LIMITS.PORTFOLIO_DESC_MIN} characters.`);
  }
  if (desc.length > BLUEPRINT_LIMITS.PORTFOLIO_DESC_MAX) {
    errors.push(`Sample description must not exceed ${BLUEPRINT_LIMITS.PORTFOLIO_DESC_MAX} characters.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateOrderSubmission(input: {
  requirements: string;
  agreedTerms: boolean;
  paymentsEnabled?: boolean;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const req = input.requirements.trim();
  if (req.length < BLUEPRINT_LIMITS.ORDER_REQ_MIN) {
    errors.push(`Project requirements must be at least ${BLUEPRINT_LIMITS.ORDER_REQ_MIN} characters.`);
  }
  if (req.length > BLUEPRINT_LIMITS.ORDER_REQ_MAX) {
    errors.push(`Project requirements must not exceed ${BLUEPRINT_LIMITS.ORDER_REQ_MAX} characters.`);
  }
  if (!input.agreedTerms) {
    errors.push(
      input.paymentsEnabled
        ? 'You must confirm the order terms before submitting.'
        : 'Please confirm your project requirements and delivery scope before submitting your free order request.',
    );
  }
  return { valid: errors.length === 0, errors };
}

export function estimateBroadcastRecipients(
  users: UserAccount[],
  audience: TargetAudience,
  selectedCount = 1,
): number {
  const active = users.filter((u) => !u.isSuspended);
  switch (audience) {
    case 'all':
      return active.length;
    case 'customers':
      return active.filter((u) => u.role === 'customer').length;
    case 'sellers':
      return active.filter((u) => u.role === 'seller').length;
    case 'verified_sellers':
      return active.filter((u) => u.role === 'seller' && u.isVerified).length;
    case 'selected':
      return Math.max(1, selectedCount);
    default:
      return 0;
  }
}

export function formatCurrency(amount: number, currency: 'INR' | 'USD' = 'INR'): string {
  if (currency === 'USD') {
    return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  }
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
