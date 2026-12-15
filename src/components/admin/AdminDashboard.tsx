import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Percent,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import type { PlatformControls } from '../../types/marketplace';
import { OrderRoomModal } from '../OrderRoomModal';
import { AdminCoreModules, type AdminCoreSection } from './AdminCoreModules';
import { AdminMonetizationAndComms, type AdminGrowthSection } from './AdminMonetizationAndComms';

type AdminTab =
  | AdminCoreSection
  | AdminGrowthSection
  | 'controls'
  | 'settings'
  | 'audit';

const CORE_CONTROL_DESCRIPTIONS: { key: keyof PlatformControls; label: string; effect: string }[] = [
  { key: 'newUserRegistration', label: 'New User Registration', effect: 'Allows new customers to register accounts on FRAGZIVO.' },
  { key: 'sellerRegistration', label: 'Seller Registration', effect: 'Allows gaming creators to onboard as service providers.' },
  { key: 'servicePublishing', label: 'Service Publishing', effect: 'Allows sellers to publish new public service listings.' },
  { key: 'orderPlacement', label: 'Order Placement', effect: 'Allows authenticated customers to submit new order requests.' },
  { key: 'customerMessaging', label: 'Customer Messaging', effect: 'Enables customers to send messages inside active order rooms.' },
  { key: 'sellerMessaging', label: 'Seller Messaging', effect: 'Enables sellers to reply and attach proofs inside order rooms.' },
  { key: 'reviewsEnabled', label: 'Verified Reviews', effect: 'Permits customers to submit genuine reviews on completed orders.' },
  { key: 'sellerVerificationOpen', label: 'Seller Verification Intake', effect: 'Accepts new creator verification review requests.' },
  { key: 'publicPortfolioVisibility', label: 'Public Portfolio Visibility', effect: 'Displays real seller-uploaded portfolio samples on public profiles.' },
  { key: 'announcementDisplay', label: 'Announcement Display', effect: 'Shows published platform notices on the homepage and dashboards.' },
  { key: 'pushNotificationsEnabled', label: 'Web Push Broadcasts', effect: 'Enables server-side Web Push delivery alongside in-app alerts.' },
  { key: 'maintenanceMode', label: 'Maintenance Mode', effect: 'Shows a maintenance notice to public visitors while Super Admin retains full access.' },
];

const MONETIZATION_CONTROL_DESCRIPTIONS: { key: keyof PlatformControls; label: string; effect: string }[] = [
  { key: 'paymentsEnabled', label: 'Platform Payments', effect: 'Phase 1 default OFF. When OFF, all prices, currency, and payment UI remain hidden across the platform.' },
  { key: 'commissionEnabled', label: 'Platform Commission', effect: 'Phase 1 default OFF (0%). No commission is calculated or charged while disabled.' },
  { key: 'membershipsEnabled', label: 'Creator Memberships', effect: 'Phase 1 default OFF. Hides membership plans and upgrade surfaces.' },
  { key: 'featuredListingsEnabled', label: 'Paid Featured Listings', effect: 'Phase 1 default OFF. Keeps paid promotion hidden across public pages.' },
  { key: 'advertisementsEnabled', label: 'Advertisements', effect: 'Phase 1 default OFF. Hides sponsored banner slots from public pages.' },
  { key: 'platformFeesEnabled', label: 'Platform Service Fees', effect: 'Phase 1 default OFF (0%). No buyer or listing fees are displayed or charged.' },
];

