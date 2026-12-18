import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Save, Loader2 } from 'lucide-react';
import {
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { compressImageFile } from '../lib/canvasRenderer';
import { useAuth } from '../context/AuthContext';
import { BUSINESS_CATEGORIES } from '../data/templates';

interface BrandKitViewProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function BrandKitView({ onToast }: BrandKitViewProps) {
  const { firebaseUser, activeBrand, refreshBrand } = useAuth();
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Retail');
  const [tagline, setTagline] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0F172A');
  const [secondaryColor, setSecondaryColor] = useState('#1E293B');
  const [accentColor, setAccentColor] = useState('#7C3AED');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (activeBrand) {
      setBusinessName(activeBrand.businessName || '');
      setCategory(activeBrand.category || 'Retail');
      setTagline(activeBrand.tagline || '');
      setPrimaryColor(activeBrand.primaryColor || '#0F172A');
      setSecondaryColor(activeBrand.secondaryColor || '#1E293B');
      setAccentColor(activeBrand.accentColor || '#7C3AED');
      setPhone(activeBrand.phone || '');
      setEmail(activeBrand.email || '');
      setWebsite(activeBrand.website || '');
      setAddress(activeBrand.address || '');
      setLogoDataUrl(activeBrand.logoDataUrl || '');
    }
  }, [activeBrand]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, true);
      if (compressed.length > 340000) {
        onToast('error', 'Logo image is too detailed after compression. Please use a simpler PNG/JPG.');
        return;
      }
      setLogoDataUrl(compressed);
      onToast('success', 'Logo loaded into Brand Kit preview.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to process logo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = firebaseUser?.uid;
    if (!uid) return;

    const cleanName = businessName.trim().slice(0, 120);
    if (!cleanName) {
      onToast('error', 'Please enter your business name.');
      return;
    }

    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    if (!hexRegex.test(primaryColor) || !hexRegex.test(secondaryColor) || !hexRegex.test(accentColor)) {
      onToast('error', 'Brand colors must be valid 6-digit hex codes (e.g. #7C3AED).');
      return;
    }

    setSaving(true);
    const brandId = activeBrand?.id || `brand_${uid}`;
    const brandRef = doc(db, 'brands', brandId);
    try {
      const existingSnap = await getDoc(brandRef);
      const payload = {
        businessName: cleanName,
        category: category.slice(0, 60),
        tagline: tagline.trim().slice(0, 160),
        primaryColor,
        secondaryColor,
        accentColor,
        phone: phone.trim().slice(0, 30),
        email: email.trim().slice(0, 120),
        website: website.trim().slice(0, 200),
        address: address.trim().slice(0, 200),
        logoDataUrl: logoDataUrl.slice(0, 350000),
        updatedAt: serverTimestamp(),
      };

      if (existingSnap.exists()) {
        await updateDoc(brandRef, payload);
      } else {
        await setDoc(brandRef, {
          id: brandId,
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      // Sync user's businessName field as well
      await updateDoc(doc(db, 'users', uid), {
        businessName: cleanName,
        updatedAt: serverTimestamp(),
      });

      await refreshBrand();
      onToast('success', 'Brand Kit saved. Future templates and AI posts will reuse this identity.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `brands/${brandId}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
      >
        <div>
          <h1 className="text-xl font-bold text-slate-950">Business Brand Kit</h1>
          <p className="text-xs text-slate-500 mt-1">
            Save your logo, colors, and contact details once to automatically brand future creatives.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Business Name *</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Vastra Handlooms"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Business Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              {BUSINESS_CATEGORIES.filter((c) => c !== 'All Categories').map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Brand Tagline / Identity</label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g. Handcrafted Textiles Since 1998"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
          />
        </div>

        {/* Logo Upload */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">Business Logo</label>
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
              {logoDataUrl ? (
                <img src={logoDataUrl} alt="Brand logo preview" className="w-full h-full object-contain p-1.5" />
              ) : (
                <span className="text-[11px] text-slate-400">No logo</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Upload PNG / JPG
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl('')}
                  className="p-2 text-slate-500 hover:text-red-600 rounded-lg cursor-pointer"
                  aria-label="Remove logo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Colors */}
        <div className="grid grid-cols-3 gap-4">
          {[
            ['Primary', primaryColor, setPrimaryColor],
            ['Secondary', secondaryColor, setSecondaryColor],
            ['Accent', accentColor, setAccentColor],
          ].map(([label, val, setter]) => (
            <div key={String(label)}>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{String(label)} Color</label>
              <div className="flex items-center gap-2 border border-slate-200 rounded-xl p-2">
                <input
                  type="color"
                  value={String(val)}
                  onChange={(e) => (setter as (v: string) => void)(e.target.value.toUpperCase())}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={String(val)}
                  onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                  className="w-full text-xs font-mono text-slate-800 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Contact Info */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone / WhatsApp</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98250 00000"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Business Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="orders@brand.in"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Website / Instagram Handle</label>
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="www.brand.in"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">City / Store Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="C.G. Road, Ahmedabad"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 bg-slate-950 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Brand Kit
        </button>
      </form>

      {/* Live Brand Identity Preview */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <p className="text-xs font-semibold text-slate-500 mb-4">LIVE BRAND IDENTITY CARD</p>
          <div
            className="rounded-xl p-6 text-white flex flex-col justify-between min-h-[280px]"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className="inline-block px-2.5 py-1 rounded text-[11px] font-bold text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  {category}
                </span>
                <h2 className="text-2xl font-bold mt-3">
                  {businessName || 'Your Business Name'}
                </h2>
                <p className="text-xs text-slate-200 mt-1">
                  {tagline || 'Your business tagline appears automatically on generated creatives.'}
                </p>
              </div>
              {logoDataUrl && (
                <img
                  src={logoDataUrl}
                  alt="Logo"
                  className="w-14 h-14 rounded-lg bg-white/95 p-1.5 object-contain shrink-0"
                />
              )}
            </div>

            <div className="pt-5 border-t border-white/15 text-xs text-slate-200 space-y-1">
              {phone && <p>{phone}</p>}
              {website && <p>{website}</p>}
              {address && <p>{address}</p>}
              {!phone && !website && !address && (
                <p className="text-slate-400">Contact signature appears here</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
