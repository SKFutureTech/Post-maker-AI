import React, { useState } from 'react';
import {
  LayoutDashboard,
  Sparkles,
  Instagram,
  Layers,
  Camera,
  CalendarDays,
  MessageSquareText,
  PenTool,
  LayoutGrid,
  Palette,
  CreditCard,
  LogOut,
  Menu,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type WorkspaceTab =
  | 'dashboard'
  | 'post-maker'
  | 'instagram'
  | 'carousel'
  | 'product'
  | 'festival'
  | 'caption'
  | 'editor'
  | 'templates'
  | 'brand-kit'
  | 'pricing';

interface WorkspaceLayoutProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onGoHome: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'post-maker', label: 'AI Post Maker', icon: Sparkles },
  { id: 'instagram', label: 'Instagram Studio', icon: Instagram },
  { id: 'carousel', label: 'Carousel Maker', icon: Layers },
  { id: 'product', label: 'Product Studio', icon: Camera },
  { id: 'festival', label: 'Festival Studio', icon: CalendarDays },
  { id: 'caption', label: 'AI Caption Studio', icon: MessageSquareText },
  { id: 'editor', label: 'Design Editor', icon: PenTool },
  { id: 'templates', label: 'Templates', icon: LayoutGrid },
  { id: 'brand-kit', label: 'Brand Kit', icon: Palette },
  { id: 'pricing', label: 'Credits & Plans', icon: CreditCard },
];

export function WorkspaceLayout({
  activeTab,
  onSelectTab,
  onGoHome,
  children,
}: WorkspaceLayoutProps) {
  const { userProfile, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentItem = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleSelect = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-slate-950 text-slate-300 border-r border-slate-800 shrink-0">
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 text-base font-bold text-white tracking-tight cursor-pointer whitespace-nowrap"
          >
            <svg className="w-5 h-5 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" />
              <rect x="13" y="3" width="8" height="8" rx="2" fill="#FFFFFF" fillOpacity="0.88" />
              <rect x="3" y="13" width="18" height="8" rx="2" fill="#8B5CF6" />
            </svg>
            VYAPARPOST AI
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
            <p className="text-xs text-slate-400">Available Credits</p>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-lg font-bold text-white tabular-nums">
                {userProfile?.credits ?? 0}
              </span>
              <button
                type="button"
                onClick={() => handleSelect('pricing')}
                className="text-xs font-semibold text-violet-400 hover:text-violet-300 cursor-pointer"
              >
                View History
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <p className="text-[11px] text-slate-500 px-3">Created by S_Kartik.</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open workspace menu"
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-950 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-950 truncate">{currentItem.label}</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('pricing')}
              className="text-xs font-semibold text-slate-700 hover:text-violet-700 tabular-nums whitespace-nowrap cursor-pointer"
            >
              {userProfile?.credits ?? 0} Credits
            </button>

            <button
              type="button"
              onClick={onGoHome}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              {userProfile?.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-slate-950 text-white text-xs font-bold flex items-center justify-center">
                  {(userProfile?.displayName || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="hidden md:inline text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                {userProfile?.displayName || 'Creator'}
              </span>
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-slate-950 text-slate-200 flex flex-col h-full z-10">
              <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
                <span className="font-bold text-white">VYAPARPOST AI</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={onGoHome}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Website
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:text-red-300"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