export function AdminDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    state,
    session,
    dataLoading,
    dataError,
    permissionDenied,
    refreshData,
    logout,
    updateWebsiteSettings,
    togglePlatformControl,
  } = useMarketplace();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectOrderId, setInspectOrderId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Website Settings draft synced with Firestore settings
  const [siteName, setSiteName] = useState(state.settings.siteName);
  const [tagline, setTagline] = useState(state.settings.tagline);
  const [heroTitle, setHeroTitle] = useState(state.settings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(state.settings.heroSubtitle);
  const [contactEmail, setContactEmail] = useState(state.settings.contactEmail);
  const [footerNote, setFooterNote] = useState(state.settings.footerNote);

  useEffect(() => {
    setSiteName(state.settings.siteName);
    setTagline(state.settings.tagline);
    setHeroTitle(state.settings.heroTitle);
    setHeroSubtitle(state.settings.heroSubtitle);
    setContactEmail(state.settings.contactEmail);
    setFooterNote(state.settings.footerNote);
  }, [state.settings]);

  const inspectOrder = state.orders.find((o) => o.id === inspectOrderId) ?? null;

  const coreTabs: AdminCoreSection[] = [
    'overview',
    'users',
    'sellers',
    'categories',
    'services',
    'orders',
    'disputes',
    'reviews',
    'support',
  ];
  const growthTabs: AdminGrowthSection[] = [
    'commission',
    'payments',
    'memberships',
    'ads',
    'announcements',
    'notifications',
  ];

  const navGroups: {
    heading: string;
    items: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
  }[] = [
    {
      heading: 'Operations',
      items: [
        { id: 'overview', label: 'Analytics Overview', icon: LayoutDashboard },
        { id: 'controls', label: 'Platform Controls', icon: Sliders },
        { id: 'users', label: 'Users & Roles', icon: Users },
        { id: 'sellers', label: 'Seller Verification', icon: ShieldCheck },
        { id: 'categories', label: 'Categories', icon: FolderTree },
        { id: 'services', label: 'Services', icon: Briefcase },
        { id: 'orders', label: 'Orders', icon: Package },
        { id: 'disputes', label: 'Disputes', icon: AlertTriangle },
        { id: 'reviews', label: 'Reviews', icon: Star },
        { id: 'support', label: 'Support Queue', icon: LifeBuoy },
      ],
    },
    {
      heading: 'Future Monetization & Comms',
      items: [
        { id: 'commission', label: 'Commission (OFF)', icon: Percent },
        { id: 'payments', label: 'Payments (OFF)', icon: CreditCard },
        { id: 'memberships', label: 'Memberships (OFF)', icon: Sparkles },
        { id: 'ads', label: 'Ads (OFF)', icon: Tv },
        { id: 'announcements', label: 'Announcements', icon: Megaphone },
        { id: 'notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      heading: 'Governance',
      items: [
        { id: 'settings', label: 'Website Settings', icon: Settings },
        { id: 'audit', label: 'Audit Logs', icon: ScrollText },
      ],
    },
  ];

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 lg:pb-10">
      {/* Mobile Compact Header */}
      <div className="lg:hidden glass-panel rounded-2xl p-4 mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#22D3EE] uppercase tracking-wider">
            Super Admin Control
          </p>
          <p className="text-sm font-semibold text-white truncate">{session.displayName}</p>
          <p className="text-[11px] font-mono text-[#94A0B8] truncate">{session.email}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshData()}
            disabled={dataLoading}
            aria-label="Refresh Firestore data"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-[#CBD5E1] hover:text-white"
          >
            <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              void logout();
              onNavigate('/');
            }}
            aria-label="Sign out"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-[#CBD5E1] hover:text-red-300"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Global Firestore Error / Permission Notice */}
      {(dataError || permissionDenied) && (
        <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-200">
            {permissionDenied
              ? 'Firestore returned a permission error for one or more admin collections. Confirm your account is verified in /admins/{uid} or has the superAdmin custom claim.'
              : dataError}
          </p>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="min-h-[44px] px-4 rounded-xl bg-amber-500/20 border border-amber-400/30 text-xs font-medium text-amber-100 shrink-0"
          >
            Retry Sync
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col space-y-5">
          <div className="glass-panel border-[#8B5CF6]/30 rounded-2xl p-5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#22D3EE]">
              Super Admin Console
            </p>
            <p className="text-base font-semibold text-white truncate">{session.displayName}</p>
            <p className="text-xs font-mono text-[#94A0B8] truncate">{session.email}</p>
            <p className="text-[11px] text-emerald-400 pt-1">
              Server-Verified Admin Access
            </p>
          </div>

          <nav aria-label="Super Admin navigation" className="space-y-5">
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.heading}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors text-left ${
                        active
                          ? 'accent-gradient-btn text-white shadow-lg shadow-[#7C3AED]/20'
                          : 'text-[#94A0B8] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                void logout();
                onNavigate('/');
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#94A0B8] hover:text-red-300 hover:bg-white/5 transition-colors text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        </aside>

        {/* Main Panel */}
        <main className="flex-1 min-w-0">
          {coreTabs.includes(tab as AdminCoreSection) && (
            <AdminCoreModules
              section={tab as AdminCoreSection}
              onInspectOrder={(id) => setInspectOrderId(id)}
            />
          )}

          {growthTabs.includes(tab as AdminGrowthSection) && (
            <AdminMonetizationAndComms section={tab as AdminGrowthSection} />
          )}

          {tab === 'controls' && (
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-4">
                <h1 className="text-xl sm:text-2xl font-bold text-white">Platform-Wide Controls</h1>
                <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
                  Every change writes directly to Cloud Firestore and appends an immutable Admin Audit Log.
                </p>
              </div>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[#22D3EE] uppercase tracking-wider">
                  Phase 1 Monetization Master Switches (All OFF by Default)
                </h2>
                <div className="glass-panel rounded-2xl divide-y divide-white/8">
                  {MONETIZATION_CONTROL_DESCRIPTIONS.map((ctrl) => {
                    const enabled = state.controls[ctrl.key];
                    return (
                      <div
                        key={ctrl.key}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {ctrl.label}{' '}
                            <span
                              className={`text-xs font-mono ml-2 ${
                                enabled ? 'text-amber-300' : 'text-emerald-400'
                              }`}
                            >
                              {enabled ? 'ENABLED' : 'OFF (FREE LAUNCH)'}
                            </span>
                          </p>
                          <p className="text-xs text-[#94A0B8]">{ctrl.effect}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void togglePlatformControl(ctrl.key, !enabled)}
                          aria-pressed={enabled}
                          className={`min-h-[44px] px-4 text-xs font-medium rounded-xl shrink-0 transition-colors ${
                            enabled
                              ? 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                              : 'bg-white/5 border border-white/12 text-[#CBD5E1] hover:text-white'
                          }`}
                        >
                          {enabled ? 'Turn OFF' : 'Turn ON'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                  Core Marketplace Operations
                </h2>
                <div className="glass-panel rounded-2xl divide-y divide-white/8">
                  {CORE_CONTROL_DESCRIPTIONS.map((ctrl) => {
                    const enabled = state.controls[ctrl.key];
                    return (
                      <div
                        key={ctrl.key}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {ctrl.label}{' '}
                            <span
                              className={`text-xs font-mono ml-2 ${
                                enabled ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {enabled ? 'ON' : 'OFF'}
                            </span>
                          </p>
                          <p className="text-xs text-[#94A0B8]">{ctrl.effect}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void togglePlatformControl(ctrl.key, !enabled)}
                          aria-pressed={enabled}
                          className={`min-h-[44px] px-4 text-xs font-medium rounded-xl shrink-0 transition-colors ${
                            enabled
                              ? 'accent-gradient-btn text-white'
                              : 'bg-white/5 border border-white/12 text-[#CBD5E1] hover:text-white'
                          }`}
                        >
                          {enabled ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingSettings(true);
                await updateWebsiteSettings({
                  siteName,
                  tagline,
                  heroTitle,
                  heroSubtitle,
                  contactEmail,
                  footerNote,
                });
                setSavingSettings(false);
              }}
              className="glass-panel rounded-2xl p-5 sm:p-8 space-y-5"
            >
              <div className="border-b border-white/10 pb-4">
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  General Website & Homepage Settings
                </h1>
                <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
                  Update public branding, hero copy, support email, and disclosures in Firestore.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="set-name" className="text-xs font-medium text-white block">
                    Website Name
                  </label>
                  <input
                    id="set-name"
                    type="text"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="set-tagline" className="text-xs font-medium text-white block">
                    Tagline
                  </label>
                  <input
                    id="set-tagline"
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="set-hero-title" className="text-xs font-medium text-white block">
                    Homepage Hero Headline
                  </label>
                  <input
                    id="set-hero-title"
                    type="text"
                    value={heroTitle}
                    onChange={(e) => setHeroTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="set-hero-sub" className="text-xs font-medium text-white block">
                    Homepage Hero Subtitle
                  </label>
                  <textarea
                    id="set-hero-sub"
                    rows={3}
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="set-email" className="text-xs font-medium text-white block">
                    Support Contact Email
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-white">Designated Primary Admin Email</p>
                  <p className="min-h-[44px] flex items-center px-3.5 py-2 bg-[#070912] border border-white/8 rounded-xl text-sm font-mono text-[#94A0B8] truncate">
                    {state.settings.primaryAdminEmail}
                  </p>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="set-footer" className="text-xs font-medium text-white block">
                    Footer Phase 1 Disclosure
                  </label>
                  <textarea
                    id="set-footer"
                    rows={2}
                    value={footerNote}
                    onChange={(e) => setFooterNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-xl text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[44px] w-full sm:w-auto px-6 accent-gradient-btn text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Website Settings'}
              </button>
            </form>
          )}

          {tab === 'audit' && (
            <div className="space-y-5">
              <div className="border-b border-white/10 pb-4">
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  Immutable Admin Audit Logs ({state.auditLogs.length})
                </h1>
                <p className="text-xs sm:text-sm text-[#94A0B8] mt-1">
                  Append-only Firestore record of administrative actions.
                </p>
              </div>
              {state.auditLogs.length === 0 ? (
                <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#94A0B8]">
                  No admin audit logs recorded in Firestore yet.
                </div>
              ) : (
                <div className="glass-panel rounded-2xl divide-y divide-white/8">
                  {state.auditLogs.map((log) => (
                    <div key={log.id} className="p-4 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[#22D3EE]">{log.action}</span>
                        <span className="font-mono text-[#64748B] tabular-nums">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-white">{log.summary}</p>
                      <p className="text-[#64748B] font-mono break-all">
                        Actor: {log.actorEmail} · Target: {log.targetType}/{log.targetId}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation (h-14) */}
      <nav
        aria-label="Admin mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 z-40 bg-[#070912]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
      >
        {[
          { id: 'overview' as AdminTab, label: 'Stats', icon: LayoutDashboard },
          { id: 'orders' as AdminTab, label: 'Orders', icon: Package },
          { id: 'services' as AdminTab, label: 'Services', icon: Briefcase },
          { id: 'users' as AdminTab, label: 'Users', icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#22D3EE]' : 'text-[#94A0B8]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            mobileMenuOpen ? 'text-[#8B5CF6]' : 'text-[#94A0B8]'
          }`}
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Admin Drawer Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="All Super Admin sections"
        >
          <div className="w-full max-h-[82vh] overflow-y-auto bg-[#0D111C] border-t border-white/12 rounded-t-3xl p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <p className="text-sm font-semibold text-white">Super Admin Modules</p>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close admin menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 text-[#CBD5E1]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.heading}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        className={`min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-left ${
                          active
                            ? 'accent-gradient-btn text-white'
                            : 'bg-[#070912] border border-white/8 text-[#CBD5E1]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {inspectOrder && (
        <OrderRoomModal
          order={inspectOrder}
          viewAs="super_admin"
          onClose={() => setInspectOrderId(null)}
        />
      )}
    </div>
  );
}
