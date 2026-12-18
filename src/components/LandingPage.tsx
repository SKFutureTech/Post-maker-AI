import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Layers,
  Languages,
  Palette,
  Image as ImageIcon,
  CalendarDays,
  SlidersHorizontal,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onStartCreating: () => void;
  onOpenAuth: () => void;
}

const BUSINESS_TYPES = [
  {
    name: 'Clothing & Ethnic Boutiques',
    detail: 'Lookbook portrait posts, festive saree drops, and seasonal sale banners.',
  },
  {
    name: 'Restaurants & Cafes',
    detail: 'Daily menu specials, combo price cards, and weekend table promotions.',
  },
  {
    name: 'Beauty Salons & Spas',
    detail: 'Bridal package carousels, skincare offers, and appointment reminders.',
  },
  {
    name: 'Gyms & Fitness Studios',
    detail: 'Membership transformation cards, trial passes, and coach spotlights.',
  },
  {
    name: 'Coaching Institutes',
    detail: 'Batch admission announcements, rank-holder posters, and demo invites.',
  },
  {
    name: 'Local Shops & Retail',
    detail: 'Storewide weekend clearance stories, UPI offer cards, and festival greetings.',
  },
  {
    name: 'Digital Creators',
    detail: 'Multi-slide educational carousels with consistent typography and color systems.',
  },
  {
    name: 'Marketing Agencies',
    detail: 'Reusable client Brand Kits with Gujarati, Hindi, and English ad copy.',
  },
];

const FAQS = [
  {
    q: 'Which languages does VYAPARPOST AI support for marketing copy?',
    a: 'All AI text studios — including the Post Maker, Carousel Maker, Product Poster Copy, and AI Caption Studio — generate native copy in Gujarati (ગુજરાતી), Hindi (हिन्दी), and English.',
  },
  {
    q: 'Do I need external design software to edit templates?',
    a: 'No. Every generated post, festival greeting, and catalog template opens inside our interactive canvas editor where you can drag and resize elements, edit fonts, upload photos, reorder layers, undo/redo, and export crisp PNG files directly in your browser.',
  },
  {
    q: 'How does the Brand Kit work across studios?',
    a: 'Save your business name, logo, primary and accent colors, phone number, and website once. Any template or AI post you launch automatically applies your Brand Kit palette and signature.',
  },
  {
    q: 'How are AI credits counted and are live payments active?',
    a: 'Every new verified account begins with 25 starter credits. AI Caption Studio uses 1 credit, AI Post Maker uses 2 credits, and Carousel generation uses 3 credits. Paid subscription billing is currently shown as a roadmap preview and live checkout is not activated yet.',
  },
  {
    q: 'Does VYAPARPOST AI work on mobile phones and tablets?',
    a: 'Yes. The entire workspace — including navigation, studios, image uploads, and touch-enabled canvas editing — is responsive for Android Chrome, iPhone Safari, tablets, and desktops.',
  },
];

