import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Type,
  Image as ImageIcon,
  Square,
  Undo2,
  Redo2,
  Download,
  Save,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  Plus,
  ChevronLeft,
  ChevronRight,
  Palette,
  Loader2,
  Tag,
} from 'lucide-react';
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
import { useAuth } from '../context/AuthContext';
import { compressImageFile, exportSlideToPng } from '../lib/canvasRenderer';
import { applyBrandKitToSlide, FORMAT_DIMENSIONS } from '../data/templates';
import type { CanvasFormat, CanvasLayer, DesignProject, DesignSlide } from '../types';

interface DesignEditorProps {
  initialProject: DesignProject | null;
  onProjectSaved: (project: DesignProject) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'DM Sans',
  'Playfair Display',
  'JetBrains Mono',
  'Noto Sans Devanagari',
  'Noto Sans Gujarati',
];

function createDefaultProject(uid: string): DesignProject {
  return {
    id: `dsn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: uid,
    title: 'Untitled Creative',
    category: 'Retail',
    studioType: 'editor',
    format: '1:1',
    width: 1080,
    height: 1080,
    slidesCount: 1,
    slides: [
      {
        id: 'slide_1',
        backgroundColor: '#0F172A',
        backgroundGradient: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 100%)',
        layers: [
          {
            id: 'layer_badge',
            type: 'badge',
            name: 'Top Badge',
            x: 80,
            y: 90,
            width: 320,
            height: 54,
            text: 'NEW COLLECTION',
            fontSize: 22,
            fontFamily: 'Plus Jakarta Sans',
            fontWeight: '700',
            color: '#FFFFFF',
            backgroundColor: '#7C3AED',
            borderRadius: 10,
            textAlign: 'center',
          },
          {
            id: 'layer_title',
            type: 'text',
            name: 'Headline',
            x: 80,
            y: 210,
            width: 900,
            height: 240,
            text: 'Design Your Next Campaign in Minutes',
            fontSize: 68,
            fontFamily: 'Plus Jakarta Sans',
            fontWeight: '800',
            color: '#FFFFFF',
            textAlign: 'left',
          },
          {
            id: 'layer_cta',
            type: 'badge',
            name: 'Call to Action',
            x: 80,
            y: 860,
            width: 340,
            height: 76,
            text: 'Visit Store Today',
            fontSize: 26,
            fontFamily: 'Plus Jakarta Sans',
            fontWeight: '700',
            color: '#0F172A',
            backgroundColor: '#FFFFFF',
            borderRadius: 12,
            textAlign: 'center',
          },
        ],
      },
    ],
  };
}

export function DesignEditor({ initialProject, onProjectSaved, onToast }: DesignEditorProps) {
  const { firebaseUser, userProfile, activeBrand } = useAuth();
  const uid = firebaseUser?.uid || 'anon';

  const [project, setProject] = useState<DesignProject>(() =>
    initialProject ? structuredClone(initialProject) : createDefaultProject(uid)
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => project.slides[0]?.layers[0]?.id ?? null
  );
  const [history, setHistory] = useState<DesignSlide[][]>([]);
  const [redoStack, setRedoStack] = useState<DesignSlide[][]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const [stageWidthPx, setStageWidthPx] = useState(440);

  // Sync if user opens a new template/project from outside
  useEffect(() => {
    if (initialProject) {
      setProject(structuredClone(initialProject));
      setActiveSlideIdx(0);
      setSelectedLayerId(initialProject.slides[0]?.layers[0]?.id ?? null);
      setHistory([]);
      setRedoStack([]);
    }
  }, [initialProject]);

  // Responsive canvas scaling on desktop & mobile
  useEffect(() => {
    const updateSize = () => {
      if (!stageWrapRef.current) return;
      const availW = stageWrapRef.current.clientWidth - 24;
      const maxRenderW = Math.min(540, Math.max(260, availW));
      setStageWidthPx(maxRenderW);
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const scale = stageWidthPx / project.width;
  const stageHeightPx = Math.round(project.height * scale);

  const currentSlide = project.slides[activeSlideIdx] || project.slides[0];
  const selectedLayer = currentSlide?.layers.find((l) => l.id === selectedLayerId) || null;

  const commitSlidesChange = useCallback(
    (updater: (prevSlides: DesignSlide[]) => DesignSlide[]) => {
      setProject((prev) => {
        setHistory((h) => [...h.slice(-24), structuredClone(prev.slides)]);
        setRedoStack([]);
        const nextSlides = updater(prev.slides);
        return {
          ...prev,
          slides: nextSlides,
          slidesCount: nextSlides.length,
        };
      });
    },
    []
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prevSlides = history[history.length - 1];
    setRedoStack((r) => [...r, structuredClone(project.slides)]);
    setHistory((h) => h.slice(0, -1));
    setProject((p) => ({ ...p, slides: prevSlides, slidesCount: prevSlides.length }));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextSlides = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, structuredClone(project.slides)]);
    setRedoStack((r) => r.slice(0, -1));
    setProject((p) => ({ ...p, slides: nextSlides, slidesCount: nextSlides.length }));
  };

  const updateCurrentLayer = (patch: Partial<CanvasLayer>, recordHistory = false) => {
    if (!selectedLayerId) return;
    const applyUpdate = (slides: DesignSlide[]) =>
      slides.map((s, idx) =>
        idx !== activeSlideIdx
          ? s
          : {
              ...s,
              layers: s.layers.map((l) => (l.id === selectedLayerId ? { ...l, ...patch } : l)),
            }
      );

    if (recordHistory) {
      commitSlidesChange(applyUpdate);
    } else {
      setProject((prev) => ({ ...prev, slides: applyUpdate(prev.slides) }));
    }
  };

  // Drag & Resize pointer interaction (Desktop + Touch)
  const dragStateRef = useRef<{
    mode: 'drag' | 'resize';
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const handleLayerPointerDown = (
    e: React.PointerEvent,
    layer: CanvasLayer,
    mode: 'drag' | 'resize'
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedLayerId(layer.id);
    setHistory((h) => [...h.slice(-24), structuredClone(project.slides)]);
    setRedoStack([]);
    dragStateRef.current = {
      mode,
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st) return;
    const dx = Math.round((e.clientX - st.startX) / scale);
    const dy = Math.round((e.clientY - st.startY) / scale);

    setProject((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) =>
        idx !== activeSlideIdx
          ? s
          : {
              ...s,
              layers: s.layers.map((l) => {
                if (l.id !== st.layerId) return l;
                if (st.mode === 'drag') {
                  return { ...l, x: st.origX + dx, y: st.origY + dy };
                }
                return {
                  ...l,
                  width: Math.max(60, st.origW + dx),
                  height: Math.max(36, st.origH + dy),
                };
              }),
            }
      ),
    }));
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const addTextLayer = () => {
    const newLayer: CanvasLayer = {
      id: `txt_${Date.now()}`,
      type: 'text',
      name: 'Text Layer',
      x: 100,
      y: Math.round(project.height * 0.42),
      width: Math.round(project.width * 0.72),
      height: 120,
      text: 'Edit this headline text',
      fontSize: 44,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '700',
      color: '#FFFFFF',
      textAlign: 'left',
    };
    commitSlidesChange((slides) =>
      slides.map((s, i) => (i === activeSlideIdx ? { ...s, layers: [...s.layers, newLayer] } : s))
    );
    setSelectedLayerId(newLayer.id);
  };

  const addBadgeLayer = () => {
    const newLayer: CanvasLayer = {
      id: `bdg_${Date.now()}`,
      type: 'badge',
      name: 'Badge CTA',
      x: 100,
      y: Math.round(project.height * 0.75),
      width: 340,
      height: 70,
      text: 'Book Now',
      fontSize: 26,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '700',
      color: '#FFFFFF',
      backgroundColor: activeBrand?.accentColor || '#7C3AED',
      borderRadius: 12,
      textAlign: 'center',
    };
    commitSlidesChange((slides) =>
      slides.map((s, i) => (i === activeSlideIdx ? { ...s, layers: [...s.layers, newLayer] } : s))
    );
    setSelectedLayerId(newLayer.id);
  };

  const addShapeLayer = () => {
    const newLayer: CanvasLayer = {
      id: `shp_${Date.now()}`,
      type: 'shape',
      name: 'Accent Box',
      x: 80,
      y: 80,
      width: 420,
      height: 220,
      backgroundColor: '#1E293B',
      borderColor: '#7C3AED',
      borderWidth: 2,
      borderRadius: 16,
      opacity: 0.9,
    };
    commitSlidesChange((slides) =>
      slides.map((s, i) => (i === activeSlideIdx ? { ...s, layers: [...s.layers, newLayer] } : s))
    );
    setSelectedLayerId(newLayer.id);
  };

  const handleUploadImageLayer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 780, true);
      const newLayer: CanvasLayer = {
        id: `img_${Date.now()}`,
        type: 'image',
        name: file.name.slice(0, 24),
        x: Math.round(project.width * 0.2),
        y: Math.round(project.height * 0.25),
        width: Math.round(project.width * 0.55),
        height: Math.round(project.width * 0.55),
        src: dataUrl,
        objectFit: 'contain',
        borderRadius: 16,
      };
      commitSlidesChange((slides) =>
        slides.map((s, i) => (i === activeSlideIdx ? { ...s, layers: [...s.layers, newLayer] } : s))
      );
      setSelectedLayerId(newLayer.id);
      onToast('success', 'Image added to canvas.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleUploadBgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 1080, false);
      commitSlidesChange((slides) =>
        slides.map((s, i) =>
          i === activeSlideIdx ? { ...s, backgroundImage: dataUrl, backgroundOpacity: 0.6 } : s
        )
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to upload background.');
    }
  };

  const moveLayerOrder = (dir: 'up' | 'down') => {
    if (!selectedLayerId) return;
    commitSlidesChange((slides) =>
      slides.map((s, idx) => {
        if (idx !== activeSlideIdx) return s;
        const layers = [...s.layers];
        const i = layers.findIndex((l) => l.id === selectedLayerId);
        if (i < 0) return s;
        const target = dir === 'up' ? i + 1 : i - 1;
        if (target < 0 || target >= layers.length) return s;
        [layers[i], layers[target]] = [layers[target], layers[i]];
        return { ...s, layers };
      })
    );
  };

  const deleteSelectedLayer = () => {
    if (!selectedLayerId) return;
    commitSlidesChange((slides) =>
      slides.map((s, idx) =>
        idx !== activeSlideIdx ? s : { ...s, layers: s.layers.filter((l) => l.id !== selectedLayerId) }
      )
    );
    setSelectedLayerId(null);
  };

  const handleChangeFormat = (format: CanvasFormat) => {
    const dims = FORMAT_DIMENSIONS[format];
    setProject((p) => ({
      ...p,
      format,
      width: dims.width,
      height: dims.height,
    }));
  };

  const handleApplyBrand = () => {
    if (!activeBrand) {
      onToast('error', 'Save a Brand Kit first in the Brand Kit tab.');
      return;
    }
    commitSlidesChange((slides) =>
      slides.map((s, idx) =>
        idx === activeSlideIdx ? applyBrandKitToSlide(s, activeBrand, project.width, project.height) : s
      )
    );
    onToast('success', `Applied ${activeBrand.businessName} Brand Kit to slide.`);
  };

  const handleAddSlide = () => {
    if (project.slides.length >= 10) {
      onToast('error', 'Maximum 10 slides per design.');
      return;
    }
    const newSlide: DesignSlide = {
      id: `slide_${Date.now()}`,
      backgroundColor: currentSlide.backgroundColor,
      backgroundGradient: currentSlide.backgroundGradient,
      layers: [
        {
          id: `txt_${Date.now()}`,
          type: 'text',
          name: 'Slide Headline',
          x: 80,
          y: 220,
          width: project.width - 160,
          height: 220,
          text: `Slide ${project.slides.length + 1} Key Message`,
          fontSize: 60,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '800',
          color: '#FFFFFF',
          textAlign: 'left',
        },
      ],
    };
    commitSlidesChange((slides) => [...slides, newSlide]);
    setActiveSlideIdx(project.slides.length);
  };

  const handleSaveToCloud = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    const designId = project.id || `dsn_${Date.now()}`;
    const designRef = doc(db, 'designs', designId);

    // Strip undefined values so Firestore validates maps cleanly
    const cleanSlides = project.slides.map((s) => ({
      id: s.id,
      backgroundColor: s.backgroundColor || '#0F172A',
      ...(s.backgroundGradient ? { backgroundGradient: s.backgroundGradient } : {}),
      ...(s.backgroundImage ? { backgroundImage: s.backgroundImage } : {}),
      ...(s.backgroundOpacity !== undefined ? { backgroundOpacity: s.backgroundOpacity } : {}),
      layers: s.layers.map((l) => {
        const clean: Record<string, unknown> = {
          id: l.id,
          type: l.type,
          name: l.name,
          x: Math.round(l.x),
          y: Math.round(l.y),
          width: Math.round(l.width),
          height: Math.round(l.height),
        };
        if (l.opacity !== undefined) clean.opacity = l.opacity;
        if (l.text !== undefined) clean.text = l.text;
        if (l.fontSize !== undefined) clean.fontSize = l.fontSize;
        if (l.fontFamily !== undefined) clean.fontFamily = l.fontFamily;
        if (l.fontWeight !== undefined) clean.fontWeight = l.fontWeight;
        if (l.color !== undefined) clean.color = l.color;
        if (l.textAlign !== undefined) clean.textAlign = l.textAlign;
        if (l.backgroundColor !== undefined) clean.backgroundColor = l.backgroundColor;
        if (l.borderRadius !== undefined) clean.borderRadius = l.borderRadius;
        if (l.borderColor !== undefined) clean.borderColor = l.borderColor;
        if (l.borderWidth !== undefined) clean.borderWidth = l.borderWidth;
        if (l.src !== undefined) clean.src = l.src;
        if (l.objectFit !== undefined) clean.objectFit = l.objectFit;
        return clean as unknown as CanvasLayer;
      }),
    }));

    const payloadSize = JSON.stringify(cleanSlides).length;
    if (payloadSize > 850000) {
      setSaving(false);
      onToast('error', 'Design images exceed 850 KB cloud limit. Remove or resize large uploaded photos.');
      return;
    }

    try {
      const existingSnap = await getDoc(designRef);
      const baseData = {
        title: (project.title || 'Untitled Creative').slice(0, 140),
        category: (project.category || 'Retail').slice(0, 60),
        studioType: project.studioType || 'editor',
        format: project.format,
        width: project.width,
        height: project.height,
        slidesCount: cleanSlides.length,
        slides: cleanSlides,
        thumbnailColor: currentSlide.backgroundColor || '#0F172A',
        updatedAt: serverTimestamp(),
      };

      if (existingSnap.exists()) {
        await updateDoc(designRef, baseData);
      } else {
        await setDoc(designRef, {
          id: designId,
          ownerId: firebaseUser.uid,
          ...baseData,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          designsCount: (userProfile?.designsCount ?? 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      const savedProj: DesignProject = { ...project, id: designId, ownerId: firebaseUser.uid, slides: cleanSlides };
      setProject(savedProj);
      onProjectSaved(savedProj);
      onToast('success', 'Design saved to your cloud workspace.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `designs/${designId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const slug = (project.title || 'vyaparpost-design').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await exportSlideToPng(
        currentSlide,
        project.width,
        project.height,
        `${slug}-slide-${activeSlideIdx + 1}.png`
      );
      onToast('success', `Exported Slide ${activeSlideIdx + 1} as PNG (${project.width}×${project.height}).`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Editor Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            aria-label="Design title"
            className="px-3 py-1.5 text-sm font-bold text-slate-950 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 w-44 sm:w-56"
          />
          <select
            value={project.format}
            onChange={(e) => handleChangeFormat(e.target.value as CanvasFormat)}
            aria-label="Canvas aspect ratio"
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
          >
            {Object.entries(FORMAT_DIMENSIONS).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo"
            className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
            className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleApplyBrand}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-violet-600" />
            Brand Kit
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>

          <button
            type="button"
            onClick={handleSaveToCloud}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-950 hover:bg-slate-800 text-white rounded-lg cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white rounded-lg cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Export PNG
          </button>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add Elements & Layer Stack */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-bold text-slate-900">Add Elements</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={addTextLayer}
                className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
              >
                <Type className="w-3.5 h-3.5 text-violet-600" />
                Text
              </button>
              <button
                type="button"
                onClick={addBadgeLayer}
                className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-violet-600" />
                CTA Badge
              </button>
              <button
                type="button"
                onClick={addShapeLayer}
                className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 text-violet-600" />
                Box Frame
              </button>
              <label className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5 text-violet-600" />
                Upload Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadImageLayer}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-900">Layers ({currentSlide.layers.length})</p>
              {selectedLayer && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveLayerOrder('up')}
                    title="Bring Forward"
                    className="p-1 text-slate-600 hover:text-slate-950 rounded cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayerOrder('down')}
                    title="Send Backward"
                    className="p-1 text-slate-600 hover:text-slate-950 rounded cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedLayer}
                    title="Delete Layer"
                    className="p-1 text-slate-500 hover:text-red-600 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1 max-h-60 overflow-y-auto">
              {[...currentSlide.layers].reverse().map((layer) => {
                const active = layer.id === selectedLayerId;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-violet-50 text-violet-900 border border-violet-300'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{layer.name || layer.type}</span>
                    <span className="text-[10px] text-slate-400 uppercase">{layer.type}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center: Interactive Canvas Viewport */}
        <div ref={stageWrapRef} className="lg:col-span-6 flex flex-col items-center space-y-4">
          <div className="w-full bg-slate-200/70 border border-slate-300 rounded-2xl p-3 flex flex-col items-center justify-center overflow-hidden">
            <div
              onClick={() => setSelectedLayerId(null)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                width: stageWidthPx,
                height: stageHeightPx,
                backgroundColor: currentSlide.backgroundColor,
                backgroundImage: currentSlide.backgroundGradient || undefined,
              }}
              className="relative overflow-hidden shadow-xl select-none touch-none"
            >
              {currentSlide.backgroundImage && (
                <img
                  src={currentSlide.backgroundImage}
                  alt="Canvas background"
                  referrerPolicy="no-referrer"
                  style={{ opacity: currentSlide.backgroundOpacity ?? 0.55 }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              )}

              {currentSlide.layers.map((layer) => {
                const isSelected = layer.id === selectedLayerId;
                return (
                  <div
                    key={layer.id}
                    onPointerDown={(e) => handleLayerPointerDown(e, layer, 'drag')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLayerId(layer.id);
                    }}
                    style={{
                      left: layer.x * scale,
                      top: layer.y * scale,
                      width: layer.width * scale,
                      height: layer.height * scale,
                      opacity: layer.opacity ?? 1,
                    }}
                    className={`absolute cursor-move ${
                      isSelected ? 'ring-2 ring-violet-500 ring-offset-1' : 'hover:ring-1 hover:ring-white/60'
                    }`}
                  >
                    {layer.type === 'shape' && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: layer.backgroundColor,
                          borderRadius: (layer.borderRadius ?? 0) * scale,
                          border:
                            layer.borderWidth && layer.borderColor
                              ? `${Math.max(1, layer.borderWidth * scale)}px solid ${layer.borderColor}`
                              : undefined,
                        }}
                      />
                    )}

                    {layer.type === 'badge' && (
                      <div
                        className="w-full h-full flex items-center justify-center px-2 overflow-hidden"
                        style={{
                          backgroundColor: layer.backgroundColor || '#7C3AED',
                          color: layer.color || '#FFFFFF',
                          borderRadius: (layer.borderRadius ?? 10) * scale,
                          fontFamily: layer.fontFamily || 'Plus Jakarta Sans',
                          fontWeight: layer.fontWeight || '700',
                          fontSize: Math.max(8, (layer.fontSize || 24) * scale),
                        }}
                      >
                        <span className="truncate">{layer.text}</span>
                      </div>
                    )}

                    {layer.type === 'text' && (
                      <div
                        className="w-full h-full whitespace-pre-wrap break-words leading-[1.24]"
                        style={{
                          color: layer.color || '#FFFFFF',
                          fontFamily: layer.fontFamily || 'Plus Jakarta Sans',
                          fontWeight: layer.fontWeight || '600',
                          fontSize: Math.max(9, (layer.fontSize || 36) * scale),
                          textAlign: layer.textAlign || 'left',
                        }}
                      >
                        {layer.text}
                      </div>
                    )}

                    {layer.type === 'image' && layer.src && (
                      <img
                        src={layer.src}
                        alt={layer.name}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-full h-full pointer-events-none"
                        style={{
                          objectFit: layer.objectFit || 'cover',
                          borderRadius: (layer.borderRadius ?? 0) * scale,
                        }}
                      />
                    )}

                    {isSelected && (
                      <div
                        onPointerDown={(e) => handleLayerPointerDown(e, layer, 'resize')}
                        title="Drag to resize"
                        className="absolute -bottom-2 -right-2 w-4 h-4 bg-white border-2 border-violet-600 rounded-sm cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Slide Navigation Strip */}
          <div className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                disabled={activeSlideIdx === 0}
                className="p-1.5 rounded border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {project.slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSlideIdx(idx);
                    setSelectedLayerId(s.layers[0]?.id ?? null);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                    idx === activeSlideIdx
                      ? 'bg-slate-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Slide {idx + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveSlideIdx((i) => Math.min(project.slides.length - 1, i + 1))}
                disabled={activeSlideIdx >= project.slides.length - 1}
                className="p-1.5 rounded border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddSlide}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Slide
            </button>
          </div>
        </div>

        {/* Right: Inspector Panel */}
        <div className="lg:col-span-3 space-y-4">
          {/* Background Inspector */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-bold text-slate-900">Canvas Background</p>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={currentSlide.backgroundColor}
                onChange={(e) =>
                  setProject((p) => ({
                    ...p,
                    slides: p.slides.map((s, i) =>
                      i === activeSlideIdx
                        ? { ...s, backgroundColor: e.target.value, backgroundGradient: undefined }
                        : s
                    ),
                  }))
                }
                className="w-9 h-9 rounded border border-slate-200 cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-600">{currentSlide.backgroundColor}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" />
                Set BG Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadBgImage}
                  className="hidden"
                />
              </label>
              {currentSlide.backgroundImage && (
                <button
                  type="button"
                  onClick={() =>
                    commitSlidesChange((slides) =>
                      slides.map((s, i) =>
                        i === activeSlideIdx ? { ...s, backgroundImage: undefined } : s
                      )
                    )
                  }
                  className="text-xs text-red-600 font-medium px-2 py-1.5 cursor-pointer"
                >
                  Clear Image
                </button>
              )}
            </div>
          </div>

          {/* Layer Properties Inspector */}
          {selectedLayer ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
              <p className="text-xs font-bold text-slate-900">Selected: {selectedLayer.name}</p>

              {(selectedLayer.type === 'text' || selectedLayer.type === 'badge') && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text Content</label>
                    <textarea
                      rows={3}
                      value={selectedLayer.text || ''}
                      onChange={(e) => updateCurrentLayer({ text: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Font</label>
                      <select
                        value={selectedLayer.fontFamily || 'Plus Jakarta Sans'}
                        onChange={(e) => updateCurrentLayer({ fontFamily: e.target.value }, true)}
                        className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Size (px)</label>
                      <input
                        type="number"
                        min={12}
                        max={160}
                        value={selectedLayer.fontSize || 36}
                        onChange={(e) =>
                          updateCurrentLayer({ fontSize: Math.max(12, Number(e.target.value) || 24) })
                        }
                        className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text Color</label>
                      <input
                        type="color"
                        value={selectedLayer.color || '#FFFFFF'}
                        onChange={(e) => updateCurrentLayer({ color: e.target.value })}
                        className="w-full h-8 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Align</label>
                      <select
                        value={selectedLayer.textAlign || 'left'}
                        onChange={(e) =>
                          updateCurrentLayer({
                            textAlign: e.target.value as 'left' | 'center' | 'right',
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {(selectedLayer.type === 'badge' || selectedLayer.type === 'shape') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Fill Color</label>
                  <input
                    type="color"
                    value={selectedLayer.backgroundColor || '#7C3AED'}
                    onChange={(e) => updateCurrentLayer({ backgroundColor: e.target.value })}
                    className="w-full h-8 rounded border border-slate-200 cursor-pointer"
                  />
                </div>
              )}

              {selectedLayer.type === 'image' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Image Fit</label>
                  <select
                    value={selectedLayer.objectFit || 'cover'}
                    onChange={(e) =>
                      updateCurrentLayer({ objectFit: e.target.value as 'cover' | 'contain' })
                    }
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="contain">Contain (Full Product)</option>
                    <option value="cover">Cover (Fill Frame)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Opacity ({Math.round((selectedLayer.opacity ?? 1) * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedLayer.opacity ?? 1}
                  onChange={(e) => updateCurrentLayer({ opacity: Number(e.target.value) })}
                  className="w-full accent-violet-600"
                />
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-500">
              Tap or click any element on the canvas to edit its typography, color, opacity, or position.
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-xl w-full space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">
                {project.title} — Slide {activeSlideIdx + 1}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div
              className="mx-auto rounded-xl overflow-hidden shadow-lg relative"
              style={{
                width: 340,
                height: Math.round(340 * (project.height / project.width)),
                backgroundColor: currentSlide.backgroundColor,
                backgroundImage: currentSlide.backgroundGradient || undefined,
              }}
            >
              {currentSlide.backgroundImage && (
                <img
                  src={currentSlide.backgroundImage}
                  alt="Preview background"
                  style={{ opacity: currentSlide.backgroundOpacity ?? 0.55 }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              {currentSlide.layers.map((layer) => {
                const s = 340 / project.width;
                return (
                  <div
                    key={layer.id}
                    style={{
                      position: 'absolute',
                      left: layer.x * s,
                      top: layer.y * s,
                      width: layer.width * s,
                      height: layer.height * s,
                      opacity: layer.opacity ?? 1,
                    }}
                  >
                    {layer.type === 'badge' && (
                      <div
                        className="w-full h-full flex items-center justify-center px-2"
                        style={{
                          backgroundColor: layer.backgroundColor,
                          color: layer.color,
                          borderRadius: (layer.borderRadius ?? 10) * s,
                          fontSize: Math.max(7, (layer.fontSize || 24) * s),
                          fontWeight: layer.fontWeight || '700',
                        }}
                      >
                        <span className="truncate">{layer.text}</span>
                      </div>
                    )}
                    {layer.type === 'text' && (
                      <div
                        className="w-full h-full whitespace-pre-wrap leading-[1.24]"
                        style={{
                          color: layer.color,
                          fontSize: Math.max(8, (layer.fontSize || 36) * s),
                          fontWeight: layer.fontWeight || '600',
                          textAlign: layer.textAlign || 'left',
                        }}
                      >
                        {layer.text}
                      </div>
                    )}
                    {layer.type === 'image' && layer.src && (
                      <img
                        src={layer.src}
                        alt={layer.name}
                        className="w-full h-full"
                        style={{ objectFit: layer.objectFit || 'cover' }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleExportPng}
                className="px-4 py-2 bg-violet-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
