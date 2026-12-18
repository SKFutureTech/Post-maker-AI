import React, { useState } from 'react';
import { Download, PenTool, Upload, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applyBrandKitToSlide, FORMAT_DIMENSIONS } from '../data/templates';
import { compressImageFile, exportSlideToPng } from '../lib/canvasRenderer';
import type { CanvasFormat, DesignProject, DesignSlide } from '../types';

interface InstagramStudioViewProps {
  onOpenInEditor: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const CREATIVE_MODES = [
  { id: 'promo', label: 'Promotional Creative', defaultBadge: 'LIMITED OFFER', defaultHeadline: 'Flat 25% Off This Weekend' },
  { id: 'festival', label: 'Festival Greeting', defaultBadge: 'FESTIVE WISHES', defaultHeadline: 'Warm Wishes & Festive Deals' },
  { id: 'product', label: 'Product Advertisement', defaultBadge: 'NEW ARRIVAL', defaultHeadline: 'Crafted For Everyday Comfort' },
];

export function InstagramStudioView({ onOpenInEditor, onToast }: InstagramStudioViewProps) {
  const { activeBrand, firebaseUser } = useAuth();
  const [format, setFormat] = useState<CanvasFormat>('1:1');
  const [modeId, setModeId] = useState('promo');
  const [badgeText, setBadgeText] = useState('LIMITED OFFER');
  const [headline, setHeadline] = useState('Flat 25% Off This Weekend');
  const [subcopy, setSubcopy] = useState('Visit our store or message us on WhatsApp to place your order today.');
  const [ctaText, setCtaText] = useState('Shop Now');
  const [bgColor, setBgColor] = useState(activeBrand?.primaryColor || '#0F172A');
  const [accentColor, setAccentColor] = useState(activeBrand?.accentColor || '#7C3AED');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [bgImage, setBgImage] = useState<string>('/src/assets/images/template_fashion_boutique_1797564498992.jpg');
  const [exporting, setExporting] = useState(false);

  const handleModeSwitch = (id: string) => {
    setModeId(id);
    const found = CREATIVE_MODES.find((m) => m.id === id);
    if (found) {
      setBadgeText(found.defaultBadge);
      setHeadline(found.defaultHeadline);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 1080, false);
      setBgImage(url);
      onToast('success', 'Custom image loaded into Instagram Studio.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to upload image.');
    }
  };

  const buildSlide = (): DesignSlide => {
    const dims = FORMAT_DIMENSIONS[format];
    const base: DesignSlide = {
      id: 'ig_slide_1',
      backgroundColor: bgColor,
      backgroundImage: bgImage || undefined,
      backgroundOpacity: 0.48,
      layers: [
        {
          id: 'ig_badge',
          type: 'badge',
          name: 'Kicker',
          x: 80,
          y: 90,
          width: 320,
          height: 54,
          text: badgeText,
          fontSize: 22,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: accentColor,
          borderRadius: 10,
          textAlign: 'center',
        },
        {
          id: 'ig_headline',
          type: 'text',
          name: 'Headline',
          x: 80,
          y: Math.round(dims.height * 0.25),
          width: dims.width - 160,
          height: 260,
          text: headline,
          fontSize: format === '9:16' ? 76 : 64,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '800',
          color: textColor,
          textAlign: 'left',
        },
        {
          id: 'ig_sub',
          type: 'text',
          name: 'Description',
          x: 80,
          y: Math.round(dims.height * 0.56),
          width: dims.width - 160,
          height: 180,
          text: subcopy,
          fontSize: 30,
          fontFamily: 'DM Sans',
          fontWeight: '400',
          color: '#E2E8F0',
          textAlign: 'left',
        },
        {
          id: 'ig_cta',
          type: 'badge',
          name: 'Action CTA',
          x: 80,
          y: dims.height - 190,
          width: 340,
          height: 74,
          text: ctaText,
          fontSize: 26,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: accentColor,
          borderRadius: 12,
          textAlign: 'center',
        },
      ],
    };
    return applyBrandKitToSlide(base, activeBrand, dims.width, dims.height);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const dims = FORMAT_DIMENSIONS[format];
      await exportSlideToPng(buildSlide(), dims.width, dims.height, `instagram-${format.replace(':', 'x')}.png`);
      onToast('success', `Exported ${dims.label} PNG.`);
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
      title: `Instagram ${format} — ${headline.slice(0, 40)}`,
      category: activeBrand?.category || 'Retail',
      studioType: 'instagram',
      format,
      width: dims.width,
      height: dims.height,
      slidesCount: 1,
      slides: [buildSlide()],
      thumbnailColor: bgColor,
    });
  };

  const dims = FORMAT_DIMENSIONS[format];
  const aspectRatioCss = `${dims.width} / ${dims.height}`;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div>
          <h1 className="text-lg font-bold text-slate-950">Instagram Studio</h1>
          <p className="text-xs text-slate-500 mt-1">
            Build Square Posts (1:1), Portrait Posts (4:5), and Vertical Stories (9:16) with live styling.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">Instagram Format</label>
          <div className="grid grid-cols-3 gap-2">
            {(['1:1', '4:5', '9:16'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  format === f
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {f === '1:1' ? 'Square (1:1)' : f === '4:5' ? 'Portrait (4:5)' : 'Story (9:16)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">Creative Type</label>
          <div className="flex flex-wrap gap-2">
            {CREATIVE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeSwitch(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  modeId === m.id
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Label</label>
            <input
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Supporting Copy</label>
            <textarea
              rows={2}
              value={subcopy}
              onChange={(e) => setSubcopy(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">CTA Button Text</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Background</label>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="w-full h-9 rounded border border-slate-200 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Accent</label>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-full h-9 rounded border border-slate-200 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text</label>
            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              className="w-full h-9 rounded border border-slate-200 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload Background Photo
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} className="hidden" />
          </label>
          {bgImage && (
            <button
              type="button"
              onClick={() => setBgImage('')}
              className="text-xs text-red-600 font-medium px-2 py-1.5 cursor-pointer"
            >
              Remove Photo
            </button>
          )}
        </div>
      </div>

      {/* Live Preview */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center space-y-5">
        <div className="w-full flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">{dims.label}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenEditor}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" />
              Open in Editor
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white rounded-xl cursor-pointer disabled:opacity-60"
            >
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Export PNG
            </button>
          </div>
        </div>

        <div
          className="w-full max-w-[360px] rounded-xl overflow-hidden shadow-xl relative flex flex-col justify-between p-6"
          style={{
            aspectRatio: aspectRatioCss,
            backgroundColor: bgColor,
            color: textColor,
          }}
        >
          {bgImage && (
            <img
              src={bgImage}
              alt="Instagram creative background"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-50"
            />
          )}
          <div className="relative z-10 space-y-3">
            <span
              className="inline-block px-3 py-1 rounded text-[11px] font-bold text-white"
              style={{ backgroundColor: accentColor }}
            >
              {badgeText}
            </span>
            <h2 className="text-2xl font-bold leading-tight">{headline}</h2>
            <p className="text-xs text-slate-200 leading-relaxed">{subcopy}</p>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2 pt-4">
            <span
              className="inline-block px-4 py-2 rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: accentColor }}
            >
              {ctaText}
            </span>
            {activeBrand && (
              <span className="text-[11px] font-semibold text-slate-200 truncate">
                {activeBrand.businessName}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
