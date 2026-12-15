import { useEffect, useState } from 'react';
import {
  Bell,
  Briefcase,
  Edit3,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Package,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { ASSET_IMAGES } from '../data/seedCatalog';
import type {
  OptionalAdditionalService,
  PortfolioSample,
  PricingType,
  ServiceListing,
} from '../types/marketplace';
import {
  formatCurrency,
  isPublicPricingVisible,
  validatePortfolioFile,
  validatePortfolioMetadata,
  validateServiceDraft,
} from '../utils/marketplaceEngine';
import { OrderRoomModal } from './OrderRoomModal';
import { SafeImage } from './SafeImage';

type SellerTab =
  | 'overview'
  | 'orders'
  | 'services'
  | 'create'
  | 'portfolio'
  | 'messages'
  | 'earnings'
  | 'reviews'
  | 'notifications'
  | 'support'
  | 'profile';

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

const GAMING_COVER_PRESETS = [
  { label: 'Free Fire / Gaming Thumbnail', url: ASSET_IMAGES.thumbnailArt },
  { label: 'Esports Logo & Emblem', url: ASSET_IMAGES.esportsLogo },
  { label: 'Montage & Video Editing', url: ASSET_IMAGES.montageEdit },
  { label: 'Stream Overlay & HUD', url: ASSET_IMAGES.streamOverlay },
  { label: 'Gaming Channel Banner', url: ASSET_IMAGES.channelBanner },
  { label: 'Gaming Studio Visual', url: ASSET_IMAGES.heroStudio },
];

export function SellerDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    state,
    session,
    dataLoading,
    dataError,
    refreshData,
    logout,
    createOrUpdateService,
    uploadPortfolioSamples,
    updatePortfolioSample,
    deletePortfolioSample,
    updateSellerProfile,
    createSupportTicket,
    markNotificationRead,
  } = useMarketplace();

  const [tab, setTab] = useState<SellerTab>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const showPricing = isPublicPricingVisible(state.controls);

  const myProfile = state.sellers.find((s) => s.sellerId === session.uid);
  const myServices = state.services.filter((s) => s.sellerId === session.uid);
  const myPortfolio = state.portfolioItems.filter((p) => p.sellerId === session.uid);
  const myOrders = state.orders.filter((o) => o.sellerId === session.uid);
  const activeOrders = myOrders.filter(
    (o) => !['completed', 'cancelled', 'rejected'].includes(o.status),
  );
  const completedOrders = myOrders.filter((o) => o.status === 'completed');
  const myReviews = state.reviews.filter((r) => r.sellerId === session.uid && !r.isHidden);
  const myNotifications = state.notifications.filter(
    (n) => n.userId === session.uid || n.userId === 'broadcast',
  );
  const activeOrder = myOrders.find((o) => o.id === activeOrderId) ?? null;

  // --- Service Form State (with complete Pricing & Package Architecture) ---
  const [editingServiceId, setEditingServiceId] = useState<string | undefined>(undefined);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcCat, setSvcCat] = useState(state.categories[0]?.id ?? 'cat_thumbnail');
  const [svcPricingType, setSvcPricingType] = useState<PricingType>('fixed');
  const [svcBasePrice, setSvcBasePrice] = useState('499');
  const [svcCurrency, setSvcCurrency] = useState<'INR' | 'USD'>('INR');
  const [svcDelivery, setSvcDelivery] = useState('2');
  const [svcRevisions, setSvcRevisions] = useState('2');
  const [svcPackageDesc, setSvcPackageDesc] = useState('');
  const [svcAddons, setSvcAddons] = useState<OptionalAdditionalService[]>([]);
  const [svcDeliverables, setSvcDeliverables] = useState('1280x720 High-Res PNG, Source File');
  const [svcThumb, setSvcThumb] = useState<string>(ASSET_IMAGES.thumbnailArt);
  const [svcStatus, setSvcStatus] = useState<'published' | 'paused' | 'archived'>('published');
  const [svcErrors, setSvcErrors] = useState<string[]>([]);
  const [svcSaving, setSvcSaving] = useState(false);

  // --- Portfolio Upload & Management State ---
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [portTitle, setPortTitle] = useState('');
  const [portDesc, setPortDesc] = useState('');
  const [portServiceId, setPortServiceId] = useState('');
  const [portError, setPortError] = useState('');
  const [portUploading, setPortUploading] = useState(false);

  // Edit existing portfolio sample state
  const [editingSample, setEditingSample] = useState<PortfolioSample | null>(null);
  const [editSampleTitle, setEditSampleTitle] = useState('');
  const [editSampleDesc, setEditSampleDesc] = useState('');
  const [editSampleServiceId, setEditSampleServiceId] = useState('');
  const [editSampleSaving, setEditSampleSaving] = useState(false);

  // Profile editor state
  const [profileDisplayName, setProfileDisplayName] = useState(myProfile?.displayName ?? session.displayName);
  const [profileHandle, setProfileHandle] = useState(myProfile?.handle ?? '');
  const [profileHeadline, setProfileHeadline] = useState(myProfile?.headline ?? '');
  const [profileBio, setProfileBio] = useState(myProfile?.bio ?? '');
  const [profileSkills, setProfileSkills] = useState(myProfile?.skills.join(', ') ?? '');
  const [profileExp, setProfileExp] = useState(String(myProfile?.experienceYears ?? 0));

  // Support state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  useEffect(() => {
    if (myProfile) {
      setProfileDisplayName(myProfile.displayName);
      setProfileHandle(myProfile.handle);
      setProfileHeadline(myProfile.headline);
      setProfileBio(myProfile.bio);
      setProfileSkills(myProfile.skills.join(', '));
      setProfileExp(String(myProfile.experienceYears));
    }
  }, [myProfile]);

  // Manage local Object URLs cleanly for portfolio file previews
  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedFiles]);

  const selectTab = (next: SellerTab) => {
    setTab(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetServiceForm = () => {
    setEditingServiceId(undefined);
    setSvcTitle('');
    setSvcDesc('');
    setSvcCat(state.categories[0]?.id ?? 'cat_thumbnail');
    setSvcPricingType('fixed');
    setSvcBasePrice('499');
    setSvcCurrency('INR');
    setSvcDelivery('2');
    setSvcRevisions('2');
    setSvcPackageDesc('');
    setSvcAddons([]);
    setSvcDeliverables('1280x720 High-Res PNG, Source File');
    setSvcThumb(ASSET_IMAGES.thumbnailArt);
    setSvcStatus('published');
    setSvcErrors([]);
  };

  const startEditService = (svc: ServiceListing) => {
    setEditingServiceId(svc.id);
    setSvcTitle(svc.title);
    setSvcDesc(svc.description);
    setSvcCat(svc.categoryId);
    setSvcPricingType(svc.pricingType);
    setSvcBasePrice(String(svc.basePrice));
    setSvcCurrency(svc.currency);
    setSvcDelivery(String(svc.deliveryDays));
    setSvcRevisions(String(svc.revisionCount));
    setSvcPackageDesc(svc.packageDescription);
    setSvcAddons(svc.optionalAdditionalServices ?? []);
    setSvcDeliverables(svc.deliverables.join(', '));
    setSvcThumb(svc.thumbnailUrl);
    setSvcStatus(svc.status);
    setSvcErrors([]);
    selectTab('create');
  };

  const addAddonRow = () => {
    if (svcAddons.length >= 10) return;
    setSvcAddons((prev) => [
      ...prev,
      {
        id: `addon_${Date.now()}_${prev.length}`,
        title: '',
        description: '',
        extraDays: 0,
        extraPrice: 0,
      },
    ]);
  };

  const updateAddonRow = (
    id: string,
    field: keyof OptionalAdditionalService,
    value: string | number,
  ) => {
    setSvcAddons((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    );
  };

  const removeAddonRow = (id: string) => {
    setSvcAddons((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(svcBasePrice);
    const numericDelivery = Number(svcDelivery);
    const numericRevisions = Number(svcRevisions);

    const check = validateServiceDraft({
      title: svcTitle,
      description: svcDesc,
      categoryId: svcCat,
      pricingType: svcPricingType,
      basePrice: numericPrice,
      deliveryDays: numericDelivery,
      revisionCount: numericRevisions,
      packageDescription: svcPackageDesc,
      optionalAdditionalServices: svcAddons,
    });
    if (!check.valid) {
      setSvcErrors(check.errors);
      return;
    }

    setSvcErrors([]);
    setSvcSaving(true);
    try {
      const res = await createOrUpdateService({
        id: editingServiceId,
        title: svcTitle,
        description: svcDesc,
        categoryId: svcCat,
        pricingType: svcPricingType,
        basePrice: numericPrice,
        currency: svcCurrency,
        deliveryDays: numericDelivery,
        revisionCount: numericRevisions,
        packageDescription: svcPackageDesc,
        optionalAdditionalServices: svcAddons,
        deliverables: svcDeliverables.split(',').map((s) => s.trim()).filter(Boolean),
        thumbnailUrl: svcThumb,
        status: svcStatus,
      });
      if (!res.ok) {
        setSvcErrors([res.error || 'Could not save service.']);
        return;
      }
      resetServiceForm();
      selectTab('services');
    } finally {
      setSvcSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPortError('');
    const list = Array.from(e.target.files ?? []);
    if (!list.length) return;
    const validFiles: File[] = [];
    for (const file of list) {
      const check = validatePortfolioFile(file);
      if (!check.valid) {
        setPortError(check.error || 'Invalid image file.');
        return;
      }
      validFiles.push(file);
    }
    setSelectedFiles((prev) => [...prev, ...validFiles].slice(0, 6));
  };

  const handleUploadPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setPortError('');
    if (!selectedFiles.length) {
      setPortError('Please select at least one JPEG, PNG, or WebP portfolio image (max 5 MB each).');
      return;
    }
    const meta = validatePortfolioMetadata({ title: portTitle, description: portDesc });
    if (!meta.valid) {
      setPortError(meta.errors[0]);
      return;
    }

    setPortUploading(true);
    try {
      const res = await uploadPortfolioSamples({
        files: selectedFiles,
        title: portTitle,
        description: portDesc,
        serviceId: portServiceId || undefined,
      });
      if (!res.ok) {
        setPortError(res.error || 'Upload failed.');
        return;
      }
      setSelectedFiles([]);
      setPortTitle('');
      setPortDesc('');
      setPortServiceId('');
    } finally {
      setPortUploading(false);
    }
  };

  const startEditSample = (sample: PortfolioSample) => {
    setEditingSample(sample);
    setEditSampleTitle(sample.title);
    setEditSampleDesc(sample.description);
    setEditSampleServiceId(sample.serviceId ?? '');
  };

  const handleSaveSampleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSample) return;
    setEditSampleSaving(true);
    try {
      const res = await updatePortfolioSample(editingSample.id, {
        title: editSampleTitle,
        description: editSampleDesc,
        serviceId: editSampleServiceId || undefined,
      });
      if (res.ok) {
        setEditingSample(null);
      }
    } finally {
      setEditSampleSaving(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSellerProfile({
      displayName: profileDisplayName,
      handle: profileHandle,
      headline: profileHeadline,
      bio: profileBio,
      skills: profileSkills.split(',').map((s) => s.trim()).filter(Boolean),
      experienceYears: Math.max(0, Number(profileExp) || 0),
    });
  };

  const navItems: { id: SellerTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'services', label: 'My Services', icon: Briefcase },
    { id: 'create', label: editingServiceId ? 'Edit Service' : 'Create Service', icon: PlusCircle },
    { id: 'portfolio', label: 'Portfolio Samples', icon: ImageIcon },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    ...(showPricing ? [{ id: 'earnings' as const, label: 'Earnings', icon: Wallet }] : []),
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'support', label: 'Support', icon: HelpCircle },
    { id: 'profile', label: 'Creator Profile', icon: User },
  ];

  const completedValue = completedOrders.reduce((sum, o) => sum + o.agreedPrice, 0);

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 bg-[#0B0F1A] border-r border-white/10 p-5 flex-col justify-between gap-6 shrink-0">
        <div className="space-y-6">
          <div className="space-y-1 px-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#22D3EE]">
              <span>Seller Studio</span>
              {myProfile?.isVerified && <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            </div>
            <p className="text-sm font-semibold text-white truncate">{session.displayName}</p>
            <p className="text-xs text-[#64748B] truncate">{session.email}</p>
          </div>

          <nav aria-label="Seller dashboard navigation" className="space-y-1">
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
          {myProfile && (
            <button
              type="button"
              onClick={() => onNavigate(`/seller/${myProfile.sellerId}`)}
              className="w-full min-h-[42px] px-3 py-2 text-xs font-medium text-white bg-[#13192D] hover:bg-[#1B2340] border border-white/10 rounded-lg"
            >
              View Public Storefront
            </button>
          )}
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
            <p className="text-xs font-medium text-[#22D3EE]">Seller Studio</p>
            <p className="text-sm font-semibold text-white truncate">{session.displayName}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetServiceForm();
                selectTab('create');
              }}
              className="px-3 min-h-[40px] accent-gradient-btn text-white text-xs font-medium rounded-lg inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshData()}
              aria-label="Refresh studio"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-white/10 bg-[#0D111C] text-[#94A0B8]"
            >
              <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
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

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">Seller Studio Overview</h1>
                <p className="text-sm text-[#94A0B8]">
                  Manage your gaming services, uploaded portfolio work, and live client orders.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    resetServiceForm();
                    selectTab('create');
                  }}
                  className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                >
                  Publish New Service
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('portfolio')}
                  className="w-full sm:w-auto px-4 min-h-[44px] bg-[#13192D] border border-white/12 text-white text-sm font-medium rounded-lg"
                >
                  Upload Portfolio
                </button>
              </div>
            </div>

            {/* Real Non-Monetary KPIs (Zero Fake Earnings Cards) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Active Services</p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {myServices.filter((s) => s.status === 'published').length}
                </p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Active Orders</p>
                <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">{activeOrders.length}</p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Completed Orders</p>
                <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">{completedOrders.length}</p>
              </div>
              <div className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-1">
                <p className="text-xs text-[#94A0B8]">Portfolio Samples</p>
                <p className="font-mono text-2xl font-bold text-[#C4B5FD] tabular-nums">{myPortfolio.length}</p>
              </div>
            </div>

            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-white">Incoming & Active Orders</h2>
              {myOrders.length === 0 ? (
                <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-2">
                  <Package className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-medium text-white">No incoming orders yet</p>
                  <p className="text-xs text-[#94A0B8] max-w-md mx-auto">
                    Publish your gaming creative services and upload authentic portfolio samples so buyers can discover and hire you.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myOrders.slice(0, 5).map((ord) => (
                    <article
                      key={ord.id}
                      className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-3"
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
                          <h3 className="text-sm sm:text-base font-semibold text-white">{ord.serviceTitleSnapshot}</h3>
                          <p className="text-xs text-[#94A0B8]">Buyer: {ord.customerName}</p>
                        </div>
                        {showPricing && (
                          <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                            {formatCurrency(ord.agreedPrice, ord.currency)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveOrderId(ord.id)}
                        className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-xs font-medium rounded-lg"
                      >
                        Open Order Room
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">All Client Orders ({myOrders.length})</h1>
            {myOrders.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                No client orders received yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((ord) => (
                  <article key={ord.id} className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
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
                          Customer: {ord.customerName} · Due {new Date(ord.deadlineIso).toLocaleDateString()}
                        </p>
                      </div>
                      {showPricing && (
                        <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                          {formatCurrency(ord.agreedPrice, ord.currency)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveOrderId(ord.id)}
                      className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-xs font-medium rounded-lg"
                    >
                      Fulfill & Message
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MY SERVICES */}
        {tab === 'services' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-white">My Services ({myServices.length})</h1>
              <button
                type="button"
                onClick={() => {
                  resetServiceForm();
                  selectTab('create');
                }}
                className="w-full sm:w-auto px-4 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                + Publish Service
              </button>
            </div>

            {myServices.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-3">
                <Briefcase className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-white">No services published yet</p>
                <p className="text-xs text-[#94A0B8] max-w-md mx-auto">
                  Create your first gaming thumbnail, esports logo, stream overlay, or montage editing service listing.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetServiceForm();
                    selectTab('create');
                  }}
                  className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
                >
                  Create First Service
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myServices.map((svc) => (
                  <article
                    key={svc.id}
                    className="glass-panel border border-white/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#0D111C] shrink-0 border border-white/10">
                        <SafeImage src={svc.thumbnailUrl} alt={svc.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-[#22D3EE]">{svc.categoryName}</p>
                        <h3 className="text-sm sm:text-base font-semibold text-white">{svc.title}</h3>
                        <p className="text-xs text-[#94A0B8] tabular-nums">
                          {svc.deliveryDays}d delivery · {svc.revisionCount} revisions · Status:{' '}
                          <span className="capitalize text-white">{svc.status}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditService(svc)}
                        className="w-full sm:w-auto px-4 min-h-[44px] bg-[#13192D] border border-white/12 text-xs font-medium text-white rounded-lg"
                      >
                        Edit Service
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/service/${svc.id}`)}
                        className="w-full sm:w-auto px-4 min-h-[44px] bg-[#0D111C] border border-white/10 text-xs font-medium text-[#22D3EE] rounded-lg"
                      >
                        Preview
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CREATE / EDIT SERVICE WITH FULL PRICING & PACKAGE ARCHITECTURE */}
        {tab === 'create' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  {editingServiceId ? 'Edit Service Listing' : 'Publish New Gaming Service'}
                </h1>
                <p className="text-sm text-[#94A0B8]">
                  Configure package scope, turnaround, revisions, and private future pricing metadata.
                </p>
              </div>
              {editingServiceId && (
                <button
                  type="button"
                  onClick={resetServiceForm}
                  className="text-xs text-[#94A0B8] hover:text-white min-h-[36px]"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => void handleSaveService(e)}
              className="glass-panel border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              {svcErrors.length > 0 && (
                <div
                  role="alert"
                  className="bg-red-950/50 border border-red-500/35 rounded-xl p-3.5 text-xs text-red-200 space-y-1"
                >
                  {svcErrors.map((e) => (
                    <p key={e}>{e}</p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="svc-title" className="text-xs font-medium text-[#CBD5E1] block">
                    Service Title
                  </label>
                  <input
                    id="svc-title"
                    type="text"
                    required
                    value={svcTitle}
                    onChange={(e) => setSvcTitle(e.target.value)}
                    placeholder="e.g., High-CTR Free Fire Ranked Thumbnail Design"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="svc-cat" className="text-xs font-medium text-[#CBD5E1] block">
                    Gaming Category
                  </label>
                  <select
                    id="svc-cat"
                    value={svcCat}
                    onChange={(e) => setSvcCat(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  >
                    {state.categories
                      .filter((c) => c.isEnabled && !c.isArchived)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="svc-status" className="text-xs font-medium text-[#CBD5E1] block">
                    Listing Status
                  </label>
                  <select
                    id="svc-status"
                    value={svcStatus}
                    onChange={(e) => setSvcStatus(e.target.value as 'published' | 'paused' | 'archived')}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  >
                    <option value="published">Published (Visible on Marketplace)</option>
                    <option value="paused">Paused</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="svc-desc" className="text-xs font-medium text-[#CBD5E1] block">
                  Full Service Description
                </label>
                <textarea
                  id="svc-desc"
                  rows={4}
                  required
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  placeholder="Describe your creative workflow, target games (Free Fire, BGMI, Valorant), resolutions, and style..."
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="svc-pkg-desc" className="text-xs font-medium text-[#CBD5E1] block">
                  Package Description (Required)
                </label>
                <textarea
                  id="svc-pkg-desc"
                  rows={2}
                  required
                  value={svcPackageDesc}
                  onChange={(e) => setSvcPackageDesc(e.target.value)}
                  placeholder="Summarize exactly what is included in the base package..."
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>

              {/* Delivery, Revisions & Private Pricing Fields */}
              <div className="bg-[#080B14] border border-white/10 rounded-xl p-4 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-white">Timeline, Revisions & Private Pricing</h2>
                  {!showPricing && (
                    <p className="text-xs text-[#22D3EE]">
                      Pricing is stored privately for future platform phases and stays completely hidden from public pages while FRAGZIVO is free.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="svc-pricing-type" className="text-xs font-medium text-[#CBD5E1] block">
                      Pricing Type
                    </label>
                    <select
                      id="svc-pricing-type"
                      value={svcPricingType}
                      onChange={(e) => setSvcPricingType(e.target.value as PricingType)}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                    >
                      <option value="fixed">Fixed Price</option>
                      <option value="starting_from">Starting From</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="svc-base-price" className="text-xs font-medium text-[#CBD5E1] block">
                      Base Rate ({svcCurrency})
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="svc-base-price"
                        type="number"
                        min={0}
                        max={500000}
                        required
                        value={svcBasePrice}
                        onChange={(e) => setSvcBasePrice(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white font-mono"
                      />
                      <select
                        aria-label="Currency"
                        value={svcCurrency}
                        onChange={(e) => setSvcCurrency(e.target.value as 'INR' | 'USD')}
                        className="min-h-[44px] px-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                      >
                        <option value="INR">INR</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="svc-delivery" className="text-xs font-medium text-[#CBD5E1] block">
                      Delivery Time (Days)
                    </label>
                    <input
                      id="svc-delivery"
                      type="number"
                      min={1}
                      max={90}
                      required
                      value={svcDelivery}
                      onChange={(e) => setSvcDelivery(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="svc-revisions" className="text-xs font-medium text-[#CBD5E1] block">
                      Revision Count
                    </label>
                    <input
                      id="svc-revisions"
                      type="number"
                      min={0}
                      max={20}
                      required
                      value={svcRevisions}
                      onChange={(e) => setSvcRevisions(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Additional Services */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#CBD5E1]">Optional Additional Services (Add-ons)</p>
                    <p className="text-[11px] text-[#64748B]">e.g., Editable PSD source file, Express 24h delivery, Extra concept</p>
                  </div>
                  <button
                    type="button"
                    onClick={addAddonRow}
                    disabled={svcAddons.length >= 10}
                    className="px-3 min-h-[38px] bg-[#13192D] border border-[#8B5CF6]/40 text-xs text-white rounded-lg inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option</span>
                  </button>
                </div>

                {svcAddons.map((addon) => (
                  <div
                    key={addon.id}
                    className="bg-[#080B14] border border-white/10 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                  >
                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-[11px] text-[#94A0B8] block">Add-on Title</label>
                      <input
                        type="text"
                        value={addon.title}
                        onChange={(e) => updateAddonRow(addon.id, 'title', e.target.value)}
                        placeholder="Source PSD File"
                        className="w-full min-h-[40px] px-3 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-[11px] text-[#94A0B8] block">Short Note</label>
                      <input
                        type="text"
                        value={addon.description}
                        onChange={(e) => updateAddonRow(addon.id, 'description', e.target.value)}
                        placeholder="Layered editable file"
                        className="w-full min-h-[40px] px-3 bg-[#070912] border border-white/12 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-[#94A0B8] block">Extra Days</label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={addon.extraDays}
                        onChange={(e) => updateAddonRow(addon.id, 'extraDays', Number(e.target.value))}
                        className="w-full min-h-[40px] px-2.5 bg-[#070912] border border-white/12 rounded-lg text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2 flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <label className="text-[11px] text-[#94A0B8] block">Rate</label>
                        <input
                          type="number"
                          min={0}
                          max={500000}
                          value={addon.extraPrice}
                          onChange={(e) => updateAddonRow(addon.id, 'extraPrice', Number(e.target.value))}
                          className="w-full min-h-[40px] px-2 bg-[#070912] border border-white/12 rounded-lg text-xs text-white font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAddonRow(addon.id)}
                        aria-label="Remove add-on"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-white/10 text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="svc-deliverables" className="text-xs font-medium text-[#CBD5E1] block">
                  Deliverables (comma-separated)
                </label>
                <input
                  id="svc-deliverables"
                  type="text"
                  value={svcDeliverables}
                  onChange={(e) => setSvcDeliverables(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="svc-cover" className="text-xs font-medium text-[#CBD5E1] block">
                  Category Cover Visual
                </label>
                <select
                  id="svc-cover"
                  value={svcThumb}
                  onChange={(e) => setSvcThumb(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                >
                  {GAMING_COVER_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={svcSaving}
                className="w-full sm:w-auto px-6 min-h-[46px] accent-gradient-btn disabled:opacity-50 text-white text-sm font-medium rounded-lg"
              >
                {svcSaving
                  ? 'Saving to Firestore...'
                  : editingServiceId
                    ? 'Save Service Updates'
                    : 'Publish Service'}
              </button>
            </form>
          </div>
        )}

        {/* GENUINE SELLER PORTFOLIO & SAMPLE UPLOAD STUDIO */}
        {tab === 'portfolio' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">Portfolio & Sample Studio</h1>
              <p className="text-sm text-[#94A0B8]">
                Upload genuine gaming thumbnails, logos, overlays, banners, or video frames (JPEG, PNG, or WebP, max 5 MB each).
              </p>
            </div>

            <form
              onSubmit={(e) => void handleUploadPortfolio(e)}
              className="glass-panel border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                <span>Upload Genuine Portfolio Samples</span>
              </h2>

              {portError && (
                <div role="alert" className="bg-red-950/50 border border-red-500/35 rounded-lg p-3 text-xs text-red-200">
                  {portError}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="portfolio-files"
                  className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-white/15 hover:border-[#22D3EE]/50 rounded-xl p-6 cursor-pointer bg-[#070912]/60 text-center transition-colors"
                >
                  <ImageIcon className="w-6 h-6 text-[#8B5CF6]" aria-hidden="true" />
                  <span className="text-sm font-medium text-white">
                    Tap to choose one or more portfolio images
                  </span>
                  <span className="text-xs text-[#64748B]">JPEG, PNG, or WebP · Up to 5 MB per image · Max 6 per upload</span>
                  <input
                    id="portfolio-files"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {previewUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                    {previewUrls.map((url, idx) => (
                      <div key={url} className="relative rounded-lg overflow-hidden border border-white/15 bg-[#0D111C]">
                        <img src={url} alt={`Preview ${idx + 1}`} className="w-full aspect-[16/10] object-cover" />
                        <button
                          type="button"
                          onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove selected image ${idx + 1}`}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/80 text-white flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <p className="text-[11px] text-[#94A0B8] px-2 py-1 truncate">
                          {selectedFiles[idx]?.name} ({((selectedFiles[idx]?.size ?? 0) / 1024 / 1024).toFixed(2)} MB)
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="port-title" className="text-xs font-medium text-[#CBD5E1] block">
                    Sample Title
                  </label>
                  <input
                    id="port-title"
                    type="text"
                    required
                    value={portTitle}
                    onChange={(e) => setPortTitle(e.target.value)}
                    placeholder="e.g., Free Fire Booyah Cup Finals Thumbnail"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="port-service" className="text-xs font-medium text-[#CBD5E1] block">
                    Related Service (Optional)
                  </label>
                  <select
                    id="port-service"
                    value={portServiceId}
                    onChange={(e) => setPortServiceId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  >
                    <option value="">General Creator Portfolio</option>
                    {myServices.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="port-desc" className="text-xs font-medium text-[#CBD5E1] block">
                  Short Description
                </label>
                <textarea
                  id="port-desc"
                  rows={2}
                  required
                  value={portDesc}
                  onChange={(e) => setPortDesc(e.target.value)}
                  placeholder="Describe tools used, resolution, or gaming channel outcome..."
                  className="w-full px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={portUploading || selectedFiles.length === 0}
                className="w-full sm:w-auto px-6 min-h-[46px] accent-gradient-btn disabled:opacity-50 text-white text-sm font-medium rounded-lg"
              >
                {portUploading ? 'Uploading to Firebase Storage...' : 'Upload Portfolio Sample'}
              </button>
            </form>

            {/* Uploaded Portfolio Samples Gallery */}
            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-white">
                Your Uploaded Samples ({myPortfolio.length})
              </h2>
              {myPortfolio.length === 0 ? (
                <div className="glass-panel border border-white/10 rounded-xl p-8 text-center space-y-2">
                  <ImageIcon className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-medium text-white">No portfolio samples uploaded yet</p>
                  <p className="text-xs text-[#94A0B8] max-w-md mx-auto">
                    Upload your real gaming design or editing samples above. They will appear automatically on your public profile and linked service pages.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myPortfolio.map((sample) => (
                    <article
                      key={sample.id}
                      className="glass-panel border border-white/10 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[16/10] bg-[#0D111C]">
                        <SafeImage
                          src={sample.imageUrl}
                          alt={sample.title}
                          fallbackTitle={sample.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-white">{sample.title}</h3>
                          <p className="text-xs text-[#94A0B8] leading-relaxed">{sample.description}</p>
                          {sample.serviceTitle && (
                            <p className="text-[11px] text-[#22D3EE]">Linked: {sample.serviceTitle}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => startEditSample(sample)}
                            className="flex-1 min-h-[40px] px-3 bg-[#13192D] border border-white/12 text-xs font-medium text-white rounded-lg inline-flex items-center justify-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePortfolioSample(sample.id)}
                            className="flex-1 min-h-[40px] px-3 bg-red-950/30 border border-red-500/30 text-xs font-medium text-red-200 rounded-lg inline-flex items-center justify-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* MESSAGES */}
        {tab === 'messages' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Client Order Messages</h1>
            {myOrders.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                Client order message threads will appear here once buyers place orders.
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((ord) => {
                  const last = ord.messages[ord.messages.length - 1];
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setActiveOrderId(ord.id)}
                      className="w-full text-left glass-panel hover:bg-[#141A2E] border border-white/10 rounded-xl p-4 sm:p-5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-white">{ord.customerName}</span>
                        <span className="font-mono text-[#94A0B8]">{ord.orderCode}</span>
                      </div>
                      <p className="text-xs text-[#22D3EE]">{ord.serviceTitleSnapshot}</p>
                      <p className="text-xs text-[#94A0B8] truncate">
                        {last ? `${last.senderName}: ${last.text}` : 'Tap to open order chat'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* EARNINGS (Strictly gated — only visible if Admin enables paymentsEnabled) */}
        {tab === 'earnings' && showPricing && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Earnings Summary</h1>
            <div className="glass-panel border border-white/10 rounded-xl p-6 space-y-2">
              <p className="text-xs text-[#94A0B8]">Completed Order Value</p>
              <p className="font-mono text-3xl font-bold text-white tabular-nums">
                {formatCurrency(completedValue, 'INR')}
              </p>
            </div>
          </div>
        )}

        {/* REVIEWS */}
        {tab === 'reviews' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Verified Customer Reviews ({myReviews.length})</h1>
            {myReviews.length === 0 ? (
              <div className="glass-panel border border-white/10 rounded-xl p-8 text-center text-sm text-[#94A0B8]">
                No verified reviews yet. Reviews appear after buyers approve completed deliveries.
              </div>
            ) : (
              <div className="space-y-3">
                {myReviews.map((r) => (
                  <article key={r.id} className="glass-panel border border-white/10 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">{r.customerName}</span>
                      <span className="font-mono text-amber-400">{r.rating.toFixed(1)} / 5.0</span>
                    </div>
                    <p className="text-sm text-[#CBD5E1]">{r.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* NOTIFICATIONS */}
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
                      <p className="text-xs text-[#94A0B8]">{n.message}</p>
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

        {/* SUPPORT */}
        {tab === 'support' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Creator Support & Verification</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (ticketSubject.trim().length < 4 || ticketMessage.trim().length < 10) return;
                void createSupportTicket({
                  subject: ticketSubject,
                  category: 'Seller Support',
                  message: ticketMessage,
                });
                setTicketSubject('');
                setTicketMessage('');
              }}
              className="glass-panel border border-white/10 rounded-xl p-5 space-y-4"
            >
              <input
                type="text"
                required
                minLength={4}
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Subject (e.g., Request Verified Creator Badge)"
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
              <textarea
                rows={3}
                required
                minLength={10}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Include details or links to your gaming creator work..."
                className="w-full px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                Submit Support Request
              </button>
            </form>
          </div>
        )}

        {/* PROFILE */}
        {tab === 'profile' && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Creator Public Profile</h1>
            <form
              onSubmit={(e) => void handleProfileSave(e)}
              className="glass-panel border border-white/10 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prof-name" className="text-xs font-medium text-[#CBD5E1] block">
                    Display Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={profileDisplayName}
                    onChange={(e) => setProfileDisplayName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prof-handle" className="text-xs font-medium text-[#CBD5E1] block">
                    Creator Handle
                  </label>
                  <input
                    id="prof-handle"
                    type="text"
                    required
                    value={profileHandle}
                    onChange={(e) => setProfileHandle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-headline" className="text-xs font-medium text-[#CBD5E1] block">
                  Headline
                </label>
                <input
                  id="prof-headline"
                  type="text"
                  value={profileHeadline}
                  onChange={(e) => setProfileHeadline(e.target.value)}
                  placeholder="Free Fire Thumbnail Artist & Esports Montage Editor"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-bio" className="text-xs font-medium text-[#CBD5E1] block">
                  Bio
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prof-skills" className="text-xs font-medium text-[#CBD5E1] block">
                    Skills (comma-separated)
                  </label>
                  <input
                    id="prof-skills"
                    type="text"
                    value={profileSkills}
                    onChange={(e) => setProfileSkills(e.target.value)}
                    placeholder="Photoshop, Blender, Premiere Pro, After Effects"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prof-exp" className="text-xs font-medium text-[#CBD5E1] block">
                    Years of Experience
                  </label>
                  <input
                    id="prof-exp"
                    type="number"
                    min={0}
                    max={40}
                    value={profileExp}
                    onChange={(e) => setProfileExp(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
              <p className="text-xs text-[#64748B]">
                Verified Creator status is reviewed and assigned exclusively by FRAGZIVO administrators.
              </p>
              <button
                type="submit"
                className="w-full sm:w-auto px-6 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                Save Creator Profile
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (h-14) */}
      <nav
        aria-label="Seller mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0B0F1A]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
      >
        {[
          { id: 'overview' as const, label: 'Home', icon: LayoutDashboard },
          { id: 'orders' as const, label: 'Orders', icon: Package },
          { id: 'services' as const, label: 'Services', icon: Briefcase },
          { id: 'portfolio' as const, label: 'Portfolio', icon: ImageIcon },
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
            ['create', 'messages', 'reviews', 'notifications', 'support', 'profile'].includes(tab)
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
          <div className="w-full bg-[#0B0F1A] border-t border-white/12 rounded-t-2xl p-5 space-y-2.5 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <p className="text-sm font-semibold text-white">Seller Studio Menu</p>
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
                { id: 'create', label: 'Create / Edit Service', icon: PlusCircle },
                { id: 'messages', label: 'Client Messages', icon: MessageSquare },
                { id: 'reviews', label: 'Verified Reviews', icon: Star },
                { id: 'notifications', label: 'Notifications', icon: Bell },
                { id: 'support', label: 'Support & Verification', icon: HelpCircle },
                { id: 'profile', label: 'Creator Profile', icon: User },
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
            <button
              type="button"
              onClick={() => void logout().then(() => onNavigate('/'))}
              className="w-full min-h-[46px] px-4 rounded-xl bg-red-950/30 border border-red-500/30 text-sm font-medium text-red-200 flex items-center gap-3"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Edit Portfolio Sample Modal */}
      {editingSample && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSaveSampleEdit(e)}
            className="w-full sm:max-w-lg bg-[#0B0F1A] border border-white/12 rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Edit Portfolio Sample</h2>
              <button
                type="button"
                onClick={() => setEditingSample(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A0B8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD5E1] block">Sample Title</label>
              <input
                type="text"
                required
                value={editSampleTitle}
                onChange={(e) => setEditSampleTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD5E1] block">Short Description</label>
              <textarea
                rows={3}
                required
                value={editSampleDesc}
                onChange={(e) => setEditSampleDesc(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD5E1] block">Related Service</label>
              <select
                value={editSampleServiceId}
                onChange={(e) => setEditSampleServiceId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              >
                <option value="">General Creator Portfolio</option>
                {myServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={editSampleSaving}
                className="flex-1 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
              >
                {editSampleSaving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => setEditingSample(null)}
                className="px-4 min-h-[44px] bg-[#13192D] border border-white/10 text-sm text-[#CBD5E1] rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {activeOrder && (
        <OrderRoomModal
          order={activeOrder}
          viewAs="seller"
          onClose={() => setActiveOrderId(null)}
        />
      )}
    </div>
  );
}
