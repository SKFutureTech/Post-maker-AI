import { useState } from 'react';
import { Download, PenTool, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applyBrandKitToSlide, FESTIVAL_OCCASIONS, FORMAT_DIMENSIONS } from '../data/templates';
import { exportSlideToPng } from '../lib/canvasRenderer';
import type { CanvasFormat, DesignProject, DesignSlide, SupportedLanguage } from '../types';

interface FestivalStudioViewProps {
  onOpenInEditor: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FestivalStudioView({ onOpenInEditor, onToast }: FestivalStudioViewProps) {
  const { activeBrand, firebaseUser } = useAuth();
  const [selectedId, setSelectedId] = useState(FESTIVAL_OCCASIONS[0].id);
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [format, setFormat] = useState<CanvasFormat>('1:1');
  const [customMessage, setCustomMessage] = useState(FESTIVAL_OCCASIONS[0].tagline);
  const [offerLine, setOfferLine] = useState('Festive Greetings from Our Entire Team');
  const [exporting, setExporting] = useState(false);

  const occasion = FESTIVAL_OCCASIONS.find((f) => f.id === selectedId) || FESTIVAL_OCCASIONS[0];

  const getDisplayGreeting = () => {
    if (language === 'Gujarati') return occasion.gujaratiName;
    if (language === 'Hindi') return occasion.hindiName;
    return `Happy ${occasion.name}`;
  };

  const handleSelectOccasion = (id: string) => {
    setSelectedId(id);
    const next = FESTIVAL_OCCASIONS.find((f) => f.id === id);
    if (next) setCustomMessage(next.tagline);
  };

  const buildSlide = (): DesignSlide => {
    const dims = FORMAT_DIMENSIONS[format];
    const fontFamily =
      language === 'Gujarati'
        ? 'Noto Sans Gujarati'
        : language === 'Hindi'
        ? 'Noto Sans Devanagari'
        : 'Plus Jakarta Sans';

    const slide: DesignSlide = {
      id: `fest_${occasion.id}`,
      backgroundColor: occasion.colors.bg,
      ...(occasion.image ? { backgroundImage: occasion.image, backgroundOpacity: 0.45 } : {}),
      layers: [
        {
          id: 'f_kicker',
          type: 'badge',
          name: 'Festival Tag',
          x: 80,
          y: 90,
          width: 320,
          height: 54,
          text: occasion.name.toUpperCase(),
          fontSize: 22,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '700',
          color: '#0F172A',
          backgroundColor: occasion.colors.accent,
          borderRadius: 10,
          textAlign: 'center',
        },
        {
          id: 'f_heading',
          type: 'text',
          name: 'Festival Greeting',
          x: 80,
          y: Math.round(dims.height * 0.25),
          width: dims.width - 160,
          height: 220,
          text: getDisplayGreeting(),
          fontSize: 74,
          fontFamily,
          fontWeight: '800',
          color: occasion.colors.text,
          textAlign: 'left',
        },
        {
          id: 'f_msg',
          type: 'text',
          name: 'Custom Message',
          x: 80,
          y: Math.round(dims.height * 0.52),
          width: dims.width - 160,
          height: 150,
          text: customMessage,
          fontSize: 32,
          fontFamily,
          fontWeight: '400',
          color: '#E2E8F0',
          textAlign: 'left',
        },
        {
          id: 'f_offer',
          type: 'badge',
          name: 'Brand Offer Strip',
          x: 80,
          y: dims.height - 190,
          width: 480,
          height: 74,
          text: offerLine,
          fontSize: 24,
          fontFamily,
          fontWeight: '700',
          color: '#0F172A',
          backgroundColor: occasion.colors.accent,
          borderRadius: 12,
          textAlign: 'center',
        },
      ],
    };

    return applyBrandKitToSlide(slide, activeBrand, dims.width, dims.height);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const dims = FORMAT_DIMENSIONS[format];
      await exportSlideToPng(buildSlide(), dims.width, dims.height, `festival-${occasion.id}.png`);
      onToast('success', `Exported ${occasion.name} greeting PNG.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleOpenEditor = () => {
    if (!firebaseUser) return;
    const dims = FORMAT_DIMENSIONS[format];
    onOpenInEditor({
      id: `dsn_${Date.now()}`,
      ownerId: firebaseUser.uid,
      title: `${occasion.name} Greeting — ${activeBrand?.businessName || 'Brand'}`,
      category: 'Festivals',
      studioType: 'festival',
      format,
      width: dims.width,
      height: dims.height,
      slidesCount: 1,
      slides: [buildSlide()],
      thumbnailColor: occasion.colors.bg,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-950">Festival Design Studio</h1>
        <p className="text-xs text-slate-500 mt-1">
          Create branded greetings and festive promotions for Indian & Gujarati cultural occasions in English, Hindi, or Gujarati.
        </p>
      </div>

      {/* Festival Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {FESTIVAL_OCCASIONS.map((fest) => (
          <button
            key={fest.id}
            type="button"
            onClick={() => handleSelectOccasion(fest.id)}
            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
              fest.id === selectedId
                ? 'bg-slate-950 text-white border-slate-950'
                : 'bg-white text-slate-800 border-slate-200 hover:border-violet-400'
            }`}
          >
            <p className="text-sm font-bold">{fest.name}</p>
            <p className={`text-[11px] mt-1 truncate ${fest.id === selectedId ? 'text-violet-300' : 'text-slate-500'}`}>
              {fest.gujaratiName}
            </p>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Greeting Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
                <option value="Gujarati">Gujarati (ગુજરાતી)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as CanvasFormat)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="1:1">1:1 Square Post</option>
                <option value="4:5">4:5 Portrait</option>
                <option value="9:16">9:16 WhatsApp / IG Story</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Greeting Headline</label>
            <input
              type="text"
              readOnly
              value={getDisplayGreeting()}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Custom Business Wishes</label>
            <textarea
              rows={3}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Festive Offer / Bottom Callout</label>
            <input
              type="text"
              value={offerLine}
              onChange={(e) => setOfferLine(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleOpenEditor}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-950 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <PenTool className="w-4 h-4" />
              Customize in Editor
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Export PNG
            </button>
          </div>
        </div>

        {/* Live Festival Preview */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex justify-center">
          <div
            className="w-full max-w-[380px] rounded-2xl p-7 flex flex-col justify-between relative overflow-hidden shadow-xl"
            style={{
              aspectRatio: `${FORMAT_DIMENSIONS[format].width} / ${FORMAT_DIMENSIONS[format].height}`,
              backgroundColor: occasion.colors.bg,
              color: occasion.colors.text,
            }}
          >
            {occasion.image && (
              <img
                src={occasion.image}
                alt={occasion.name}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-45"
              />
            )}
            <div className="relative z-10 space-y-3">
              <span
                className="inline-block px-3 py-1 rounded text-[11px] font-bold text-slate-950"
                style={{ backgroundColor: occasion.colors.accent }}
              >
                {occasion.name.toUpperCase()}
              </span>
              <h2 className="text-3xl font-bold leading-tight">{getDisplayGreeting()}</h2>
              <p className="text-xs text-slate-200 leading-relaxed">{customMessage}</p>
            </div>

            <div className="relative z-10 space-y-3">
              <div
                className="inline-block px-4 py-2 rounded-lg text-xs font-bold text-slate-950"
                style={{ backgroundColor: occasion.colors.accent }}
              >
                {offerLine}
              </div>
              {activeBrand && (
                <p className="text-[11px] font-semibold text-slate-200">
                  {activeBrand.businessName} {activeBrand.phone ? `· ${activeBrand.phone}` : ''}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