export function LandingPage({ onStartCreating, onOpenAuth }: LandingPageProps) {
  const { userProfile } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryAction = userProfile ? onStartCreating : onOpenAuth;

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <svg className="w-6 h-6 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" />
              <rect x="13" y="3" width="8" height="8" rx="2" fill="#FFFFFF" fillOpacity="0.88" />
              <rect x="3" y="13" width="18" height="8" rx="2" fill="#8B5CF6" />
            </svg>
            VYAPARPOST AI
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#categories" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Categories
            </a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={primaryAction}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {userProfile ? 'Open Dashboard' : 'Start Creating'}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden bg-slate-950 border-t border-slate-800 px-4 py-3 space-y-2">
            {[
              ['#features', 'Features'],
              ['#how-it-works', 'How It Works'],
              ['#categories', 'Categories'],
              ['#pricing', 'Pricing'],
              ['#faq', 'FAQ'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileNavOpen(false)}
                className="block py-2 text-sm font-medium text-slate-300 hover:text-white"
              >
                {label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section — Dark Navy & Violet Identity */}
      <section id="top" className="bg-slate-950 text-white border-b border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-violet-400 tracking-wide mb-4">
              Create. Design. Promote.
            </p>
            <h1
              className="font-bold tracking-tight text-white leading-[1.08] mb-6"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
            >
              The Creative Studio Built for Modern Indian Businesses.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
              Produce festival creatives, Instagram carousels, product posters, and persuasive marketing copy in Gujarati, Hindi, and English — ready to customize and export as PNG in minutes.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={primaryAction}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {userProfile ? 'Enter Creative Studio' : 'Start Creating'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#features"
                className="inline-flex items-center px-5 py-3.5 border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium rounded-xl transition-colors"
              >
                Explore Studios
              </a>
            </div>

            <div className="mt-10 pt-8 border-t border-slate-800/80 grid grid-cols-3 gap-6 text-left">
              <div>
                <p className="text-xl font-bold text-white tabular-nums">3 Languages</p>
                <p className="text-xs text-slate-400 mt-1">Gujarati · Hindi · English</p>
              </div>
              <div>
                <p className="text-xl font-bold text-white tabular-nums">6 Studios</p>
                <p className="text-xs text-slate-400 mt-1">Posts · Carousels · Products</p>
              </div>
              <div>
                <p className="text-xl font-bold text-white tabular-nums">1080p+ PNG</p>
                <p className="text-xs text-slate-400 mt-1">Print & social ready exports</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-stretch">
            <div className="w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 relative min-h-[300px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_studio_showcase_1797564498711.jpg"
                  alt="VYAPARPOST AI creative workspace showcasing Indian retail marketing layouts"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[360px] bg-gradient-to-br from-slate-900 via-violet-950 to-slate-950 p-8 flex flex-col justify-between">
                  <div className="text-xs font-mono text-violet-300">VYAPARPOST STUDIO PREVIEW</div>
                  <div className="space-y-2">
                    <div className="text-2xl font-bold text-white">Diwali & Retail Campaign Suite</div>
                    <div className="text-sm text-slate-300">1:1 Square · 4:5 Portrait · 9:16 Story</div>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-6">
                <p className="text-xs text-violet-300 font-medium">
                  Active Workspace · Brand Kit Sync · Layer Canvas Editor
                </p>
                <p className="text-sm font-semibold text-white mt-1">
                  From festive greetings to e-commerce product drops in one browser studio
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features — Asymmetric Bento Grid */}
      <section id="features" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold tracking-wider text-violet-700 mb-2">
              CREATIVE INFRASTRUCTURE
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950" style={{ textWrap: 'balance' }}>
              Every Marketing Workflow, Unified Under One Roof.
            </h2>
            <p className="text-base text-slate-600 mt-3 leading-relaxed">
              Replace scattered mobile poster apps and generic copywriters with a structured studio tailored for regional commerce.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Marquee Card */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-950 text-violet-400 flex items-center justify-center">
                    <Languages className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">01 · Multilingual Generation</span>
                </div>
                <h3 className="text-xl font-bold text-slate-950 mb-3">
                  AI Post Maker & Caption Studio in Gujarati, Hindi, and English
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Enter your business category, offer, and target audience to generate culturally fluent headlines, persuasive marketing body copy, call-to-action buttons, captions, and localized hashtags ready for immediate canvas editing.
                </p>
              </div>

              <div className="mt-8 grid sm:grid-cols-3 gap-4 pt-6 border-t border-slate-100">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500 mb-1">ગુજરાતી</p>
                  <p className="text-sm font-semibold text-slate-900">દિવાળી સ્પેશિયલ 25% ડિસ્કાઉન્ટ</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500 mb-1">हिन्दी</p>
                  <p className="text-sm font-semibold text-slate-900">नए कलेक्शन पर विशेष छूट</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500 mb-1">English</p>
                  <p className="text-sm font-semibold text-slate-900">Festive Edit · Now Open</p>
                </div>
              </div>
            </div>

            <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-violet-600/20 text-violet-400 flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-400">02 · Live Canvas</span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3">
                  Interactive Design Editor
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Drag and resize text or photo layers on desktop and touchscreens, change fonts and palettes, reorder layers, undo/redo edits, and download high-resolution PNG creatives.
                </p>
              </div>
              <div className="mt-8 pt-6 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>1:1 · 4:5 · 9:16 · 16:9</span>
                <span className="text-violet-400 font-semibold">Instant PNG Export</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-7">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
                  <Layers className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-slate-500">03 · Multi-Slide</span>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">Instagram & Carousel Maker</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Build multi-slide carousels, reorder slides, maintain uniform brand typography across frames, and export every slide individually.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-7">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-slate-500">04 · E-Commerce</span>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">Product Photo Studio</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload product photography, strip solid studio backdrops right in the browser, place items on curated backgrounds, and add price tags.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-7">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-slate-500">05 · Cultural Calendar</span>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">Festival & Brand Kit Studio</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ready-to-brand layouts for Diwali, Holi, Navratri, Uttarayan, Raksha Bandhan, Eid, Christmas, New Year, and Gujarati cultural occasions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-wider text-violet-700 mb-2">WORKFLOW</p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950">
                From Business Brief to Ready-to-Post Creative in Three Steps
              </h2>
            </div>
            <button
              onClick={primaryAction}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-950 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors self-start cursor-pointer"
            >
              Try the Studio
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: '01. Save Your Brand Kit',
                desc: 'Upload your business logo once, choose your primary and accent hex colors, and enter your contact line.',
                icon: Palette,
              },
              {
                step: '02. Generate or Pick a Template',
                desc: 'Use the AI Post Maker in Gujarati, Hindi, or English, or select from industry and festival templates.',
                icon: Languages,
              },
              {
                step: '03. Refine on Canvas & Export PNG',
                desc: 'Adjust layers, upload product photos, preview every slide, and export crisp PNG files for Instagram or WhatsApp.',
                icon: SlidersHorizontal,
              },
            ].map((item) => (
              <div key={item.step} className="border-t-2 border-slate-900 pt-6">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center mb-4">
                  <item.icon className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-slate-950 mb-2">{item.step}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Business Categories */}
      <section id="categories" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold tracking-wider text-violet-700 mb-2">WHO IT SERVES</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">
              Built for Every Local Business and Growing Brand
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BUSINESS_TYPES.map((cat) => (
              <div
                key={cat.name}
                className="bg-white border border-slate-200 rounded-xl p-6 hover:border-violet-300 transition-colors"
              >
                <h3 className="text-base font-bold text-slate-950 mb-2">{cat.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{cat.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section (Preview UI for Future Subscription Plans) */}
      <section id="pricing" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold tracking-wider text-violet-700 mb-2">PLANS & CREDITS</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">
              Transparent Credit-Based Studio Plans
            </h2>
            <p className="text-sm text-slate-600 mt-3">
              Start free with 25 AI credits upon Google verification. Subscription upgrades below preview upcoming tiers; online billing is not active yet.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">For Shop Owners & Starters</p>
                <h3 className="text-xl font-bold text-slate-950 mt-1">Free Starter</h3>
                <p className="text-3xl font-bold text-slate-950 mt-4 tabular-nums">
                  ₹0 <span className="text-sm font-normal text-slate-500">/ active now</span>
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  <li>25 starter AI credits included</li>
                  <li>Selected free templates & festival greetings</li>
                  <li>Full canvas editor & PNG export</li>
                  <li>1 saved Brand Kit</li>
                </ul>
              </div>
              <button
                onClick={primaryAction}
                className="mt-8 w-full py-3 px-4 bg-slate-950 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {userProfile ? 'Current Workspace' : 'Start Free'}
              </button>
            </div>

            <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-violet-400">For Scaling Retail Brands</p>
                <h3 className="text-xl font-bold text-white mt-1">Growth Pro</h3>
                <p className="text-3xl font-bold text-white mt-4 tabular-nums">
                  ₹799 <span className="text-sm font-normal text-slate-400">/ month (planned)</span>
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  <li>300 monthly AI credits</li>
                  <li>Full premium template & festival catalog</li>
                  <li>Multi-slide Carousel & Product Studio presets</li>
                  <li>Priority server-side generation queue</li>
                </ul>
              </div>
              <button
                type="button"
                disabled
                className="mt-8 w-full py-3 px-4 bg-slate-800 text-slate-300 text-sm font-semibold rounded-xl cursor-not-allowed"
              >
                Billing Opening Soon
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">For Agencies & Multi-Outlet Teams</p>
                <h3 className="text-xl font-bold text-slate-950 mt-1">Agency Studio</h3>
                <p className="text-3xl font-bold text-slate-950 mt-4 tabular-nums">
                  ₹2,499 <span className="text-sm font-normal text-slate-500">/ month (planned)</span>
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  <li>1,200 monthly AI credits</li>
                  <li>Unlimited client Brand Kits</li>
                  <li>Full creative history & credit audit ledger</li>
                  <li>Dedicated regional language templates</li>
                </ul>
              </div>
              <button
                type="button"
                disabled
                className="mt-8 w-full py-3 px-4 border border-slate-300 text-slate-500 text-sm font-semibold rounded-xl cursor-not-allowed"
              >
                Billing Opening Soon
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-xs font-semibold tracking-wider text-violet-700 mb-2">QUESTIONS</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-2xl px-6">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base font-semibold text-slate-950">{faq.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed pr-8">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-3">
            <span className="font-bold text-white tracking-tight">VYAPARPOST AI</span>
            <span aria-hidden="true">·</span>
            <span>Create. Design. Promote.</span>
          </div>
          <p className="text-slate-300 font-medium">Created by S_Kartik.</p>
        </div>
      </footer>
    </div>
  );
}
