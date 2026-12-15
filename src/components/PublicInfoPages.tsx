import { useState } from 'react';
import { useMarketplace } from '../context/MarketplaceContext';

interface PublicInfoPageProps {
  page:
    | 'how-it-works'
    | 'about'
    | 'contact'
    | 'faq'
    | 'help'
    | 'terms'
    | 'privacy'
    | 'refund-policy';
  onNavigate: (path: string) => void;
}

const FAQ_ITEMS = [
  {
    q: 'Is FRAGZIVO completely free to use during launch?',
    a: 'Yes. Customer registration, seller registration, service publishing, portfolio uploads, and order tracking are completely free during launch.',
  },
  {
    q: 'Are online payments or fees active right now?',
    a: 'No. Payment collection, commissions, memberships, paid featured listings, and advertisements are disabled during our free launch phase. FRAGZIVO does not collect or store payment credentials.',
  },
  {
    q: 'How do creator portfolios and service listings work?',
    a: 'Every service and portfolio sample displayed on FRAGZIVO is published directly by a registered gaming creator. FRAGZIVO never generates fake reviews, fake orders, or placeholder portfolio entries.',
  },
  {
    q: 'How do revisions and order disputes work?',
    a: 'Each service clearly lists its delivery timeline and included revision count. Customers can track progress, communicate in the order room, request revisions within scope, or open a dispute for administrator review.',
  },
  {
    q: 'How do sellers receive a Verified badge?',
    a: 'Registered sellers can build their portfolio and request verification through Support. Only authorized administrators can grant Verified Creator status after reviewing authentic work.',
  },
];

