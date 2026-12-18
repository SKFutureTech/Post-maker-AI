import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Download,
  Sparkles,
  PenTool,
  Loader2,
  Eye,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applyBrandKitToSlide, FORMAT_DIMENSIONS } from '../data/templates';
import { exportSlideToPng } from '../lib/canvasRenderer';
import type { DesignProject, DesignSlide, SupportedLanguage } from '../types';

interface CarouselMakerViewProps {
  onOpenInEditor: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

interface SimpleSlide {
  id: string;
  badge: string;
  headline: string;
  body: string;
  cta: string;
}

export function CarouselMakerView({ onOpenInEditor, onToast }: CarouselMakerViewProps) {
  const { activeBrand, getIdToken, firebaseUser } = useAuth();
  const [deckTitle, setDeckTitle] = useState('5 Reasons Customers Trust Local Quality');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [bgColor, setBgColor] = useState(activeBrand?.primaryColor || '#0F172A');
  const [accentColor, setAccentColor] = useState(activeBrand?.accentColor || '#7C3AED');
  const [slides, setSlides] = useState<SimpleSlide[]>([
    {
      id: 'cs_1',
      badge: 'SLIDE 01 · HOOK',
      headline: '5 Reasons Our Festive Collection Sells Out Early',
      body: 'Swipe right to see our craftsmanship and exclusive pre-booking benefits.',
      cta: 'Swipe Next →',
    },
    {
      id: 'cs_2',
      badge: 'SLIDE 02 · QUALITY',
      headline: '100% Pure Certified Materials',
      body: 'Every piece is inspected in-house for color fastness, finish, and durability.',
      cta: '',
    },
    {
      id: 'cs_3',
      badge: 'SLIDE 03 · OFFER',
      headline: 'Reserve Now & Save 15%',
      body: 'Visit our showroom or message us on WhatsApp to lock your festive order.',
      cta: 'Book Your Visit',
    },
  ]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [previewAll, setPreviewAll] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exportingIdx, setExportingIdx] = useState<number | null>(null);

  const activeSlide = slides[selectedIdx] || slides[0];

  const updateSlide = (patch: Partial<SimpleSlide>) => {
    setSlides((prev) => prev.map((s, idx) => (idx === selectedIdx ? { ...s, ...patch } : s)));
  };

  const addSlide = () => {
    if (slides.length >= 8) {
      onToast('error', 'Maximum 8 slides in Carousel Maker.');
      return;
    }
    const nextNum = slides.length + 1;
    setSlides((prev) => [
      ...prev,
      {
        id: `cs_${Date.now()}`,
        badge: `SLIDE 0${nextNum}`,
        headline: `Point #${nextNum} Headline`,
        body: 'Add concise supporting details for this frame.',
        cta: '',
      },
    ]);
    setSelectedIdx(slides.length);
  };

  const removeSlide = (idx: number) => {
    if (slides.length <= 1) {
      onToast('error', 'A carousel needs at least 1 slide.');
      return;
    }
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, slides.length - 2)));
  };

  const reorderSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
    setSelectedIdx(target);
  };

  const handleGenerateAiCarousel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onToast('error', 'Enter a carousel topic to generate slides.');
      return;
    }
    const token = await getIdToken();
    if (!token) return;

    setGenerating(true);
    try {
      const resp = await fetch('/api/ai/generate-carousel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brandName: activeBrand?.businessName || 'Our Brand',
          topic: topic.trim(),
          slideCount: 4,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast('error', data.error || 'Carousel generation failed.');
        return;
      }
      if (Array.isArray(data.slides) && data.slides.length > 0) {
        setDeckTitle(data.title || topic);
        setSlides(
          data.slides.map((s: { badge?: string; headline?: string; body?: string; cta?: string }, i: number) => ({
            id: `cs_${Date.now()}_${i}`,
            badge: s.badge || `SLIDE 0${i + 1}`,
            headline: s.headline || '',
            body: s.body || '',
            cta: s.cta || '',
          }))
        );
        setSelectedIdx(0);
        onToast('success', `Generated ${data.slides.length}-slide carousel in ${language} (3 credits used).`);
      }
    } catch {
      onToast('error', 'Network error generating carousel.');
    } finally {
      setGenerating(false);
    }
  };

  const toDesignSlides = (): DesignSlide[] => {
    const dims = FORMAT_DIMENSIONS['1:1'];
    const fontFamily =
      language === 'Gujarati'
        ? 'Noto Sans Gujarati'
        : language === 'Hindi'
        ? 'Noto Sans Devanagari'
        : 'Plus Jakarta Sans';

    return slides.map((s, idx) => {
      const raw: DesignSlide = {
        id: `slide_${idx + 1}`,
        backgroundColor: bgColor,
        layers: [
          {
            id: `c_badge_${idx}`,
            type: 'badge',
            name: 'Slide Badge',
            x: 80,
            y: 90,
            width: 340,
            height: 54,
            text: s.badge,
            fontSize: 22,
            fontFamily,
            fontWeight: '700',
            color: '#FFFFFF',
            backgroundColor: accentColor,
            borderRadius: 10,
            textAlign: 'center',
          },
          {
            id: `c_head_${idx}`,
            type: 'text',
            name: 'Headline',
            x: 80,
            y: 200,
            width: 920,
            height: 260,
            text: s.headline,
            fontSize: 66,
            fontFamily,
            fontWeight: '800',
            color: '#FFFFFF',
            textAlign: 'left',
          },
          {
            id: `c_body_${idx}`,
            type: 'text',
            name: 'Body Copy',
            x: 80,
            y: 520,
            width: 900,
            height: 240,
            text: s.body,
            fontSize: 34,
            fontFamily,
            fontWeight: '400',
            color: '#CBD5E1',
            textAlign: 'left',
          },
          ...(s.cta
            ? [
                {
                  id: `c_cta_${idx}`,
                  type: 'badge' as const,
                  name: 'CTA',
                  x: 80,
                  y: 860,
                  width: 340,
                  height: 74,
                  text: s.cta,
                  fontSize: 26,
                  fontFamily,
                  fontWeight: '700' as const,
                  color: '#FFFFFF',
                  backgroundColor: accentColor,
                  borderRadius: 12,
                  textAlign: 'center' as const,
                },
              ]
            : []),
        ],
      };
      return applyBrandKitToSlide(raw, activeBrand, dims.width, dims.height);
    });
  };

  const handleExportSlide = async (idx: number) => {
    setExportingIdx(idx);
    try {
      const built = toDesignSlides();
      await exportSlideToPng(built[idx], 1080, 1080, `carousel-slide-${idx + 1}.png`);
      onToast('success', `Exported Slide ${idx + 1} as PNG.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportingIdx(null);
    }
  };

  const handleOpenDeckInEditor = () => {
    if (!firebaseUser) return;
    const built = toDesignSlides();
    onOpenInEditor({
      id: `dsn_${Date.now()}`,
      ownerId: firebaseUser.uid,
      title: deckTitle.slice(0, 120) || 'Carousel Deck',
      category: activeBrand?.category || 'Retail',
      studioType: 'carousel',
      format: '1:1',
      width: 1080,
      height: 1080,
      slidesCount: built.length,
      slides: built,
      thumbnailColor: bgColor,
    });
  };

  return (
    <div className="space-y-6">
      {/* AI Deck Generator Bar */}
      <form
        onSubmit={handleGenerateAiCarousel}
        className="bg-slate-950 text-white rounded-2xl p-5 sm:p-6 grid lg:grid-cols-12 gap-4 items-end"
      >
        <div className="lg:col-span-6">
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            AI Carousel Topic (Generates 4 Cohesive Branded Slides · 3 Credits)
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. 4 Skincare Habits for Monsoon Glow or Why Choose Handloom Cotton"
            className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            className="w-full px-3 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-xl text-white"
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi (हिन्दी)</option>
            <option value="Gujarati">Gujarati (ગુજરાતી)</option>
          </select>
        </div>
        <div className="lg:col-span-3">
          <button
            type="submit"
            disabled={generating}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate AI Deck
          </button>
        </div>
      </form>

      {/* Main Carousel Builder */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Slide List & Editor Controls */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              className="text-base font-bold text-slate-950 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 flex-1 min-w-[200px]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewAll((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {previewAll ? 'Single View' : 'Preview All'}
              </button>
              <button
                type="button"
                onClick={addSlide}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-950 text-white rounded-lg hover:bg-violet-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Slide
              </button>
            </div>
          </div>

          {/* Slide Selector & Reordering */}
          <div className="flex flex-wrap items-center gap-2">
            {slides.map((s, idx) => (
              <div
                key={s.id}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                  idx === selectedIdx
                    ? 'bg-violet-50 border-violet-400 text-violet-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className="px-1.5 py-0.5 cursor-pointer"
                >
                  Slide {idx + 1}
                </button>
                <button
                  type="button"
                  onClick={() => reorderSlide(idx, -1)}
                  disabled={idx === 0}
                  title="Move left"
                  className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => reorderSlide(idx, 1)}
                  disabled={idx === slides.length - 1}
                  title="Move right"
                  className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => removeSlide(idx)}
                  title="Remove slide"
                  className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Active Slide Form */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Slide Kicker / Badge</label>
              <input
                type="text"
                value={activeSlide.badge}
                onChange={(e) => updateSlide({ badge: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Slide Headline</label>
              <input
                type="text"
                value={activeSlide.headline}
                onChange={(e) => updateSlide({ headline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Body Copy</label>
              <textarea
                rows={3}
                value={activeSlide.body}
                onChange={(e) => updateSlide({ body: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">CTA (Optional)</label>
                <input
                  type="text"
                  value={activeSlide.cta}
                  onChange={(e) => updateSlide({ cta: e.target.value })}
                  placeholder="Swipe Next"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deck Background</label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-full h-10 rounded border border-slate-200 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deck Accent</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-10 rounded border border-slate-200 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleOpenDeckInEditor}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-950 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <PenTool className="w-4 h-4" />
              Open Full Deck in Editor
            </button>
            <button
              type="button"
              disabled={exportingIdx !== null}
              onClick={() => handleExportSlide(selectedIdx)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
            >
              {exportingIdx === selectedIdx ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Export Slide {selectedIdx + 1} PNG
            </button>
          </div>
        </div>

        {/* Slide Preview Area */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          {previewAll ? (
            <div className="space-y-4">
              <p className="text-xs font-bold text-slate-900">All {slides.length} Carousel Slides</p>
              <div className="grid sm:grid-cols-2 gap-4">
                {slides.map((s, idx) => (
                  <div key={s.id} className="space-y-2">
                    <div
                      onClick={() => {
                        setSelectedIdx(idx);
                        setPreviewAll(false);
                      }}
                      style={{ backgroundColor: bgColor }}
                      className="aspect-square rounded-xl p-5 text-white flex flex-col justify-between cursor-pointer hover:ring-2 hover:ring-violet-500"
                    >
                      <div className="space-y-2">
                        <span
                          className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold"
                          style={{ backgroundColor: accentColor }}
                        >
                          {s.badge}
                        </span>
                        <h3 className="text-base font-bold leading-snug">{s.headline}</h3>
                        <p className="text-[11px] text-slate-300 line-clamp-3">{s.body}</p>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{activeBrand?.businessName || 'Brand'}</span>
                        <span>{idx + 1}/{slides.length}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportSlide(idx)}
                      className="w-full py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Export Slide {idx + 1}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div
                style={{ backgroundColor: bgColor }}
                className="w-full max-w-[380px] aspect-square rounded-xl p-7 text-white flex flex-col justify-between shadow-xl"
              >
                <div className="space-y-4">
                  <span
                    className="inline-block px-3 py-1 rounded text-xs font-bold"
                    style={{ backgroundColor: accentColor }}
                  >
                    {activeSlide.badge}
                  </span>
                  <h2 className="text-2xl font-bold leading-tight">{activeSlide.headline}</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">{activeSlide.body}</p>
                </div>

                <div className="flex items-center justify-between pt-4">
                  {activeSlide.cta ? (
                    <span
                      className="inline-block px-4 py-2 rounded-lg text-xs font-bold"
                      style={{ backgroundColor: accentColor }}
                    >
                      {activeSlide.cta}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {activeBrand?.businessName || 'Consistent Brand Deck'}
                    </span>
                  )}
                  <span className="text-xs font-mono text-slate-400">
                    {selectedIdx + 1} / {slides.length}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
