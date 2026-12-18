import { useState, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { WorkspaceLayout, type WorkspaceTab } from './components/WorkspaceLayout';
import { DashboardView } from './components/DashboardView';
import { PostMakerView } from './components/PostMakerView';
import { InstagramStudioView } from './components/InstagramStudioView';
import { CarouselMakerView } from './components/CarouselMakerView';
import { ProductStudioView } from './components/ProductStudioView';
import { FestivalStudioView } from './components/FestivalStudioView';
import { CaptionStudioView } from './components/CaptionStudioView';
import { DesignEditor } from './components/DesignEditor';
import { TemplatesView } from './components/TemplatesView';
import { BrandKitView } from './components/BrandKitView';
import { PricingView } from './components/PricingView';
import { ToastBanner, type ToastMessage } from './components/Toast';
import { applyBrandKitToSlide, FORMAT_DIMENSIONS } from './data/templates';
import type { DesignProject, TemplateItem } from './types';

function MainAppContent() {
  const { firebaseUser, userProfile, authReady, activeBrand } = useAuth();
  const [viewMode, setViewMode] = useState<'landing' | 'workspace'>('landing');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [editorProject, setEditorProject] = useState<DesignProject | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: String(Date.now()), type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const isAuthenticated = Boolean(firebaseUser && firebaseUser.emailVerified && userProfile);

  const handleOpenInEditor = useCallback((project: DesignProject) => {
    setEditorProject(project);
    setViewMode('workspace');
    setActiveTab('editor');
  }, []);

  const handleUseTemplate = useCallback(
    (tpl: TemplateItem) => {
      if (!firebaseUser) return;
      const dims = FORMAT_DIMENSIONS[tpl.format];
      const brandedSlide = applyBrandKitToSlide(
        structuredClone(tpl.slide),
        activeBrand,
        dims.width,
        dims.height
      );
      handleOpenInEditor({
        id: `dsn_${Date.now()}`,
        ownerId: firebaseUser.uid,
        title: tpl.title,
        category: tpl.category,
        studioType: tpl.studioType,
        format: tpl.format,
        width: dims.width,
        height: dims.height,
        slidesCount: 1,
        slides: [brandedSlide],
        thumbnailColor: brandedSlide.backgroundColor,
      });
    },
    [firebaseUser, activeBrand, handleOpenInEditor]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-400">Loading VYAPARPOST AI</p>
        </div>
      </div>
    );
  }

  // Protected Workspace Guard
  if (viewMode === 'workspace' && isAuthenticated) {
    return (
      <>
        <WorkspaceLayout
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onGoHome={() => setViewMode('landing')}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              onNavigate={setActiveTab}
              onOpenDesign={handleOpenInEditor}
              onUseTemplate={handleUseTemplate}
              onToast={showToast}
            />
          )}
          {activeTab === 'post-maker' && (
            <PostMakerView onOpenInEditor={handleOpenInEditor} onToast={showToast} />
          )}
          {activeTab === 'instagram' && (
            <InstagramStudioView onOpenInEditor={handleOpenInEditor} onToast={showToast} />
          )}
          {activeTab === 'carousel' && (
            <CarouselMakerView onOpenInEditor={handleOpenInEditor} onToast={showToast} />
          )}
          {activeTab === 'product' && (
            <ProductStudioView onOpenInEditor={handleOpenInEditor} onToast={showToast} />
          )}
          {activeTab === 'festival' && (
            <FestivalStudioView onOpenInEditor={handleOpenInEditor} onToast={showToast} />
          )}
          {activeTab === 'caption' && <CaptionStudioView onToast={showToast} />}
          {activeTab === 'editor' && (
            <DesignEditor
              initialProject={editorProject}
              onProjectSaved={setEditorProject}
              onToast={showToast}
            />
          )}
          {activeTab === 'templates' && (
            <TemplatesView
              onUseTemplate={handleUseTemplate}
              onNavigatePricing={() => setActiveTab('pricing')}
            />
          )}
          {activeTab === 'brand-kit' && <BrandKitView onToast={showToast} />}
          {activeTab === 'pricing' && <PricingView />}
        </WorkspaceLayout>
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <>
      <LandingPage
        onStartCreating={() => {
          if (isAuthenticated) {
            setViewMode('workspace');
          } else {
            setAuthModalOpen(true);
          }
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
      />
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setViewMode('workspace');
          setActiveTab('dashboard');
        }}
      />
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainAppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
