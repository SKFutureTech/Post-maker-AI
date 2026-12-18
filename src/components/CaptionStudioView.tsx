import React, { useState } from 'react';
import { Sparkles, Copy, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BUSINESS_CATEGORIES } from '../data/templates';
import type { GeneratedCaptionResult, SupportedLanguage } from '../types';

interface CaptionStudioViewProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function CaptionStudioView({ onToast }: CaptionStudioViewProps) {
  const { activeBrand, getIdToken } = useAuth();
  const [businessName, setBusinessName] = useState(activeBrand?.businessName || '');
  const [category, setCategory] = useState(activeBrand?.category || 'Retail');
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [tone, setTone] = useState('Warm & Trustworthy');
  const [topic, setTopic] = useState('');
  const [offerDetails, setOfferDetails] = useState('');

  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GeneratedCaptionResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onToast('error', 'Please describe your post topic or product.');
      return;
    }
    const token = await getIdToken();
    if (!token) return;

    setGenerating(true);
    try {
      const resp = await fetch('/api/ai/generate-caption', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          businessName: businessName.trim() || activeBrand?.businessName || 'My Business',
          category,
          language,
          tone,
          topic: topic.trim(),
          offerDetails: offerDetails.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast('error', data.error || 'Caption generation failed.');
        return;
      }
      setResult(data as GeneratedCaptionResult);
      onToast('success', `Generated marketing copy in ${language} (1 credit used).`);
    } catch {
      onToast('error', 'Network error generating captions.');
    } finally {
      setGenerating(false);
    }
  };

  const copyBlock = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
      >
        <div>
          <h1 className="text-lg font-bold text-slate-950">AI Caption Studio</h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate Instagram captions, Facebook posts, ad copy, product descriptions, headlines, and hashtags in Gujarati, Hindi, or English (1 credit).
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option>Warm & Trustworthy</option>
              <option>Festive & Celebratory</option>
              <option>Urgent Sale / Offer</option>
              <option>Luxury & Editorial</option>
              <option>Friendly Local Shop</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={activeBrand?.businessName || 'Your Business'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              {BUSINESS_CATEGORIES.filter((c) => c !== 'All Categories').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Post Topic or Product *</label>
          <textarea
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Launching pure cotton summer kurtis with custom tailoring in Surat"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Offer or CTA Details (Optional)</label>
          <input
            type="text"
            value={offerDetails}
            onChange={(e) => setOfferDetails(e.target.value)}
            placeholder="e.g. 15% off on first order, WhatsApp +91..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>

        <button
          type="submit"
          disabled={generating}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-slate-950 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate Copy Suite (1 Credit)
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {!result ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">No Copy Generated Yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Enter your product or announcement on the left to create platform-ready copy across Instagram, Facebook, and Ads.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {[
              { id: 'ig', label: 'Instagram Caption', value: result.instagramCaption },
              { id: 'fb', label: 'Facebook Post', value: result.facebookPost },
              { id: 'ad', label: 'Business Advertisement Copy', value: result.adCopy },
              { id: 'prod', label: 'Product Description', value: result.productDescription },
            ].map((block) => (
              <div key={block.id} className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-bold text-slate-950">{block.label}</h2>
                  <button
                    type="button"
                    onClick={() => copyBlock(block.id, block.value)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 cursor-pointer"
                  >
                    {copiedKey === block.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === block.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{block.value}</p>
              </div>
            ))}

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <h2 className="text-xs font-bold text-slate-950 mb-3">Promotional Headlines</h2>
              <ul className="space-y-2">
                {result.headlines.map((h, i) => (
                  <li key={i} className="text-sm font-semibold text-slate-900 bg-slate-50 px-3.5 py-2 rounded-lg">
                    {h}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-bold text-slate-950">Hashtag Suggestions</h2>
                <button
                  type="button"
                  onClick={() => copyBlock('tags', result.hashtags.join(' '))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 cursor-pointer"
                >
                  {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'tags' ? 'Copied' : 'Copy All'}
                </button>
              </div>
              <p className="text-xs font-mono text-violet-800 leading-relaxed">{result.hashtags.join(' ')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
