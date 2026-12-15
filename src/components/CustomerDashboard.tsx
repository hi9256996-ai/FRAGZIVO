import { useState } from 'react';
import {
  Bell,
  Bookmark,
  Compass,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Package,
  RefreshCw,
  Settings,
  Star,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency, isPublicPricingVisible } from '../utils/marketplaceEngine';
import { OrderRoomModal } from './OrderRoomModal';
import { ServiceCard } from './ServiceCard';

type CustomerTab =
  | 'overview'
  | 'orders'
  | 'messages'
  | 'saved'
  | 'reviews'
  | 'notifications'
  | 'support'
  | 'settings';

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  accepted: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
  in_progress: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
  work_submitted: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  revision_requested: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  cancelled: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  rejected: 'bg-red-500/15 text-red-300 border-red-400/30',
  disputed: 'bg-red-500/20 text-red-300 border-red-400/40',
};

export function CustomerDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    state,
    session,
    dataLoading,
    dataError,
    refreshData,
    logout,
    toggleSavedService,
    markNotificationRead,
    createSupportTicket,
  } = useMarketplace();

  const [tab, setTab] = useState<CustomerTab>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  const showPricing = isPublicPricingVisible(state.controls);

  const myOrders = state.orders.filter((o) => o.customerId === session.uid);
  const activeOrders = myOrders.filter(
    (o) => !['completed', 'cancelled', 'rejected'].includes(o.status),
  );
  const completedOrders = myOrders.filter((o) => o.status === 'completed');
  const currentUser = state.users.find((u) => u.uid === session.uid);
  const savedIds = currentUser?.savedServiceIds ?? [];
  const savedServices = state.services.filter((s) => savedIds.includes(s.id) && s.status === 'published');
  const myReviews = state.reviews.filter((r) => r.customerId === session.uid);
  const myNotifications = state.notifications.filter(
    (n) => n.userId === session.uid || n.userId === 'broadcast',
  );
  const myTickets = state.tickets.filter((t) => t.userId === session.uid);
  const activeOrder = myOrders.find((o) => o.id === activeOrderId) ?? null;

  const dashboardAnnouncements = state.controls.announcementDisplay
    ? state.announcements.filter(
        (a) =>
          a.status === 'published' &&
          a.showInDashboard &&
          (a.audience === 'all' || a.audience === 'customers'),
      )
    : [];

  const navItems: { id: CustomerTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'My Orders', icon: Package },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'saved', label: 'Saved Services', icon: Bookmark },
    { id: 'reviews', label: 'My Reviews', icon: Star },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'support', label: 'Support', icon: HelpCircle },
    { id: 'settings', label: 'Profile', icon: Settings },
  ];

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketSubject.trim().length < 4 || ticketMessage.trim().length < 10) return;
    await createSupportTicket({
      subject: ticketSubject,
      category: 'Customer Support',
      message: ticketMessage,
    });
    setTicketSubject('');
    setTicketMessage('');
  };

  const selectTab = (next: CustomerTab) => {
    setTab(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 bg-[#0B0F1A] border-r border-white/10 p-5 flex-col justify-between gap-6 shrink-0">
        <div className="space-y-6">
          <div className="space-y-1 px-2">
            <p className="text-xs font-medium text-[#22D3EE]">Customer Workspace</p>
            <p className="text-sm font-semibold text-white truncate">{session.displayName}</p>
            <p className="text-xs text-[#64748B] truncate">{session.email}</p>
          </div>

          <nav aria-label="Customer dashboard navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full min-h-[42px] px-3 py-2 text-sm font-medium rounded-lg flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'bg-[#7C3AED]/20 text-white border border-[#8B5CF6]/40'
                      : 'text-[#94A0B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => onNavigate('/explore')}
            className="w-full min-h-[42px] px-3 py-2 text-xs font-medium text-white accent-gradient-btn rounded-lg flex items-center justify-center gap-2"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Explore Services</span>
          </button>
          <button
            type="button"
            onClick={() => void logout().then(() => onNavigate('/'))}
            className="w-full min-h-[42px] px-3 py-2 text-xs font-medium text-[#94A0B8] hover:text-white rounded-lg flex items-center justify-center gap-2 border border-white/10"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-5xl w-full mx-auto space-y-6">
        {/* Compact Mobile Identity Header */}
        <div className="lg:hidden flex items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#22D3EE]">Customer Dashboard</p>
            <p className="text-sm font-semibold text-white truncate">{session.displayName}</p>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            aria-label="Refresh dashboard"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-white/10 bg-[#0D111C] text-[#94A0B8] hover:text-white"
          >
            <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {dataError && (
          <div role="alert" className="bg-red-950/50 border border-red-500/35 rounded-xl p-4 flex items-center justify-between gap-3 text-sm text-red-100">
            <span>{dataError}</span>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="px-3 min-h-[40px] bg-red-500/20 rounded-lg text-xs font-medium text-white shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {dashboardAnnouncements.map((ann) => (
          <div
            key={ann.id}
            className="glass-panel border border-[#22D3EE]/30 rounded-xl p-4 text-xs text-[#CBD5E1] space-y-1"
          >
            <p className="font-semibold text-white">{ann.title}</p>
            <p className="leading-relaxed">{ann.message}</p>
          </div>
        ))}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">Customer Overview</h1>
                <p className="text-sm text-[#94A0B8]">
                  Track your real gaming service orders, revisions, and creator conversations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                Browse Services
              </button>
            </div>

            {/* Real Non-Monetary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Total Orders</p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">{myOrders.length}</p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Active Orders</p>
                <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">{activeOrders.length}</p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Completed</p>
                <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">{completedOrders.length}</p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Saved Services</p>
                <p className="font-mono text-2xl font-bold text-[#C4B5FD] tabular-nums">{savedServices.length}</p>
              </div>
            </div>

            {/* Recent Stacked Order Cards */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Recent Orders</h2>
                {myOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => selectTab('orders')}
                    className="text-xs font-medium text-[#22D3EE] hover:text-white min-h-[36px]"
                  >
                    View all →
                  </button>
                )}
              </div>

              {dataLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div key={i} className="glass-panel border border-white/10 rounded-xl p-5 animate-pulse space-y-3">
                      <div className="h-4 w-1/3 bg-white/10 rounded" />
                      <div className="h-5 w-2/3 bg-white/5 rounded" />
                    </div>
                  ))}
                </div>
              ) : myOrders.length === 0 ? (
                <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-3">
                  <Package className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-medium text-white">No orders placed yet</p>
                  <p className="text-xs text-[#94A0B8] max-w-sm mx-auto">
                    Explore gaming thumbnails, logos, banners, overlays, and video editing services to submit your first order brief.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/explore')}
                    className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                  >
                    Explore Services
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myOrders.slice(0, 5).map((ord) => (
                    <article
                      key={ord.id}
                      className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-[#94A0B8]">{ord.orderCode}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-medium capitalize ${
                                STATUS_BADGE[ord.status] ?? 'bg-white/10 text-white border-white/20'
                              }`}
                            >
                              {ord.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">
                            {ord.serviceTitleSnapshot}
                          </h3>
                          <p className="text-xs text-[#94A0B8]">
                            Creator: <span className="text-[#CBD5E1]">{ord.sellerName}</span>
                          </p>
                        </div>
                        {showPricing && (
                          <p className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                            {formatCurrency(ord.agreedPrice, ord.currency)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                        <p className="text-xs text-[#94A0B8] tabular-nums">
                          Due {new Date(ord.deadlineIso).toLocaleDateString()} · Revisions {ord.revisionsUsed}/{ord.revisionLimit}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveOrderId(ord.id)}
                          className="w-full sm:w-auto px-4 min-h-[44px] bg-[#13192D] hover:bg-[#1B2340] border border-[#8B5CF6]/40 text-xs font-medium text-white rounded-lg"
                        >
                          Open Order Room
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">All Orders ({myOrders.length})</h1>
            {myOrders.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm text-[#94A0B8]">You have not placed any orders yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore')}
                  className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                >
                  Explore Gaming Services
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((ord) => (
                  <article
                    key={ord.id}
                    className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-[#94A0B8]">{ord.orderCode}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-medium capitalize ${
                              STATUS_BADGE[ord.status] ?? 'bg-white/10 text-white border-white/20'
                            }`}
                          >
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-white">{ord.serviceTitleSnapshot}</h3>
                        <p className="text-xs text-[#94A0B8]">
                          Creator: {ord.sellerName} · Revisions {ord.revisionsUsed}/{ord.revisionLimit}
                        </p>
                      </div>
                      {showPricing && (
                        <p className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                          {formatCurrency(ord.agreedPrice, ord.currency)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
                      <span className="text-xs text-[#64748B] tabular-nums">
                        Deadline: {new Date(ord.deadlineIso).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveOrderId(ord.id)}
                        className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-xs font-medium rounded-lg"
                      >
                        Manage & Message
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'messages' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Order Messages</h1>
            {myOrders.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                Order message threads will appear here once you place an order.
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((ord) => {
                  const lastMsg = ord.messages[ord.messages.length - 1];
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setActiveOrderId(ord.id)}
                      className="w-full text-left glass-panel hover:bg-[#141A2E] border border-white/10 rounded-xl p-4 sm:p-5 space-y-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between text-xs text-[#94A0B8] gap-2">
                        <span className="font-semibold text-white truncate">{ord.sellerName}</span>
                        <span className="font-mono shrink-0">{ord.orderCode}</span>
                      </div>
                      <p className="text-xs text-[#22D3EE] truncate">{ord.serviceTitleSnapshot}</p>
                      <p className="text-xs text-[#94A0B8] truncate">
                        {lastMsg ? `${lastMsg.senderName}: ${lastMsg.text}` : 'Tap to open order messages'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'saved' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Saved Services ({savedServices.length})</h1>
            {savedServices.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm text-[#94A0B8]">You have not bookmarked any services yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore')}
                  className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                >
                  Discover Services
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {savedServices.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    service={svc}
                    isSaved
                    onOpen={(id) => onNavigate(`/service/${id}`)}
                    onToggleSave={toggleSavedService}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Verified Reviews ({myReviews.length})</h1>
            {myReviews.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                No reviews published yet. Once an order is completed, you can leave a verified review from its Order Room.
              </div>
            ) : (
              <div className="space-y-3">
                {myReviews.map((r) => (
                  <article key={r.id} className="glass-panel border border-white/10 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-amber-400">{r.rating.toFixed(1)} / 5.0</span>
                      <span className="text-[#64748B]">{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-sm text-[#CBD5E1]">{r.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Notifications ({myNotifications.length})</h1>
            {myNotifications.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                No notifications right now.
              </div>
            ) : (
              <div className="space-y-3">
                {myNotifications.map((n) => (
                  <div
                    key={n.id}
                    className={`glass-panel border rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                      n.isRead ? 'border-white/10' : 'border-[#22D3EE]/45'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">{n.title}</p>
                      <p className="text-xs text-[#94A0B8] leading-relaxed">{n.message}</p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="px-3 min-h-[38px] bg-[#13192D] border border-white/10 text-xs text-[#22D3EE] rounded-lg shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'support' && (
          <div className="space-y-6">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Help & Support</h1>
            <form
              onSubmit={(e) => void handleSupportSubmit(e)}
              className="glass-panel border border-white/10 rounded-xl p-5 space-y-4"
            >
              <h2 className="text-sm font-semibold text-white">Submit a Support Ticket</h2>
              <input
                type="text"
                required
                minLength={4}
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Subject"
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
              <textarea
                rows={3}
                required
                minLength={10}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe your question or order issue..."
                className="w-full px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                Send Ticket
              </button>
            </form>

            {myTickets.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-white">My Support Tickets</h2>
                {myTickets.map((t) => (
                  <div key={t.id} className="glass-panel border border-white/10 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-white">{t.subject}</span>
                      <span className="text-[#22D3EE] capitalize shrink-0">{t.status.replace('_', ' ')}</span>
                    </div>
                    <p className="text-xs text-[#94A0B8]">{t.message}</p>
                    {t.adminReply && (
                      <p className="text-xs text-emerald-300 pt-1">Admin reply: {t.adminReply}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Account Profile</h1>
            <div className="glass-panel border border-white/10 rounded-xl p-5 space-y-4 text-sm">
              <div>
                <p className="text-xs text-[#94A0B8]">Display Name</p>
                <p className="text-white font-medium">{session.displayName}</p>
              </div>
              <div>
                <p className="text-xs text-[#94A0B8]">Email</p>
                <p className="text-white font-mono text-xs sm:text-sm break-all">{session.email}</p>
              </div>
              <div>
                <p className="text-xs text-[#94A0B8]">Account Role</p>
                <p className="text-[#22D3EE] capitalize">{session.role.replace('_', ' ')}</p>
              </div>
              <div className="pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => void logout().then(() => onNavigate('/'))}
                  className="w-full sm:w-auto px-5 min-h-[44px] bg-[#13192D] border border-white/12 text-red-300 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (compact h-14) */}
      <nav
        aria-label="Customer mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0B0F1A]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
      >
        {[
          { id: 'overview' as const, label: 'Home', icon: LayoutDashboard },
          { id: 'orders' as const, label: 'Orders', icon: Package },
          { id: 'messages' as const, label: 'Chat', icon: MessageSquare },
          { id: 'saved' as const, label: 'Saved', icon: Bookmark },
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
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            ['reviews', 'notifications', 'support', 'settings'].includes(tab)
              ? 'text-[#22D3EE]'
              : 'text-[#94A0B8]'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end">
          <div className="w-full bg-[#0B0F1A] border-t border-white/12 rounded-t-2xl p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <p className="text-sm font-semibold text-white">More Options</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A0B8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(
              [
                { id: 'reviews', label: 'My Reviews', icon: Star },
                { id: 'notifications', label: 'Notifications', icon: Bell },
                { id: 'support', label: 'Help & Support', icon: HelpCircle },
                { id: 'settings', label: 'Account Profile', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#101627] border border-white/10 text-sm font-medium text-white flex items-center gap-3"
                >
                  <Icon className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeOrder && (
        <OrderRoomModal
          order={activeOrder}
          viewAs="customer"
          onClose={() => setActiveOrderId(null)}
        />
      )}
    </div>
  );
}
