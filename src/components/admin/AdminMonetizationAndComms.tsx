import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import type { AnnouncementType, TargetAudience } from '../../types/marketplace';
import {
  calculateCommissionSnapshot,
  estimateBroadcastRecipients,
  formatCurrency,
} from '../../utils/marketplaceEngine';
import { PAYMENT_SECURITY_POLICIES } from '../../utils/paymentArchitecture';

export type AdminGrowthSection =
  | 'commission'
  | 'payments'
  | 'memberships'
  | 'ads'
  | 'announcements'
  | 'notifications';

export function AdminMonetizationAndComms({ section }: { section: AdminGrowthSection }) {
  const {
    state,
    togglePlatformControl,
    updateCommissionConfig,
    addCommissionOverride,
    removeCommissionOverride,
    publishAnnouncement,
    sendBroadcastNotification,
    upsertMembershipPlan,
    upsertAdSlot,
  } = useMarketplace();

  // Commission state & simulator (Admin-only future configuration)
  const [commEnabled, setCommEnabled] = useState(
    state.controls.commissionEnabled && state.commission.enabled,
  );
  const [defaultMode, setDefaultMode] = useState<'percentage' | 'fixed'>(state.commission.defaultMode);
  const [defaultRate, setDefaultRate] = useState(String(state.commission.defaultRatePercent));
  const [defaultFixed, setDefaultFixed] = useState(String(state.commission.defaultFixedFee));
  const [customerFee, setCustomerFee] = useState(String(state.commission.customerPlatformFee));
  const [listingFee, setListingFee] = useState(String(state.commission.sellerListingFee));
  const [effectiveDate, setEffectiveDate] = useState(state.commission.scheduledEffectiveDate || '2027-01-15');
  const [simPrice, setSimPrice] = useState('500');
  const [simRate, setSimRate] = useState('10');

  // Override rule form
  const [ovScope, setOvScope] = useState<'category' | 'seller' | 'service'>('category');
  const [ovTargetId, setOvTargetId] = useState(state.categories[0]?.id ?? 'cat_ff_thumbnails');
  const [ovMode, setOvMode] = useState<'percentage' | 'fixed'>('percentage');
  const [ovValue, setOvValue] = useState('8');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annType, setAnnType] = useState<AnnouncementType>('general');
  const [annAudience, setAnnAudience] = useState<TargetAudience>('all');
  const [annHomepage, setAnnHomepage] = useState(true);
  const [annDashboard, setAnnDashboard] = useState(true);
  const [annPinned, setAnnPinned] = useState(false);

  // Notification Broadcast form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifAudience, setNotifAudience] = useState<TargetAudience>('all');
  const [notifPriority, setNotifPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [notifConfirmed, setNotifConfirmed] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window
      ? `Browser Push API: ${Notification.permission}`
      : 'Browser Push API not supported in this browser (In-app notifications active).',
  );

  // Membership form
  const [planName, setPlanName] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPrice, setPlanPrice] = useState('0');
  const [planAudience, setPlanAudience] = useState<'customers' | 'sellers'>('sellers');

  // Ad slot form
  const [adTitle, setAdTitle] = useState('');
  const [adPlacement, setAdPlacement] = useState<'homepage' | 'category' | 'service_page'>('homepage');
  const [adDest, setAdDest] = useState('/explore');

  if (section === 'commission') {
    const previewConfig = {
      ...state.commission,
      enabled: true,
      defaultMode: 'percentage' as const,
      defaultRatePercent: Number(simRate) || 0,
      overrides: [],
    };
    const simResult = calculateCommissionSnapshot(
      { servicePrice: Number(simPrice) || 0 },
      previewConfig,
    );

    return (
      <div className="space-y-6">
        <div className="border-b border-white/10 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Future Commission Engine (Admin Only)
          </h1>
          <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
            Phase 1 Default: OFF (0%). No commission is calculated, displayed, or charged while disabled.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await togglePlatformControl('commissionEnabled', commEnabled);
            await updateCommissionConfig(
              {
                enabled: commEnabled,
                defaultMode,
                defaultRatePercent: commEnabled ? Number(defaultRate) || 0 : 0,
                defaultFixedFee: commEnabled ? Number(defaultFixed) || 0 : 0,
                customerPlatformFee: commEnabled ? Number(customerFee) || 0 : 0,
                sellerListingFee: commEnabled ? Number(listingFee) || 0 : 0,
                scheduledEffectiveDate: effectiveDate,
              },
              `Commission ${commEnabled ? 'ENABLED' : 'DISABLED (0%)'} — Effective ${effectiveDate}.`,
            );
          }}
          className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Master Commission Switch</h2>
              <p className="text-xs text-[#94A0B8]">
                Keep OFF during Phase 1 Free Launch. Users must be notified prior to activation.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-white cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={commEnabled}
                onChange={(e) => setCommEnabled(e.target.checked)}
                className="rounded border-white/20 bg-[#070912]"
              />
              <span>{commEnabled ? 'Commission ON' : 'Commission OFF (0%)'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label htmlFor="comm-mode" className="text-xs text-[#94A0B8] block">
                Future Rule Mode
              </label>
              <select
                id="comm-mode"
                value={defaultMode}
                onChange={(e) => setDefaultMode(e.target.value as 'percentage' | 'fixed')}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="comm-rate" className="text-xs text-[#94A0B8] block">
                Future Commission (%)
              </label>
              <input
                id="comm-rate"
                type="number"
                min={0}
                max={100}
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="comm-fixed" className="text-xs text-[#94A0B8] block">
                Future Fixed Fee (INR)
              </label>
              <input
                id="comm-fixed"
                type="number"
                min={0}
                value={defaultFixed}
                onChange={(e) => setDefaultFixed(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="comm-cust-fee" className="text-xs text-[#94A0B8] block">
                Future Customer Fee (INR)
              </label>
              <input
                id="comm-cust-fee"
                type="number"
                min={0}
                value={customerFee}
                onChange={(e) => setCustomerFee(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="comm-list-fee" className="text-xs text-[#94A0B8] block">
                Future Seller Listing Fee (INR)
              </label>
              <input
                id="comm-list-fee"
                type="number"
                min={0}
                value={listingFee}
                onChange={(e) => setListingFee(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="comm-date" className="text-xs text-[#94A0B8] block">
                Scheduled Effective Date
              </label>
              <input
                id="comm-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full sm:w-auto px-5 accent-gradient-btn text-white text-sm font-medium rounded-xl"
          >
            Save Commission Configuration
          </button>
        </form>

        {/* Admin-Only Simulation Sandbox */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white">
            Admin-Only Future Fee Simulator (Inactive)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="sim-price" className="text-xs text-[#94A0B8] block">
                Hypothetical Service Base Amount (INR)
              </label>
              <input
                id="sim-price"
                type="number"
                min={0}
                value={simPrice}
                onChange={(e) => setSimPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="sim-rate" className="text-xs text-[#94A0B8] block">
                Hypothetical Commission (%)
              </label>
              <input
                id="sim-rate"
                type="number"
                min={0}
                max={100}
                value={simRate}
                onChange={(e) => setSimRate(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs sm:text-sm">
            <div>
              <p className="text-xs text-[#94A0B8]">Base Amount</p>
              <p className="font-mono font-semibold text-white tabular-nums">
                {formatCurrency(simResult.servicePrice)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#94A0B8]">Simulated Commission</p>
              <p className="font-mono font-semibold text-[#22D3EE] tabular-nums">
                {formatCurrency(simResult.platformCommission)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#94A0B8]">Seller Share</p>
              <p className="font-mono font-semibold text-emerald-400 tabular-nums">
                {formatCurrency(simResult.sellerShareBeforeExternalFees)}
              </p>
            </div>
          </div>
        </section>

        {/* Scoped Overrides */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white">Future Scoped Override Rules</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ovTargetId) return;
              const label =
                ovScope === 'category'
                  ? state.categories.find((c) => c.id === ovTargetId)?.name || ovTargetId
                  : ovScope === 'seller'
                    ? state.sellers.find((s) => s.sellerId === ovTargetId)?.displayName || ovTargetId
                    : state.services.find((s) => s.id === ovTargetId)?.title || ovTargetId;
              void addCommissionOverride({
                scope: ovScope,
                targetId: ovTargetId,
                targetLabel: label,
                mode: ovMode,
                value: Number(ovValue) || 0,
                effectiveDate,
                active: true,
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <select
              value={ovScope}
              onChange={(e) => {
                const next = e.target.value as 'category' | 'seller' | 'service';
                setOvScope(next);
                if (next === 'category') setOvTargetId(state.categories[0]?.id ?? '');
                else if (next === 'seller') setOvTargetId(state.sellers[0]?.sellerId ?? '');
                else setOvTargetId(state.services[0]?.id ?? '');
              }}
              aria-label="Override scope"
              className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
            >
              <option value="category">Category</option>
              <option value="seller">Seller</option>
              <option value="service">Service</option>
            </select>

            <select
              value={ovTargetId}
              onChange={(e) => setOvTargetId(e.target.value)}
              aria-label="Override target"
              className="sm:col-span-2 min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
            >
              {ovScope === 'category' &&
                state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              {ovScope === 'seller' &&
                state.sellers.map((s) => (
                  <option key={s.sellerId} value={s.sellerId}>
                    {s.displayName}
                  </option>
                ))}
              {ovScope === 'service' &&
                state.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
            </select>

            <select
              value={ovMode}
              onChange={(e) => setOvMode(e.target.value as 'percentage' | 'fixed')}
              aria-label="Override mode"
              className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-xs text-white"
            >
              <option value="percentage">Percent (%)</option>
              <option value="fixed">Fixed</option>
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={ovValue}
                onChange={(e) => setOvValue(e.target.value)}
                aria-label="Override value"
                className="w-20 min-h-[44px] px-2.5 bg-[#070912] border border-white/12 rounded-xl text-xs text-white font-mono tabular-nums"
              />
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-3 accent-gradient-btn text-white text-xs font-medium rounded-xl"
              >
                Add
              </button>
            </div>
          </form>

          {state.commission.overrides.length > 0 && (
            <div className="divide-y divide-white/8 border-t border-white/10">
              {state.commission.overrides.map((ov) => (
                <div key={ov.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#CBD5E1]">
                    <strong className="capitalize text-white">{ov.scope}</strong>: {ov.targetLabel}{' '}
                    →{' '}
                    <span className="font-mono text-[#22D3EE]">
                      {ov.mode === 'percentage' ? `${ov.value}%` : formatCurrency(ov.value)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeCommissionOverride(ov.id)}
                    className="min-h-[44px] px-3 text-red-300 hover:text-red-200"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (section === 'payments') {
    return (
      <div className="space-y-6">
        <div className="border-b border-white/10 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Future Payment Architecture (Disabled in Phase 1)
          </h1>
          <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
            Zero financial transactions, payment buttons, QR codes, or UPI IDs are active while{' '}
            <span className="font-mono text-white">paymentsEnabled = false</span>.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                Current Status:{' '}
                <span className={state.controls.paymentsEnabled ? 'text-amber-300' : 'text-emerald-400'}>
                  {state.controls.paymentsEnabled ? 'ENABLED' : 'OFF — Phase 1 Free Marketplace'}
                </span>
              </p>
              <p className="text-xs text-[#94A0B8]">
                Only enable after deploying verified server-side Cloud Functions payment webhooks and
                publishing updated pricing disclosures.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void togglePlatformControl('paymentsEnabled', !state.controls.paymentsEnabled)
              }
              className="min-h-[44px] px-4 bg-white/5 border border-white/12 text-xs font-medium text-white rounded-xl shrink-0"
            >
              {state.controls.paymentsEnabled ? 'Disable Payments (Return to Free)' : 'Enable Payments'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/10 text-xs">
            <div className="rounded-xl bg-[#070912] border border-white/8 p-4 space-y-1.5">
              <p className="font-semibold text-[#22D3EE]">Supported Future Methods</p>
              <p className="text-[#CBD5E1]">
                UPI Intent, Provider-Generated Dynamic QR, and Authorized Payment Gateways
                (server-initialized only).
              </p>
            </div>
            <div className="rounded-xl bg-[#070912] border border-white/8 p-4 space-y-1.5">
              <p className="font-semibold text-[#A78BFA]">Server Verification & Idempotency</p>
              <p className="text-[#CBD5E1]">
                Every transaction uses a deterministic idempotency key and is marked verified only
                via cryptographically signed server webhooks.
              </p>
            </div>
            <div className="rounded-xl bg-[#070912] border border-white/8 p-4 space-y-1.5">
              <p className="font-semibold text-emerald-400">Refunds & Seller Settlements</p>
              <p className="text-[#CBD5E1]">
                Provider-backed refund records, commission snapshots per order, and auditable seller
                settlements stored in server-only <span className="font-mono">/paymentTransactions</span>.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
              Enforced Payment Security Rules
            </p>
            <ul className="space-y-1.5 text-xs text-[#94A0B8]">
              {PAYMENT_SECURITY_POLICIES.map((policy) => (
                <li key={policy} className="leading-relaxed">
                  · {policy}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'memberships') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Future Memberships (Admin Drafts)
            </h1>
            <p className="text-xs text-[#94A0B8]">
              Module State: {state.controls.membershipsEnabled ? 'ENABLED' : 'OFF (Hidden in Phase 1)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void togglePlatformControl('membershipsEnabled', !state.controls.membershipsEnabled)
            }
            className="min-h-[44px] px-4 bg-white/5 border border-white/12 text-xs font-medium text-white rounded-xl"
          >
            {state.controls.membershipsEnabled ? 'Disable Memberships' : 'Enable Memberships'}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!planName.trim()) return;
            void upsertMembershipPlan({
              name: planName.trim(),
              audience: planAudience,
              description: planDesc.trim() || 'Future creator membership tier.',
              features: ['Priority support queue', 'Extended portfolio showcase'],
              durationDays: 30,
              monthlyListingLimit: 50,
              price: Number(planPrice) || 0,
              isArchived: false,
            });
            setPlanName('');
            setPlanDesc('');
          }}
          className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder="Plan name"
            aria-label="Membership plan name"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          />
          <input
            type="text"
            value={planDesc}
            onChange={(e) => setPlanDesc(e.target.value)}
            placeholder="Plan summary"
            aria-label="Membership plan description"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          />
          <select
            value={planAudience}
            onChange={(e) => setPlanAudience(e.target.value as 'customers' | 'sellers')}
            aria-label="Membership plan audience"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          >
            <option value="sellers">For Sellers</option>
            <option value="customers">For Customers</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={planPrice}
              onChange={(e) => setPlanPrice(e.target.value)}
              aria-label="Membership plan future price"
              className="w-24 min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white font-mono tabular-nums"
            />
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-3 accent-gradient-btn text-white text-xs font-medium rounded-xl"
            >
              Add Plan
            </button>
          </div>
        </form>

        {state.memberships.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No membership plans configured. Memberships remain hidden during Phase 1 Free Launch.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.memberships.map((m) => (
              <div key={m.id} className="glass-panel rounded-2xl p-5 space-y-2">
                <div className="flex justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">{m.name}</h2>
                  <span className="font-mono text-xs text-[#22D3EE] capitalize">{m.audience}</span>
                </div>
                <p className="text-xs text-[#94A0B8]">{m.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'ads') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Future Advertisements (Admin Drafts)
            </h1>
            <p className="text-xs text-[#94A0B8]">
              Module State:{' '}
              {state.controls.advertisementsEnabled ? 'ENABLED' : 'OFF (Hidden in Phase 1)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void togglePlatformControl(
                'advertisementsEnabled',
                !state.controls.advertisementsEnabled,
              )
            }
            className="min-h-[44px] px-4 bg-white/5 border border-white/12 text-xs font-medium text-white rounded-xl"
          >
            {state.controls.advertisementsEnabled ? 'Disable Ads' : 'Enable Ad Slots'}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!adTitle.trim()) return;
            void upsertAdSlot({
              placement: adPlacement,
              title: adTitle.trim(),
              description: 'Managed promotional placement.',
              bannerUrl: '',
              destinationUrl: adDest,
              startDate: new Date().toISOString().slice(0, 10),
              endDate: '2027-03-31',
              isEnabled: false,
              impressions: 0,
              clicks: 0,
            });
            setAdTitle('');
          }}
          className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={adTitle}
            onChange={(e) => setAdTitle(e.target.value)}
            placeholder="Campaign title"
            aria-label="Ad campaign title"
            className="sm:col-span-2 min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          />
          <select
            value={adPlacement}
            onChange={(e) => setAdPlacement(e.target.value as typeof adPlacement)}
            aria-label="Ad placement"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          >
            <option value="homepage">Homepage Slot</option>
            <option value="category">Category Slot</option>
            <option value="service_page">Service Page Slot</option>
          </select>
          <button
            type="submit"
            className="min-h-[44px] px-4 accent-gradient-btn text-white text-xs font-medium rounded-xl"
          >
            Create Slot
          </button>
        </form>

        {state.ads.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No advertisement slots configured. Paid advertising is hidden during Phase 1 Free Launch.
          </div>
        ) : (
          <div className="space-y-3">
            {state.ads.map((ad) => (
              <div
                key={ad.id}
                className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{ad.title}</p>
                  <p className="text-[#94A0B8] font-mono tabular-nums">
                    Slot: {ad.placement} · Impressions: {ad.impressions} · Clicks: {ad.clicks}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void upsertAdSlot({ ...ad, isEnabled: !ad.isEnabled })}
                  className="min-h-[44px] px-3.5 bg-white/5 border border-white/10 text-white rounded-xl shrink-0"
                >
                  {ad.isEnabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'announcements') {
    return (
      <div className="space-y-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
          Announcement Manager ({state.announcements.length})
        </h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (annTitle.trim().length < 3 || annMessage.trim().length < 5) return;
            void publishAnnouncement({
              title: annTitle,
              message: annMessage,
              type: annType,
              audience: annAudience,
              status: 'published',
              isPinned: annPinned,
              showOnHomepage: annHomepage,
              showInDashboard: annDashboard,
              scheduledFor: new Date().toISOString(),
              expiresAt: '',
            });
            setAnnTitle('');
            setAnnMessage('');
          }}
          className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-white">Create Announcement</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              minLength={3}
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              aria-label="Announcement title"
              className="sm:col-span-2 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            />
            <select
              value={annType}
              onChange={(e) => setAnnType(e.target.value as AnnouncementType)}
              aria-label="Announcement type"
              className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            >
              <option value="general">General Notice</option>
              <option value="important">Important Update</option>
              <option value="maintenance">Maintenance Notice</option>
              <option value="new_feature">New Feature</option>
              <option value="policy">Policy Update</option>
              <option value="security">Security Notice</option>
            </select>
            <select
              value={annAudience}
              onChange={(e) => setAnnAudience(e.target.value as TargetAudience)}
              aria-label="Announcement audience"
              className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            >
              <option value="all">All Users</option>
              <option value="customers">Customers Only</option>
              <option value="sellers">Sellers Only</option>
              <option value="verified_sellers">Verified Sellers</option>
            </select>
            <textarea
              rows={3}
              required
              minLength={5}
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Announcement message..."
              aria-label="Announcement message"
              className="sm:col-span-2 px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={annHomepage}
                onChange={(e) => setAnnHomepage(e.target.checked)}
              />
              <span>Show on Homepage</span>
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={annDashboard}
                onChange={(e) => setAnnDashboard(e.target.checked)}
              />
              <span>Show in Dashboards</span>
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(e) => setAnnPinned(e.target.checked)}
              />
              <span>Pin Notice</span>
            </label>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full sm:w-auto px-5 accent-gradient-btn text-white text-sm font-medium rounded-xl"
          >
            Publish Announcement
          </button>
        </form>

        {state.announcements.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
            No announcements published yet.
          </div>
        ) : (
          <div className="space-y-3">
            {state.announcements.map((a) => (
              <div
                key={a.id}
                className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {a.title} · <span className="text-xs font-normal text-[#22D3EE]">{a.status}</span>
                  </p>
                  <p className="text-xs text-[#94A0B8]">{a.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void publishAnnouncement({
                      ...a,
                      status: a.status === 'published' ? 'archived' : 'published',
                    })
                  }
                  className="min-h-[44px] px-4 bg-white/5 border border-white/10 text-xs text-white rounded-xl shrink-0"
                >
                  {a.status === 'published' ? 'Archive' : 'Publish'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Notifications & Push Broadcast
  const estimatedRecipients = estimateBroadcastRecipients(state.users, notifAudience);

  return (
    <div className="space-y-6">
      <h1 className="text-xl sm:text-2xl font-bold text-white border-b border-white/10 pb-4">
        In-App & Push Broadcasts ({state.notifications.length})
      </h1>

      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-white">Web Push Readiness</p>
          <p className="text-[#94A0B8]">{pushStatus}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && 'Notification' in window) {
              void Notification.requestPermission().then((perm) =>
                setPushStatus(`Browser Push API: ${perm}`),
              );
            }
          }}
          className="min-h-[44px] px-4 bg-white/5 border border-white/12 text-white rounded-xl shrink-0"
        >
          Check Permission
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!notifConfirmed || notifTitle.trim().length < 3 || notifMessage.trim().length < 3) return;
          void sendBroadcastNotification({
            title: notifTitle,
            message: notifMessage,
            type: 'broadcast',
            priority: notifPriority,
            audience: notifAudience,
            actionUrl: '/explore',
          });
          setNotifTitle('');
          setNotifMessage('');
          setNotifConfirmed(false);
        }}
        className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-white">Compose Broadcast</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            minLength={3}
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            placeholder="Notification title"
            aria-label="Broadcast notification title"
            className="sm:col-span-2 min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          />
          <select
            value={notifAudience}
            onChange={(e) => setNotifAudience(e.target.value as TargetAudience)}
            aria-label="Broadcast audience"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          >
            <option value="all">All Users</option>
            <option value="customers">Customers Only</option>
            <option value="sellers">Sellers Only</option>
            <option value="verified_sellers">Verified Sellers</option>
          </select>
          <select
            value={notifPriority}
            onChange={(e) => setNotifPriority(e.target.value as typeof notifPriority)}
            aria-label="Broadcast priority"
            className="min-h-[44px] px-3 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          >
            <option value="normal">Normal Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent Notice</option>
          </select>
          <textarea
            rows={3}
            required
            minLength={3}
            value={notifMessage}
            onChange={(e) => setNotifMessage(e.target.value)}
            placeholder="Notification content..."
            aria-label="Broadcast message"
            className="sm:col-span-2 px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
          />
        </div>

        <div className="bg-[#070912] border border-white/10 rounded-xl p-4 space-y-1.5 text-xs">
          <p className="text-[#22D3EE] font-medium">
            Estimated Recipients:{' '}
            <span className="font-mono text-white tabular-nums">{estimatedRecipients}</span>
          </p>
          <p className="text-white font-semibold">{notifTitle || '(Title preview)'}</p>
          <p className="text-[#94A0B8]">{notifMessage || '(Message preview)'}</p>
        </div>

        <label className="flex items-center gap-2.5 min-h-[44px] text-xs text-[#CBD5E1] cursor-pointer">
          <input
            type="checkbox"
            checked={notifConfirmed}
            onChange={(e) => setNotifConfirmed(e.target.checked)}
          />
          <span>
            Confirm sending to {notifAudience} (~{estimatedRecipients} users).
          </span>
        </label>

        <button
          type="submit"
          disabled={!notifConfirmed}
          className="min-h-[44px] w-full sm:w-auto px-5 accent-gradient-btn disabled:opacity-40 text-white text-sm font-medium rounded-xl"
        >
          Send Broadcast Notification
        </button>
      </form>

      {state.notifications.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
          No broadcast notifications sent yet.
        </div>
      ) : (
        <div className="space-y-3">
          {state.notifications.slice(0, 10).map((n) => (
            <div
              key={n.id}
              className="glass-panel rounded-2xl p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{n.title}</p>
                <p className="text-[#94A0B8]">{n.message}</p>
              </div>
              <span className="font-mono text-[#64748B] shrink-0 tabular-nums">
                {n.audience} · {n.recipientCount} sent
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
