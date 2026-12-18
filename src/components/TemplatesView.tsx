import { useState, useMemo } from 'react';
import { Search, Lock } from 'lucide-react';
import { BUSINESS_CATEGORIES, TEMPLATE_CATALOG } from '../data/templates';
import { useAuth } from '../context/AuthContext';
import type { TemplateItem } from '../types';

interface TemplatesViewProps {
  onUseTemplate: (template: TemplateItem) => void;
  onNavigatePricing: () => void;
}

export function TemplatesView({ onUseTemplate, onNavigatePricing }: TemplatesViewProps) {
  const { userProfile } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'premium'>('all');

  const isPaidPlan = userProfile?.plan === 'pro' || userProfile?.plan === 'agency';

  const filtered = useMemo(() => {
    return TEMPLATE_CATALOG.filter((tpl) => {
      if (category !== 'All Categories' && tpl.category !== category) return false;
      if (tierFilter !== 'all' && tpl.tier !== tierFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          tpl.title.toLowerCase().includes(q) ||
          tpl.category.toLowerCase().includes(q) ||
          tpl.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, category, tierFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Editable Template Library</h1>
          <p className="text-xs text-slate-500 mt-1">
            Select any template to inject your Brand Kit and customize layers inside the Design Editor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600 w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            {(['all', 'free', 'premium'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                  tierFilter === tier
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        {BUSINESS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              category === cat
                ? 'bg-slate-950 text-white border-slate-950'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-900">No matching templates found</p>
          <p className="text-xs text-slate-500 mt-1">Try clearing your search query or selecting All Categories.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((tpl) => {
            const locked = tpl.tier === 'premium' && !isPaidPlan;
            return (
              <div
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div
                  className="h-52 relative p-5 flex flex-col justify-between"
                  style={{ background: tpl.previewGradient }}
                >
                  {tpl.previewImage && (
                    <img
                      src={tpl.previewImage}
                      alt={tpl.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-80"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between text-xs font-semibold text-white">
                    <span className="bg-slate-950/75 px-2.5 py-1 rounded">
                      {tpl.category} · {tpl.format}
                    </span>
                    <span className="bg-slate-950/75 px-2.5 py-1 rounded capitalize">
                      {tpl.tier}
                    </span>
                  </div>
                  <div className="relative z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent -mx-5 -mb-5 p-5 pt-10">
                    <p className="text-base font-bold text-white">{tpl.title}</p>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.description}</p>
                  <div className="mt-4">
                    {locked ? (
                      <button
                        type="button"
                        onClick={onNavigatePricing}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Requires Pro / Agency Plan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUseTemplate(tpl)}
                        className="w-full py-2.5 px-4 bg-slate-950 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        Open in Design Editor
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
