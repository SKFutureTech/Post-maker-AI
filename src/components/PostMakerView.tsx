import React, { useState } from 'react';
import { Sparkles, Copy, Check, PenTool, Loader2, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applyBrandKitToSlide, BUSINESS_CATEGORIES, FORMAT_DIMENSIONS } from '../data/templates';
import type {
  CanvasFormat,
  DesignProject,
  DesignSlide,
  GeneratedPostResult,
  SupportedLanguage,
} from '../types';

interface PostMakerViewProps {
  onOpenInEditor: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function PostMakerView({ onOpenInEditor, onToast }: PostMakerViewProps) {
  const { activeBrand, getIdToken, firebaseUser } = useAuth();
  const [businessCategory, setBusinessCategory] = useState(activeBrand?.category || 'Retail');
  const [purpose, setPurpose] = useState('Promotional Offer');
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [brandName, setBrandName] = useState(activeBrand?.businessName || '');
  const [headline, setHeadline] = useState('');
  const [description, setDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('Local shoppers and families');
  const [designStyle, setDesignStyle] = useState('Dark Navy & Violet Editorial');
  const [dimensions, setDimensions] = useState<CanvasFormat>('1:1');

  const [generating, setGenerating] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [result, setResult] = useState<GeneratedPostResult | null>(null);
  const [generatedArtUrl, setGeneratedArtUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) {
      onToast('error', 'Please sign in first.');
      return;
    }

    setGenerating(true);
    try {
      const resp = await fetch('/api/ai/generate-post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          businessCategory,
          purpose,
          language,
          brandName: brandName.trim() || activeBrand?.businessName || 'Our Business',
          headline,
          description,
          targetAudience,
          designStyle,
          dimensions,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast('error', data.error || 'Failed to generate post.');
        return;
      }
      setResult(data as GeneratedPostResult);
      setGeneratedArtUrl(null);
      onToast('success', `Post generated in ${language} (2 credits used).`);
    } catch {
      onToast('error', 'Network error while generating post.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateArtwork = async () => {
    if (!result) return;
    const token = await getIdToken();
    if (!token) return;

    setGeneratingImage(true);
    try {
      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: `${businessCategory} commercial background for ${purpose}, ${designStyle} aesthetic, clean studio lighting, no text`,
          aspectRatio: dimensions,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast('error', data.error || 'AI artwork generation unavailable on current API key.');
        return;
      }
      setGeneratedArtUrl(data.imageDataUrl);
      onToast('success', 'AI background artwork generated (4 credits used).');
    } catch {
      onToast('error', 'Unable to connect to image generation endpoint.');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleOpenInEditor = () => {
    if (!result || !firebaseUser) return;
    const dims = FORMAT_DIMENSIONS[dimensions];
    const fontForLang =
      language === 'Gujarati'
        ? 'Noto Sans Gujarati'
        : language === 'Hindi'
        ? 'Noto Sans Devanagari'
        : 'Plus Jakarta Sans';

    const bgColor = result.palette?.background || '#0F172A';
    const accent = activeBrand?.accentColor || result.palette?.accent || '#7C3AED';
    const textCol = result.palette?.text || '#FFFFFF';

    let slide: DesignSlide = {
      id: 'slide_1',
      backgroundColor: bgColor,
      ...(generatedArtUrl ? { backgroundImage: generatedArtUrl, backgroundOpacity: 0.45 } : {}),
      layers: [
        {
          id: 'pm_badge',
          type: 'badge',
          name: 'Kicker Badge',
          x: 80,
          y: 90,
          width: 340,
          height: 54,
          text: result.badgeText,
          fontSize: 22,
          fontFamily: fontForLang,
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: accent,
          borderRadius: 10,
          textAlign: 'center',
        },
        {
          id: 'pm_headline',
          type: 'text',
          name: 'Main Headline',
          x: 80,
          y: 190,
          width: dims.width - 160,
          height: 250,
          text: result.headline,
          fontSize: 64,
          fontFamily: fontForLang,
          fontWeight: '800',
          color: textCol,
          textAlign: 'left',
        },
        {
          id: 'pm_sub',
          type: 'text',
          name: 'Subheadline',
          x: 80,
          y: Math.round(dims.height * 0.48),
          width: dims.width - 160,
          height: 170,
          text: `${result.subheadline}\n\n${result.bodyCopy}`,
          fontSize: 30,
          fontFamily: fontForLang,
          fontWeight: '400',
          color: '#E2E8F0',
          textAlign: 'left',
        },
        {
          id: 'pm_cta',
          type: 'badge',
          name: 'Action CTA',
          x: 80,
          y: dims.height - 190,
          width: 380,
          height: 76,
          text: result.ctaText,
          fontSize: 26,
          fontFamily: fontForLang,
          fontWeight: '700',
          color: '#FFFFFF',
          backgroundColor: accent,
          borderRadius: 12,
          textAlign: 'center',
        },
      ],
    };

    slide = applyBrandKitToSlide(slide, activeBrand, dims.width, dims.height);

    onOpenInEditor({
      id: `dsn_${Date.now()}`,
      ownerId: firebaseUser.uid,
      title: `${brandName || businessCategory} — ${purpose}`.slice(0, 120),
      category: businessCategory,
      studioType: 'post-maker',
      format: dimensions,
      width: dims.width,
      height: dims.height,
      slidesCount: 1,
      slides: [slide],
      thumbnailColor: bgColor,
    });
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Input Form */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
      >
        <div>
          <h1 className="text-lg font-bold text-slate-950">AI Post Maker</h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate complete promotional copy, localized headlines, captions, and editable canvas creatives (2 credits).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dimensions</label>
            <select
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value as CanvasFormat)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="1:1">1:1 Square</option>
              <option value="4:5">4:5 Portrait</option>
              <option value="9:16">9:16 Story</option>
              <option value="16:9">16:9 Landscape</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business Category</label>
            <select
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              {BUSINESS_CATEGORIES.filter((c) => c !== 'All Categories').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Post Purpose</label>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option>Promotional Offer</option>
              <option>New Product Launch</option>
              <option>Grand Opening</option>
              <option>Festival Greeting</option>
              <option>Educational Tip</option>
              <option>Store Announcement</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Name</label>
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder={activeBrand?.businessName || 'e.g. Navkar Sweets & Cafe'}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Headline Idea (Optional)</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Flat 20% Off Festive Gift Hampers"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Promotional Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your offer, timing, pricing, or special highlights..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Design Style</label>
            <select
              value={designStyle}
              onChange={(e) => setDesignStyle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option>Dark Navy & Violet Editorial</option>
              <option>Clean Minimalist Light</option>
              <option>Festive Warm Gold</option>
              <option>High-Contrast Retail Sale</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-slate-950 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate Post Creative (2 Credits)
        </button>
      </form>

      {/* Output & Live Creative Preview */}
      <div className="lg:col-span-7 space-y-5">
        {!result ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">Ready to Generate</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Choose your business category, language (Gujarati, Hindi, or English), and promotional details to build a complete post layout and social caption.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {/* Visual Poster Preview */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div
                className="rounded-xl p-6 min-h-[340px] flex flex-col justify-between relative overflow-hidden"
                style={{
                  backgroundColor: result.palette?.background || '#0F172A',
                  color: result.palette?.text || '#FFFFFF',
                }}
              >
                {generatedArtUrl && (
                  <img
                    src={generatedArtUrl}
                    alt="Generated AI studio backdrop"
                    className="absolute inset-0 w-full h-full object-cover opacity-45"
                  />
                )}
                <div className="relative z-10 space-y-3">
                  <span
                    className="inline-block px-3 py-1 rounded-md text-xs font-bold text-white"
                    style={{ backgroundColor: activeBrand?.accentColor || result.palette?.accent || '#7C3AED' }}
                  >
                    {result.badgeText}
                  </span>
                  <h2 className="text-2xl font-bold leading-tight">{result.headline}</h2>
                  <p className="text-xs opacity-90 leading-relaxed">{result.subheadline}</p>
                  <p className="text-xs opacity-80 leading-relaxed">{result.bodyCopy}</p>
                </div>

                <div className="relative z-10 pt-5 flex items-center justify-between gap-3">
                  <span
                    className="inline-block px-4 py-2 rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: activeBrand?.accentColor || result.palette?.accent || '#7C3AED' }}
                  >
                    {result.ctaText}
                  </span>
                  {activeBrand && (
                    <span className="text-[11px] font-semibold opacity-80 truncate">
                      {activeBrand.businessName}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleOpenInEditor}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <PenTool className="w-4 h-4" />
                  Customize & Export PNG in Editor
                </button>
                <button
                  type="button"
                  disabled={generatingImage}
                  onClick={handleGenerateArtwork}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {generatingImage ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImageIcon className="w-4 h-4" />
                  )}
                  Generate AI Image Backdrop (4 Credits)
                </button>
              </div>
            </div>

            {/* Marketing Copy & Hashtags */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-bold text-slate-900">Social Media Caption</p>
                  <button
                    type="button"
                    onClick={() => copyText('cap', result.caption)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 cursor-pointer"
                  >
                    {copiedKey === 'cap' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'cap' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 leading-relaxed whitespace-pre-wrap">
                  {result.caption}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-bold text-slate-900">Hashtags</p>
                  <button
                    type="button"
                    onClick={() => copyText('tags', result.hashtags.join(' '))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 cursor-pointer"
                  >
                    {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'tags' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs font-mono text-violet-800 bg-violet-50/70 border border-violet-200 rounded-xl p-3.5 leading-relaxed">
                  {result.hashtags.join(' ')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
