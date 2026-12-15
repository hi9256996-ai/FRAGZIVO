import { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, Wrench } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

export function AuthPage({ onNavigate }: AuthPageProps) {
  const { state, session, signInWithGoogle, logout } = useMarketplace();
  const [accountType, setAccountType] = useState<'customer' | 'seller'>('customer');
  const [busy, setBusy] = useState(false);

  // Route authenticated Firebase users automatically to their verified dashboard
  useEffect(() => {
    if (session.mode === 'firebase' && busy) {
      setBusy(false);
      if (session.adminVerifiedByServer && (session.role === 'super_admin' || session.role === 'admin')) {
        onNavigate('/dashboard/admin');
      } else if (session.role === 'seller') {
        onNavigate('/dashboard/seller');
      } else {
        onNavigate('/dashboard/customer');
      }
    }
  }, [busy, onNavigate, session.adminVerifiedByServer, session.mode, session.role]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    try {
      await signInWithGoogle(accountType);
    } finally {
      setBusy(false);
    }
  };

  const resolvedDashboardPath =
    session.adminVerifiedByServer && (session.role === 'super_admin' || session.role === 'admin')
      ? '/dashboard/admin'
      : session.role === 'seller'
        ? '/dashboard/seller'
        : '/dashboard/customer';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Sign In or Register on FRAGZIVO
        </h1>
        <p className="text-sm text-[#94A0B8] leading-relaxed">
          Free authentication powered by Firebase. Register as a gaming customer or creative service
          seller to publish services, upload portfolio samples, and track real orders.
        </p>
      </div>

      {session.role !== 'guest' && (
        <div className="glass-panel border border-[#22D3EE]/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold text-white">
              Signed in as {session.displayName} ({session.role.replace('_', ' ')})
            </p>
            <p className="text-xs text-[#94A0B8]">{session.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate(resolvedDashboardPath)}
              className="px-4 min-h-[44px] text-xs font-medium accent-gradient-btn text-white rounded-lg"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 min-h-[44px] text-xs font-medium bg-[#0D111C] border border-white/12 text-[#CBD5E1] rounded-lg hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Firebase Google Authentication */}
        <section className="lg:col-span-7 glass-panel border border-white/12 rounded-2xl p-6 sm:p-7 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-white">Continue with Google</h2>
            <p className="text-sm text-[#94A0B8]">
              Select your account role for first-time registration. Returning accounts keep their verified Firebase role automatically.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#CBD5E1]">Public account type</p>
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#070912] border border-white/10 rounded-xl">
              <button
                type="button"
                onClick={() => setAccountType('customer')}
                className={`min-h-[44px] px-3 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
                  accountType === 'customer'
                    ? 'accent-gradient-btn text-white'
                    : 'text-[#94A0B8] hover:text-white'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Customer</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType('seller')}
                className={`min-h-[44px] px-3 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
                  accountType === 'seller'
                    ? 'accent-gradient-btn text-white'
                    : 'text-[#94A0B8] hover:text-white'
                }`}
              >
                <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Seller</span>
              </button>
            </div>
          </div>

          {!state.controls.newUserRegistration && accountType === 'customer' && (
            <p className="text-xs text-amber-300">
              New customer registration is currently paused by the administrator.
            </p>
          )}
          {!state.controls.sellerRegistration && accountType === 'seller' && (
            <p className="text-xs text-amber-300">
              New seller registration is currently paused by the administrator.
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[48px] px-4 accent-gradient-btn disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-all"
          >
            {busy
              ? 'Opening Google Sign-In...'
              : `Continue with Google as ${accountType === 'seller' ? 'Seller / Creator' : 'Customer / Buyer'}`}
          </button>
        </section>

        {/* Security & Role Governance Information (No Public Admin Backdoor) */}
        <aside className="lg:col-span-5 glass-panel border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 text-white">
            <ShieldCheck className="w-5 h-5 text-[#22D3EE]" aria-hidden="true" />
            <h2 className="text-base font-semibold">Account Security & Governance</h2>
          </div>

          <ul className="space-y-3.5 text-xs text-[#94A0B8] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#CBD5E1]">Backend-verified roles:</strong> Customer and Seller profiles are persisted in Cloud Firestore with strict owner-only write rules.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#CBD5E1]">Protected Super Admin access:</strong> Administrative access is restricted to verified Firebase Auth claims and the server-enforced Firestore admin registry. Public users cannot self-assign admin privileges.
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
