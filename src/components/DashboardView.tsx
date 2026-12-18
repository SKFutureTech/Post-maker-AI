import { useEffect, useState } from 'react';
import {
  Sparkles,
  Instagram,
  Layers,
  Camera,
  CalendarDays,
  PenTool,
  Trash2,
  ExternalLink,
  ArrowRight,
  Palette,
} from 'lucide-react';
import {
  collection,
  db,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { TEMPLATE_CATALOG } from '../data/templates';
import type { DesignProject, GenerationRecord, TemplateItem } from '../types';
import type { WorkspaceTab } from './WorkspaceLayout';

interface DashboardViewProps {
  onNavigate: (tab: WorkspaceTab) => void;
  onOpenDesign: (design: DesignProject) => void;
  onUseTemplate: (template: TemplateItem) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function DashboardView({
  onNavigate,
  onOpenDesign,
  onUseTemplate,
  onToast,
}: DashboardViewProps) {
  const { userProfile, activeBrand, firebaseUser } = useAuth();
  const [designs, setDesigns] = useState<DesignProject[]>([]);
  const [generations, setGenerations] = useState<GenerationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const [designsSnap, gensSnap] = await Promise.all([
          getDocs(query(collection(db, 'designs'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'generations'), where('ownerId', '==', uid), limit(15))),
        ]);
        if (cancelled) return;

        const designItems = designsSnap.docs
          .map((d) => d.data() as DesignProject)
          .sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));

        const genItems = gensSnap.docs
          .map((d) => d.data() as GenerationRecord)
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

        setDesigns(designItems);
        setGenerations(genItems);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'designs');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const handleDeleteDesign = async (designId: string) => {
    if (!uid) return;
    try {
      await deleteDoc(doc(db, 'designs', designId));
      setDesigns((prev) => prev.filter((d) => d.id !== designId));
      const nextCount = Math.max(0, (userProfile?.designsCount ?? 1) - 1);
      await updateDoc(doc(db, 'users', uid), {
        designsCount: nextCount,
        updatedAt: serverTimestamp(),
      });
      onToast('success', 'Design removed from your workspace.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `designs/${designId}`);
    }
  };

  const shortcuts: { tab: WorkspaceTab; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { tab: 'post-maker', title: 'AI Post Maker', subtitle: 'Gujarati, Hindi & English creatives', icon: Sparkles },
    { tab: 'instagram', title: 'Instagram Studio', subtitle: 'Square, Portrait & Story frames', icon: Instagram },
    { tab: 'carousel', title: 'Carousel Maker', subtitle: 'Multi-slide branded decks', icon: Layers },
    { tab: 'product', title: 'Product Studio', subtitle: 'Cutouts & promotional posters', icon: Camera },
    { tab: 'festival', title: 'Festival Studio', subtitle: 'Diwali, Navratri, Uttarayan & more', icon: CalendarDays },
    { tab: 'editor', title: 'Blank Canvas', subtitle: 'Start from scratch in editor', icon: PenTool },
  ];

  const popularTemplates = TEMPLATE_CATALOG.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Welcome & Account Strip */}
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-violet-400 tracking-wide">
            VYAPARPOST WORKSPACE
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Welcome back, {userProfile?.displayName || 'Creator'}
          </h1>
          <p className="text-sm text-slate-300 mt-1.5">
            {activeBrand
              ? `Active Brand Kit: ${activeBrand.businessName} · ${activeBrand.category}`
              : 'Configure your Brand Kit once to auto-brand every template and AI post.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!activeBrand && (
            <button
              type="button"
              onClick={() => onNavigate('brand-kit')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4 text-violet-400" />
              Set Up Brand Kit
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('post-maker')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Create AI Post
          </button>
        </div>
      </section>

      {/* Metrics Row (Tabular Numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Available Credits</p>
          <p className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {userProfile?.credits ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Server-verified balance</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Designs Created</p>
          <p className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {Math.max(designs.length, userProfile?.designsCount ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Saved to Cloud Firestore</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Plan</p>
          <p className="text-2xl font-bold text-slate-950 mt-1 capitalize">
            {userProfile?.plan || 'free'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="text-xs font-semibold text-violet-700 hover:text-violet-800 mt-1 cursor-pointer"
          >
            Compare plans
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">AI Runs Logged</p>
          <p className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {generations.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Posts, captions & carousels</p>
        </div>
      </section>

      {/* Quick Creation Shortcuts */}
      <section>
        <h2 className="text-lg font-bold text-slate-950 mb-4">Quick Creation Studios</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shortcuts.map((sc) => {
            const Icon = sc.icon;
            return (
              <button
                key={sc.tab}
                type="button"
                onClick={() => onNavigate(sc.tab)}
                className="text-left bg-white border border-slate-200 hover:border-violet-400 rounded-xl p-5 transition-colors flex items-start gap-4 cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-950 text-violet-400 group-hover:bg-violet-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-950">{sc.title}</p>
                  <p className="text-xs text-slate-500 mt-1">{sc.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Saved Projects */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Recent Projects</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Private designs saved to your account. Open any design to resume editing or export PNG.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="text-xs font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap cursor-pointer"
          >
            New Blank Design
          </button>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : designs.length === 0 ? (
          <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center">
            <p className="text-sm font-semibold text-slate-800">No saved designs yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Generate a post with AI or open a template in the Design Editor to save your first project.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-950 text-white text-xs font-semibold rounded-lg hover:bg-violet-700 transition-colors cursor-pointer"
            >
              Browse Templates
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {designs.map((design) => (
              <div
                key={design.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                    <span>{design.category}</span>
                    <span className="font-mono">{design.format}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-950 truncate">{design.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {design.slidesCount} {design.slidesCount === 1 ? 'slide' : 'slides'} · {design.studioType}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenDesign(design)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDesign(design.id)}
                    aria-label={`Delete ${design.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Popular Templates */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-950">Popular Templates</h2>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
          >
            View All Templates
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {popularTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div
                className="h-40 relative flex items-end p-4"
                style={{ background: tpl.previewGradient }}
              >
                {tpl.previewImage && (
                  <img
                    src={tpl.previewImage}
                    alt={tpl.title}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-75"
                  />
                )}
                <div className="relative z-10 bg-slate-950/75 px-2.5 py-1 rounded text-[11px] font-medium text-white">
                  {tpl.category} · {tpl.format}
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-950">{tpl.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="mt-4 w-full py-2 px-3 bg-slate-950 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Customize Template
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Usage History & Plan Preview Split */}
      <section className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-950">Recent AI Usage History</h2>
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
            >
              Credit Ledger
            </button>
          </div>

          {generations.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Your AI Post Maker, Carousel, and Caption Studio generations will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Studio</th>
                    <th className="py-2.5 pr-4 font-semibold">Language</th>
                    <th className="py-2.5 pr-4 font-semibold">Summary</th>
                    <th className="py-2.5 text-right font-semibold">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {generations.slice(0, 6).map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                        {g.studioType}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">{g.language}</td>
                      <td className="py-2.5 pr-4 text-slate-600 max-w-xs truncate">
                        {g.promptSummary}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        -{g.creditsUsed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-slate-950 text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-violet-400">PLAN OVERVIEW</p>
            <h3 className="text-lg font-bold mt-1">Need Higher Monthly Volume?</h3>
            <p className="text-xs text-slate-300 leading-relaxed mt-2">
              Growth Pro (300 credits/mo) and Agency Studio (1,200 credits/mo) plans are prepared for upcoming release. Review full tier limits and your credit audit log anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="mt-6 w-full py-2.5 px-4 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            View Upgrade Plans & Ledger
          </button>
        </div>
      </section>
    </div>
  );
}