export function PublicInfoPages({ page, onNavigate }: PublicInfoPageProps) {
  const { state, session, createSupportTicket } = useMarketplace();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General Support');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 4 || message.trim().length < 10) return;
    await createSupportTicket({ subject, category, message });
    setSubject('');
    setMessage('');
    setSubmitted(true);
  };

  if (page === 'how-it-works') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="space-y-3 border-b border-white/10 pb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-white">How FRAGZIVO Works</h1>
          <p className="text-base text-[#94A0B8] max-w-2xl">
            Structured collaboration workflows built for gaming channels, streamers, esports teams, and specialist gaming designers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="glass-panel border border-white/10 rounded-2xl p-6 sm:p-7 space-y-4">
            <h2 className="text-xl font-semibold text-white">For Customers & Gaming Channels</h2>
            <ol className="space-y-3 text-sm text-[#CBD5E1] list-decimal list-inside">
              <li>Browse 10 gaming service categories or compare services side-by-side.</li>
              <li>Review creator portfolios, delivery timelines, and included revisions.</li>
              <li>Submit a structured order brief with your channel and game references.</li>
              <li>Track real-time order status milestones and message inside the order room.</li>
              <li>Approve final deliverables and leave a verified review upon completion.</li>
            </ol>
          </section>

          <section className="glass-panel border border-white/10 rounded-2xl p-6 sm:p-7 space-y-4">
            <h2 className="text-xl font-semibold text-white">For Sellers & Gaming Creators</h2>
            <ol className="space-y-3 text-sm text-[#CBD5E1] list-decimal list-inside">
              <li>Register free with Google and complete your creator profile.</li>
              <li>Upload genuine gaming portfolio samples (thumbnails, logos, overlays, banners).</li>
              <li>Publish service listings with delivery times, revision counts, and package details.</li>
              <li>Accept incoming briefs, communicate clearly, and deliver final assets.</li>
              <li>Build verified reviews tied directly to completed orders.</li>
            </ol>
          </section>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/explore')}
            className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
          >
            Explore Marketplace
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-5 min-h-[44px] bg-[#0D111C] border border-white/12 text-white text-sm font-medium rounded-lg"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  if (page === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="space-y-3 border-b border-white/10 pb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-white">About {state.settings.siteName}</h1>
          <p className="text-base text-[#22D3EE]">{state.settings.tagline}</p>
        </div>
        <div className="space-y-5 text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
          <p>{state.settings.description}</p>
          <p>
            Gaming creators rely on specialist talent — Free Fire and YouTube thumbnail artists, esports logo designers, stream overlay engineers, and montage video editors who understand gaming culture and visual pacing.
          </p>
          <p>
            FRAGZIVO connects gaming creators and clients in a focused, free-launch workspace backed by live Firebase data, genuine creator portfolios, and transparent order tracking.
          </p>
        </div>
      </div>
    );
  }

  if (page === 'contact') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="space-y-2 border-b border-white/10 pb-6">
          <h1 className="text-3xl font-bold text-white">Contact Support</h1>
          <p className="text-sm text-[#94A0B8]">
            Reach our support desk directly at{' '}
            <span className="text-white font-mono">{state.settings.contactEmail}</span> or submit a ticket below.
          </p>
        </div>

        {session.role === 'guest' ? (
          <div className="glass-panel border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">Sign in to open a tracked support ticket</h2>
            <p className="text-sm text-[#94A0B8]">
              Sign in with Google so our support team can reply directly inside your dashboard.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
            >
              Sign In
            </button>
          </div>
        ) : submitted ? (
          <div className="bg-[#0D1E18] border border-emerald-500/35 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">Support Ticket Logged</h2>
            <p className="text-sm text-[#CBD5E1]">
              Your request has been saved to the FRAGZIVO Support Queue for review.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="px-4 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleContact(e)} className="glass-panel border border-white/10 rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="contact-subject" className="block text-sm font-medium text-white">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                minLength={4}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-category" className="block text-sm font-medium text-white">
                Topic
              </label>
              <select
                id="contact-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              >
                <option value="General Support">General Support</option>
                <option value="Order Assistance">Order Assistance</option>
                <option value="Seller Verification">Seller Verification</option>
                <option value="Report Abuse">Report Abuse or Policy Violation</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-message" className="block text-sm font-medium text-white">
                Details
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include your Order ID or account details if applicable..."
                className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/12 rounded-lg text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="px-5 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg"
            >
              Submit Support Ticket
            </button>
          </form>
        )}
      </div>
    );
  }

  if (page === 'faq' || page === 'help') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white">
              {page === 'help' ? 'Help Center' : 'Frequently Asked Questions'}
            </h1>
            <p className="text-sm text-[#94A0B8]">
              Clear answers covering free launch orders, creator portfolios, revisions, and verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/contact')}
            className="px-4 min-h-[44px] accent-gradient-btn text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
          >
            Contact Support
          </button>
        </div>

        <div className="divide-y divide-white/10 border-t border-b border-white/10">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="py-6 space-y-2">
              <h2 className="text-base font-semibold text-white">{item.q}</h2>
              <p className="text-sm text-[#94A0B8] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const policyMap = {
    terms: {
      title: 'Terms and Conditions',
      sections: [
        [
          '1. Platform Role (Free Launch)',
          'FRAGZIVO provides discovery, portfolio hosting, order tracking, revision management, and messaging tools connecting independent gaming creators and customers. During our free launch phase, platform payments and fees are disabled.',
        ],
        [
          '2. Account Integrity & Roles',
          'Users may register as Customers or Sellers via Firebase Authentication. Administrative roles are enforced strictly through backend Firebase security rules and cannot be self-assigned during public registration.',
        ],
        [
          '3. Future Policy Updates',
          'Any future platform features or optional commercial tools remain disabled until explicitly announced to users prior to their effective date.',
        ],
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      sections: [
        [
          '1. Data Protection & PII Isolation',
          'Private account information (such as email addresses and saved preferences) is isolated from public creator storefront profiles and restricted to the account owner and authorized platform administrators.',
        ],
        [
          '2. Credential & Financial Safety',
          'FRAGZIVO never collects, requests, or stores card numbers, UPI PINs, OTPs, or banking passwords.',
        ],
        [
          '3. Audit Logging',
          'Administrative modifications to platform settings, roles, and disputes are recorded in immutable security audit logs.',
        ],
      ],
    },
    'refund-policy': {
      title: 'Order & Cancellation Policy',
      sections: [
        [
          '1. Free Launch Status',
          'FRAGZIVO operates as a free launch marketplace with integrated payment processing disabled. No platform fees or checkout charges are collected.',
        ],
        [
          '2. Order Cancellation & Dispute Review',
          'Orders in Pending status may be cancelled cleanly before work begins. If a dispute arises regarding scope or delivery quality, FRAGZIVO administrators can review order requirements, chat history, and delivery evidence to provide resolution guidance.',
        ],
        [
          '3. Future Payment Safeguards',
          'If verified online payments are activated in a future release, refunds and settlements will be governed strictly by server-verified provider webhooks and published terms.',
        ],
      ],
    },
  }[page];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <h1 className="text-3xl font-bold text-white">{policyMap.title}</h1>
        <p className="text-xs text-[#94A0B8]">Effective Date: December 2026 · FRAGZIVO</p>
      </div>
      <div className="space-y-6">
        {policyMap.sections.map(([heading, body]) => (
          <section key={heading} className="space-y-2">
            <h2 className="text-lg font-semibold text-white">{heading}</h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
