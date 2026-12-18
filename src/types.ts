export type SupportedLanguage = 'English' | 'Hindi' | 'Gujarati';

export type StudioType =
  | 'editor'
  | 'post-maker'
  | 'instagram'
  | 'carousel'
  | 'product'
  | 'festival';

export type CanvasFormat = '1:1' | '4:5' | '9:16' | '16:9';

export type PlanTier = 'free' | 'pro' | 'agency';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  businessName?: string;
  plan: PlanTier;
  credits: number;
  designsCount: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface BrandKit {
  id: string;
  ownerId: string;
  businessName: string;
  category: string;
  tagline?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  logoDataUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CanvasLayerType = 'text' | 'image' | 'shape' | 'badge';

export interface CanvasLayer {
  id: string;
  type: CanvasLayerType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  // Text & Badge properties
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: '400' | '600' | '700' | '800';
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  borderRadius?: number;
  borderColor?: string;
  borderWidth?: number;
  // Image properties
  src?: string;
  objectFit?: 'cover' | 'contain';
}

export interface DesignSlide {
  id: string;
  backgroundColor: string;
  backgroundGradient?: string;
  backgroundImage?: string;
  backgroundOpacity?: number;
  layers: CanvasLayer[];
}

export interface DesignProject {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  studioType: StudioType;
  format: CanvasFormat;
  width: number;
  height: number;
  slidesCount: number;
  slides: DesignSlide[];
  thumbnailColor?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TemplateItem {
  id: string;
  title: string;
  category: string;
  tier: 'free' | 'premium';
  format: CanvasFormat;
  studioType: StudioType;
  description: string;
  previewGradient: string;
  previewImage?: string;
  accentColor: string;
  slide: DesignSlide;
}

export interface GenerationRecord {
  id: string;
  ownerId: string;
  studioType: 'post-maker' | 'caption-studio' | 'product-studio' | 'carousel';
  language: SupportedLanguage;
  promptSummary: string;
  creditsUsed: number;
  outputPreview?: string;
  createdAt?: unknown;
}

export interface CreditTransaction {
  id: string;
  ownerId: string;
  type: 'signup_bonus' | 'ai_post' | 'ai_caption' | 'ai_carousel' | 'ai_image' | 'product_studio';
  delta: number;
  balanceAfter: number;
  description: string;
  createdAt?: unknown;
}

export interface GeneratedPostResult {
  headline: string;
  subheadline: string;
  bodyCopy: string;
  ctaText: string;
  badgeText: string;
  caption: string;
  hashtags: string[];
  palette: {
    background: string;
    surface: string;
    accent: string;
    text: string;
  };
  remainingCredits?: number;
}

export interface GeneratedCaptionResult {
  instagramCaption: string;
  facebookPost: string;
  adCopy: string;
  productDescription: string;
  headlines: string[];
  hashtags: string[];
  remainingCredits?: number;
}

export interface GeneratedCarouselSlide {
  headline: string;
  body: string;
  badge: string;
  cta?: string;
}

export interface GeneratedCarouselResult {
  title: string;
  caption: string;
  hashtags: string[];
  slides: GeneratedCarouselSlide[];
  remainingCredits?: number;
}
