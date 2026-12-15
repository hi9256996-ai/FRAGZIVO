import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { state, session } = useMarketplace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const activeHomepageAnnouncement =
    state.controls.announcementDisplay && !bannerDismissed
      ? state.announcements.find((a) => a.status === 'published' && a.showOnHomepage)
      : undefined;

  const dashboardPath =
    session.adminVerifiedByServer && (session.role === 'super_admin' || session.role === 'admin')
      ? '/dashboard/admin'
      : session.role === 'seller'
        ? '/dashboard/seller'
        : '/dashboard/customer';

  const primaryCtaLabel =
    session.role === 'guest'
      ? 'Sign In'
      : session.adminVerifiedByServer && (session.role === 'super_admin' || session.role === 'admin')
        ? 'Admin Panel'
        : session.role === 'seller'
          ? 'Seller Studio'
          : 'Dashboard';

  const navLinks = [
    { label: 'Explore', path: '/explore' },
    { label: 'Categories', path: '/categories' },
    { label: 'How It Works', path: '/how-it-works' },
    { label: 'About', path: '/about' },
    { label: 'Help', path: '/help' },
  ];

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="sticky top-0 z-40">
      {activeHomepageAnnouncement && (
        <div className="bg-[#111526] border-b border-white/10 px-4 h-8 sm:h-9 flex items-center justify-center gap-3 text-xs text-[#CBD5E1]">
          <p className="truncate max-w-4xl">
            <span className="font-semibold text-white">{activeHomepageAnnouncement.title}</span>
            <span className="mx-2 text-[#64748B]" aria-hidden="true">·</span>
            <span>{activeHomepageAnnouncement.message}</span>
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="text-[#94A0B8] hover:text-white p-1 shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <header className="bg-[#070912]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] rounded"
          >
            {state.settings.siteName}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A0B8]"
          >
            {navLinks.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(item.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-white border-[#22D3EE]'
                      : 'border-transparent hover:text-white hover:border-white/25'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleLink(session.role === 'guest' ? '/login' : dashboardPath)}
              className="px-4 min-h-[40px] sm:min-h-[42px] text-sm font-medium text-white accent-gradient-btn rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070912]"
            >
              {primaryCtaLabel}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#CBD5E1] hover:text-white rounded-lg border border-white/10 bg-[#0D111C]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-white/10 bg-[#0B0F1A] px-4 py-3 flex flex-col gap-1"
          >
            {navLinks.map((item) => (
              <a
                key={item.path}
                href={`#${item.path}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                className={`px-3 min-h-[44px] flex items-center text-sm font-medium rounded-lg ${
                  currentPath === item.path
                    ? 'bg-[#7C3AED]/20 text-white border border-[#8B5CF6]/40'
                    : 'text-[#94A0B8] hover:text-white'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>
    </div>
  );
}

export function Footer({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { state } = useMarketplace();
  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-white/10 bg-[#0A0D17] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <p className="font-display text-lg font-bold tracking-tight text-white">
            {state.settings.siteName}
          </p>
          <p className="text-sm text-[#94A0B8] max-w-md leading-relaxed">
            {state.settings.tagline} {state.settings.description}
          </p>
          <p className="text-xs text-[#64748B] max-w-md leading-relaxed">
            {state.settings.footerNote}
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Marketplace</h3>
          <ul className="space-y-2 text-sm text-[#94A0B8]">
            <li><a href="#/explore" onClick={go('/explore')} className="hover:text-white transition-colors">Explore Services</a></li>
            <li><a href="#/categories" onClick={go('/categories')} className="hover:text-white transition-colors">All Categories</a></li>
            <li><a href="#/how-it-works" onClick={go('/how-it-works')} className="hover:text-white transition-colors">How It Works</a></li>
            <li><a href="#/about" onClick={go('/about')} className="hover:text-white transition-colors">About FRAGZIVO</a></li>
            <li><a href="#/login" onClick={go('/login')} className="hover:text-white transition-colors">Creator & Buyer Access</a></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Support & Policies</h3>
          <ul className="space-y-2 text-sm text-[#94A0B8]">
            <li><a href="#/help" onClick={go('/help')} className="hover:text-white transition-colors">Help Center</a></li>
            <li><a href="#/faq" onClick={go('/faq')} className="hover:text-white transition-colors">FAQ</a></li>
            <li><a href="#/contact" onClick={go('/contact')} className="hover:text-white transition-colors">Contact Support</a></li>
            <li><a href="#/terms" onClick={go('/terms')} className="hover:text-white transition-colors">Terms and Conditions</a></li>
            <li><a href="#/privacy" onClick={go('/privacy')} className="hover:text-white transition-colors">Privacy Policy</a></li>
            <li><a href="#/refund-policy" onClick={go('/refund-policy')} className="hover:text-white transition-colors">Order & Cancellation Policy</a></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <p>© {new Date().getFullYear()} {state.settings.siteName}. All rights reserved.</p>
          <p>Contact: {state.settings.contactEmail}</p>
        </div>
      </div>
    </footer>
  );
}
