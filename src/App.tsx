import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AuthPage } from './components/AuthPage';
import { CategoriesPage } from './components/CategoriesPage';
import { CustomerDashboard } from './components/CustomerDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExplorePage } from './components/ExplorePage';
import { HomePage } from './components/HomePage';
import { Footer, Navbar } from './components/LayoutChrome';
import { PublicInfoPages } from './components/PublicInfoPages';
import { SellerDashboard } from './components/SellerDashboard';
import { SellerProfilePage } from './components/SellerProfilePage';
import { ServiceDetailPage } from './components/ServiceDetailPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';

function parseHashRoute(): string {
  const raw = window.location.hash.replace(/^#/, '');
  return raw && raw.startsWith('/') ? raw : '/';
}

function AppShell() {
  const { state, session, toast, clearToast } = useMarketplace();
  const [route, setRoute] = useState<string>(() => parseHashRoute());
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState('all');

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((path: string) => {
    window.location.hash = `#${path}`;
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleHeroSearch = (q: string) => {
    setExploreQuery(q);
    setExploreCategory('all');
    navigate('/explore');
  };

  const handleSelectCategory = (catId: string) => {
    setExploreCategory(catId);
    setExploreQuery('');
    navigate('/explore');
  };

  const isSuperAdmin =
    session.mode === 'firebase' &&
    session.adminVerifiedByServer &&
    (session.role === 'super_admin' || session.role === 'admin');
  const showMaintenanceGate =
    state.controls.maintenanceMode && !isSuperAdmin && route !== '/login';

  const renderRoute = () => {
    if (showMaintenanceGate) {
      return (
        <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-5">
          <h1 className="text-3xl font-bold text-white">Scheduled Platform Maintenance</h1>
          <p className="text-sm text-[#94A0B8] leading-relaxed">
            FRAGZIVO is currently undergoing scheduled maintenance. Active orders remain safely
            preserved. Please check back shortly.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-4 min-h-[44px] bg-[#0D111C] border border-white/12 text-xs font-medium text-white rounded-lg"
          >
            Administrator Sign In
          </button>
        </div>
      );
    }

    if (route === '/' || route === '') {
      return (
        <HomePage
          onNavigate={navigate}
          onSearchSubmit={handleHeroSearch}
          onSelectCategory={handleSelectCategory}
        />
      );
    }
    if (route === '/explore') {
      return (
        <ExplorePage
          key={`${exploreCategory}-${exploreQuery}`}
          initialQuery={exploreQuery}
          initialCategoryId={exploreCategory}
          onNavigate={navigate}
        />
      );
    }
    if (route === '/categories') {
      return <CategoriesPage onSelectCategory={handleSelectCategory} />;
    }
    if (route.startsWith('/service/')) {
      const id = route.slice('/service/'.length);
      return <ServiceDetailPage serviceId={id} onNavigate={navigate} />;
    }
    if (route.startsWith('/seller/')) {
      const id = route.slice('/seller/'.length);
      return <SellerProfilePage sellerId={id} onNavigate={navigate} />;
    }
    if (route === '/login' || route === '/register') {
      return <AuthPage onNavigate={navigate} />;
    }
    if (route === '/dashboard/customer') {
      if (session.mode !== 'firebase') return <AuthPage onNavigate={navigate} />;
      return <CustomerDashboard onNavigate={navigate} />;
    }
    if (route === '/dashboard/seller') {
      if (session.mode !== 'firebase') return <AuthPage onNavigate={navigate} />;
      if (session.role !== 'seller' && !isSuperAdmin) {
        return <CustomerDashboard onNavigate={navigate} />;
      }
      return <SellerDashboard onNavigate={navigate} />;
    }
    if (route === '/dashboard/admin') {
      if (!isSuperAdmin) return <AuthPage onNavigate={navigate} />;
      return <AdminDashboard onNavigate={navigate} />;
    }
    if (
      route === '/how-it-works' ||
      route === '/about' ||
      route === '/contact' ||
      route === '/faq' ||
      route === '/help' ||
      route === '/terms' ||
      route === '/privacy' ||
      route === '/refund-policy'
    ) {
      return <PublicInfoPages page={route.slice(1) as any} onNavigate={navigate} />;
    }

    return (
      <HomePage
        onNavigate={navigate}
        onSearchSubmit={handleHeroSearch}
        onSelectCategory={handleSelectCategory}
      />
    );
  };

  const isDashboard = route.startsWith('/dashboard/');

  return (
    <div className="min-h-screen flex flex-col bg-[#070912] text-[#F8FAFC] overflow-x-hidden">
      <Navbar currentPath={route} onNavigate={navigate} />

      <div className="flex-1">{renderRoute()}</div>

      {!isDashboard && <Footer onNavigate={navigate} />}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 sm:max-w-md px-4 py-3 rounded-xl border text-sm flex items-center gap-3 shadow-lg ${
            toast.tone === 'error'
              ? 'bg-[#1F1218] border-red-500/45 text-red-100'
              : toast.tone === 'success'
                ? 'bg-[#0D1E18] border-emerald-500/45 text-emerald-100'
                : 'bg-[#11162B] border-[#22D3EE]/45 text-white'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="p-1.5 text-white/70 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceProvider>
        <AppShell />
      </MarketplaceProvider>
    </ErrorBoundary>
  );
}
