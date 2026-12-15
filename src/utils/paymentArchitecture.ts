import type { CommissionConfig, CommissionSnapshot, PlatformControls } from '../types/marketplace';
import { calculateCommissionSnapshot } from './marketplaceEngine';

export type FuturePaymentMethod = 'upi_intent' | 'provider_qr' | 'payment_gateway';

export type VerifiedTransactionStatus =
  | 'initiated'
  | 'pending_provider_verification'
  | 'verified'
  | 'failed'
  | 'refunded';

export interface VerifiedPaymentRecord {
  id: string;
  idempotencyKey: string;
  orderId: string;
  customerId: string;
  sellerId: string;
  method: FuturePaymentMethod;
  providerReferenceId: string;
  amount: number;
  currency: 'INR' | 'USD';
  status: VerifiedTransactionStatus;
  verifiedViaServerWebhook: boolean;
  commissionSnapshot: CommissionSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  transactionId: string;
  orderId: string;
  providerRefundId: string;
  amount: number;
  reason: string;
  status: 'requested' | 'provider_processing' | 'refunded' | 'rejected';
  createdAt: string;
}

export interface SellerSettlementRecord {
  id: string;
  orderId: string;
  sellerId: string;
  grossAmount: number;
  platformCommission: number;
  netPayableAmount: number;
  providerTransferId: string;
  status: 'scheduled' | 'settled' | 'reversed';
  createdAt: string;
}

export const PAYMENT_SECURITY_POLICIES = [
  'Payment provider API keys, webhook signing secrets, and merchant credentials must live exclusively in server-side secret storage and never in frontend code.',
  'Customer-uploaded screenshots are never accepted as proof of payment.',
  'All payment statuses must be verified server-side via authenticated provider APIs or cryptographically signed webhooks.',
  'Every payment attempt requires a deterministic idempotency key to prevent duplicate charges or double settlement.',
  'FRAGZIVO never implements fake escrow or holds customer funds inside a personal account.',
] as const;

export function buildPaymentIdempotencyKey(orderId: string, customerId: string, attemptNumber = 1): string {
  return `fzv_pay_${orderId}_${customerId}_v${Math.max(1, Math.floor(attemptNumber))}`;
}

/**
 * Future payment initiation guard.
 * Strictly blocks any transaction creation while paymentsEnabled is false (Phase 1 Free Launch).
 */
export function prepareFuturePaymentIntent(
  params: {
    orderId: string;
    customerId: string;
    sellerId: string;
    amount: number;
    currency: 'INR' | 'USD';
    method: FuturePaymentMethod;
    serviceId?: string;
    categoryId?: string;
  },
  controls: PlatformControls,
  commissionConfig: CommissionConfig,
): { ok: false; error: string } | { ok: true; draft: VerifiedPaymentRecord } {
  if (!controls.paymentsEnabled) {
    return {
      ok: false,
      error: 'Payments are disabled during Phase 1 Free Launch. No payment transaction or financial record may be created.',
    };
  }

  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return { ok: false, error: 'Payment amount must be greater than zero.' };
  }

  const nowIso = new Date().toISOString();
  const snapshot = calculateCommissionSnapshot(
    {
      servicePrice: params.amount,
      serviceId: params.serviceId,
      sellerId: params.sellerId,
      categoryId: params.categoryId,
      nowIso,
    },
    commissionConfig,
  );

  return {
    ok: true,
    draft: {
      id: `tx_pending_${Date.now()}`,
      idempotencyKey: buildPaymentIdempotencyKey(params.orderId, params.customerId, 1),
      orderId: params.orderId,
      customerId: params.customerId,
      sellerId: params.sellerId,
      method: params.method,
      providerReferenceId: '',
      amount: params.amount,
      currency: params.currency,
      status: 'pending_provider_verification',
      verifiedViaServerWebhook: false,
      commissionSnapshot: snapshot,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}
