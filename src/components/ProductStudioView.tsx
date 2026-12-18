import React, { useState } from 'react';
import { Upload, Eraser, Download, PenTool, Sparkles, Loader2, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applyBrandKitToSlide } from '../data/templates';
import { compressImageFile, exportSlideToPng, removeSolidBackdrop } from '../lib/canvasRenderer';
import type { DesignProject, DesignSlide, SupportedLanguage } from '../types';

interface ProductStudioViewProps {
  onOpenInEditor: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const STUDIO_BACKDROPS = [
  { id: 'navy', label: 'Midnight Navy', bg: '#0F172A', text: '#FFFFFF', accent: '#7C3AED' },
  { id: 'travertine', label: 'Light Studio', bg: '#F1F5F9', text: '#0F172A', accent: '#6D28D9' },
  { id: 'violet', label: 'Royal Violet', bg: '#2E1065', text: '#FFFFFF', accent: '#F59E0B' },
  { id: 'forest', label: 'Botanical Dark', bg: '#064E3B', text: '#ECFDF5', accent: '#FBBF24' },
];

export function ProductStudioView({ onOpenInEditor, onToast }: ProductStudioViewProps) {
  const { activeBrand, getIdToken, firebaseUser } = useAuth();
  const [originalImage, setOriginalImage] = useState<string>('/src/assets/images/product_studio_sample_1797564498332.jpg');
  const [cutoutImage, setCutoutImage] = useState<string>('/src/assets/images/product_studio_sample_1797564498332.jpg');
  const [backdropRemoved, setBackdropRemoved] = useState(false);
  const [tolerance, setTolerance] = useState(38);
  const [backdropId, setBackdropId] = useState('navy');

  const [productName, setProductName] = useState('Aurora Botanical Serum');
  const [price, setPrice] = useState('₹899');
  const [offerBadge, setOfferBadge] = useState('BESTSELLER · FREE SHIPPING');
  const [tagline, setTagline] = useState('Cold-pressed botanical hydration for daily radiance.');
  const [ctaText, setCtaText] = useState('Order Now');
  const [language, setLanguage] = useState<SupportedLanguage>('English');

  const [processingBg, setProcessingBg] = useState(false);
  const [generatingCopy, setGeneratingCopy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const selectedBackdrop = STUDIO_BACKDROPS.find((b) => b.id === backdropId) || STUDIO_BACKDROPS[0];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 900, true);
      setOriginalImage(dataUrl);
      setCutoutImage(dataUrl);
      setBackdropRemoved(false);
      onToast('success', 'Product photo uploaded to studio.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to upload product photo.');
    }
  };

  const handleRemoveBackdrop = async () => {
    setProcessingBg(true);
    try {
      const resultUrl = await removeSolidBackdrop(originalImage, tolerance);
      setCutoutImage(resultUrl);
      setBackdropRemoved(true);
      onToast('success', 'Solid studio backdrop removed using edge-sampled canvas cutout.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Backdrop removal failed.');
    } finally {
      setProcessingBg(false);
    }
  };

  const handleResetCutout = () => {
    setCutoutImage(originalImage);
    setBackdropRemoved(false);
  };

  const handleGenerateCopy = async () => {
    const token = await getIdToken();
    if (!token) return;
    setGeneratingCopy(true);
    try {
      const resp = await fetch('/api/ai/product-poster-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productName,
          price,
          category: activeBrand?.category || 'E-Commerce',
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast('error', data.error || 'Unable to generate product copy.');
        return;
      }
      if (data.headline) setProductName(data.headline);
      if (data.tagline) setTagline(data.tagline);
      if (data.offerBadge) setOfferBadge(data.offerBadge);
      if (data.ctaText) setCtaText(data.ctaText);
      onToast('success', `Generated product ad copy in ${language} (1 credit used).`);
    } catch {
      onToast('error', 'Network error generating product copy.');
    } finally {
      setGeneratingCopy(false);
    }
  };

  const buildSlide = (): DesignSlide => {
    const fontFamily =
      language === 'Gujarati'
        ? 'Noto Sans Gujarati'
        : language === 'Hindi'
        ? 'Noto Sans Devanagari'
        : 'Plus Jakarta Sans';

    const slide: DesignSlide = {
      id: 'prod_slide_1',
      backgroundColor: selectedBackdrop.bg,
      layers: [
        {
          id: 'p_badge',
          type: 'badge',
          name: 'Offer Badge',
          x: 80,
          y: 70,
          width: 420,
          height: 52,
          text: offerBadge,
          fontSize: 20,
          fontFamily,
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: activeBrand?.accentColor || selectedBackdrop.accent,
          borderRadius: 10,
          textAlign: 'center',
        },
        {
          id: 'p_title',
          type: 'text',
          name: 'Product Name',
          x: 80,
          y: 150,
          width: 920,
          height: 130,
          text: productName,
          fontSize: 54,
          fontFamily,
          fontWeight: '800',
          color: selectedBackdrop.text,
          textAlign: 'left',
        },
        {
          id: 'p_img',
          type: 'image',
          name: 'Product Photo',
          x: 240,
          y: 300,
          width: 600,
          height: 460,
          src: cutoutImage,
          objectFit: 'contain',
          borderRadius: 18,
        },
        {
          id: 'p_tagline',
          type: 'text',
          name: 'Description',
          x: 80,
          y: 785,
          width: 620,
          height: 90,
          text: tagline,
          fontSize: 26,
          fontFamily,
          fontWeight: '400',
          color: selectedBackdrop.text,
          textAlign: 'left',
        },
        {
          id: 'p_price',
          type: 'badge',
          name: 'Price CTA',
          x: 730,
          y: 860,
          width: 270,
          height: 82,
          text: `${ctaText} · ${price}`,
          fontSize: 26,
          fontFamily,
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: activeBrand?.accentColor || selectedBackdrop.accent,
          borderRadius: 12,
          textAlign: 'center',
        },
      ],
    };
    return applyBrandKitToSlide(slide, activeBrand, 1080, 1080);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportSlideToPng(buildSlide(), 1080, 1080, `product-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
      onToast('success', 'Exported 1080×1080 product poster PNG.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleOpenEditor = () => {
    if (!firebaseUser) return;
    onOpenInEditor({
      id: `dsn_${Date.now()}`,
      ownerId: firebaseUser.uid,
      title: `Product Poster — ${productName}`.slice(0, 120),
      category: 'Product marketing',
      studioType: 'product',
      format: '1:1',
      width: 1080,
      height: 1080,
      slidesCount: 1,
      slides: [buildSlide()],
      thumbnailColor: selectedBackdrop.bg,
    });
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div>
          <h1 className="text-lg font-bold text-slate-950">Product Photo Studio</h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload your product photo, strip solid studio backgrounds directly in the browser, swap studio backdrops, and export e-commerce posters.
          </p>
        </div>

        {/* Upload & Backdrop Removal */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-950 hover:bg-violet-700 text-white rounded-lg cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              Upload Product Photo
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
            </label>
            <button
              type="button"
              disabled={processingBg}
              onClick={handleRemoveBackdrop}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {processingBg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eraser className="w-3.5 h-3.5 text-violet-700" />}
              Remove Solid Backdrop
            </button>
            {backdropRemoved && (
              <button
                type="button"
                onClick={handleResetCutout}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-slate-600 hover:text-slate-950 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Backdrop Cutout Tolerance ({tolerance}) — best on uniform/light studio backgrounds
            </label>
            <input
              type="range"
              min={15}
              max={80}
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
              className="w-full accent-violet-600"
            />
          </div>
        </div>

        {/* Studio Backdrop Replacement */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">Replace Studio Backdrop</label>
          <div className="grid grid-cols-2 gap-2">
            {STUDIO_BACKDROPS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBackdropId(b.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  backdropId === b.id
                    ? 'border-violet-600 bg-violet-50 text-violet-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span className="w-4 h-4 rounded-full border border-slate-300 shrink-0" style={{ backgroundColor: b.bg }} />
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product Details + Optional AI Copy */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Price</label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Badge</label>
              <input
                type="text"
                value={offerBadge}
                onChange={(e) => setOfferBadge(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CTA Text</label>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Gujarati">Gujarati</option>
            </select>
            <button
              type="button"
              disabled={generatingCopy}
              onClick={handleGenerateCopy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-950 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
            >
              {generatingCopy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Polish Copy with AI (1 Credit)
            </button>
          </div>
        </div>
      </div>

      {/* Live E-Commerce Poster Preview */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center space-y-5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">
            1080×1080 Product Advertisement Poster {backdropRemoved ? '· Cutout Active' : ''}
          </span>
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
          className="w-full max-w-[400px] aspect-square rounded-2xl p-6 flex flex-col justify-between shadow-xl overflow-hidden"
          style={{
            backgroundColor: selectedBackdrop.bg,
            color: selectedBackdrop.text,
          }}
        >
          <div className="space-y-2">
            <span
              className="inline-block px-2.5 py-1 rounded text-[10px] font-bold text-white"
              style={{ backgroundColor: activeBrand?.accentColor || selectedBackdrop.accent }}
            >
              {offerBadge}
            </span>
            <h2 className="text-xl font-bold leading-snug">{productName}</h2>
          </div>

          <div className="my-2 flex-1 flex items-center justify-center overflow-hidden">
            <img
              src={cutoutImage}
              alt={productName}
              referrerPolicy="no-referrer"
              className="max-h-48 w-auto object-contain rounded-lg"
            />
          </div>

          <div className="flex items-end justify-between gap-3 pt-2">
            <p className="text-[11px] opacity-85 leading-snug flex-1">{tagline}</p>
            <span
              className="inline-block px-3.5 py-2 rounded-lg text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: activeBrand?.accentColor || selectedBackdrop.accent }}
            >
              {ctaText} · {price}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
