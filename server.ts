import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  throw new Error('Missing firebase-applet-config.json in project root.');
}
const firebaseConfig: FirebaseAppletConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const firestoreBaseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firestoreDatabaseId}/documents`;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface AuthenticatedRequest extends Request {
  userAuth?: {
    uid: string;
    email: string;
    token: string;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length > 8192) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Please verify your email address before running AI generations.',
      });
      return;
    }

    req.userAuth = {
      uid: decoded.uid,
      email: decoded.email || '',
      token,
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

interface UserCreditsState {
  credits: number;
  plan: string;
  updateTime: string;
}

async function fetchUserCredits(uid: string, token: string): Promise<UserCreditsState> {
  const url = `${firestoreBaseUrl}/users/${encodeURIComponent(uid)}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resp.status === 404) {
    throw new Error('USER_PROFILE_NOT_FOUND');
  }
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`FIRESTORE_READ_FAILED: ${resp.status} ${text}`);
  }

  const docData = (await resp.json()) as {
    updateTime?: string;
    fields?: {
      credits?: { integerValue?: string; doubleValue?: number };
      plan?: { stringValue?: string };
    };
  };

  const creditsRaw =
    docData.fields?.credits?.integerValue !== undefined
      ? Number(docData.fields.credits.integerValue)
      : Number(docData.fields?.credits?.doubleValue ?? 0);

  return {
    credits: Number.isFinite(creditsRaw) ? Math.max(0, Math.floor(creditsRaw)) : 0,
    plan: docData.fields?.plan?.stringValue || 'free',
    updateTime: docData.updateTime || '',
  };
}

async function commitCreditDeduction(params: {
  uid: string;
  token: string;
  previousCredits: number;
  cost: number;
  updateTime: string;
  txType: 'ai_post' | 'ai_caption' | 'ai_carousel' | 'ai_image' | 'product_studio';
  description: string;
  studioType: 'post-maker' | 'caption-studio' | 'product-studio' | 'carousel';
  language: 'English' | 'Hindi' | 'Gujarati';
  promptSummary: string;
  outputPreview: string;
}): Promise<number> {
  const newBalance = Math.max(0, params.previousCredits - params.cost);
  const txId = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const genId = `gen_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const docRoot = `projects/${firebaseConfig.projectId}/databases/${firestoreDatabaseId}/documents`;

  const commitUrl = `${firestoreBaseUrl}:commit`;
  const commitBody = {
    writes: [
      {
        update: {
          name: `${docRoot}/users/${params.uid}`,
          fields: {
            credits: { integerValue: String(newBalance) },
          },
        },
        updateMask: { fieldPaths: ['credits', 'updatedAt'] },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: params.updateTime ? { updateTime: params.updateTime } : { exists: true },
      },
      {
        update: {
          name: `${docRoot}/creditTransactions/${txId}`,
          fields: {
            id: { stringValue: txId },
            ownerId: { stringValue: params.uid },
            type: { stringValue: params.txType },
            delta: { integerValue: String(-params.cost) },
            balanceAfter: { integerValue: String(newBalance) },
            description: { stringValue: params.description.slice(0, 200) },
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      },
      {
        update: {
          name: `${docRoot}/generations/${genId}`,
          fields: {
            id: { stringValue: genId },
            ownerId: { stringValue: params.uid },
            studioType: { stringValue: params.studioType },
            language: { stringValue: params.language },
            promptSummary: { stringValue: params.promptSummary.slice(0, 300) },
            creditsUsed: { integerValue: String(params.cost) },
            outputPreview: { stringValue: params.outputPreview.slice(0, 2000) },
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      },
    ],
  };

  const resp = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commitBody),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`CREDIT_COMMIT_FAILED: ${resp.status} ${errText}`);
  }

  return newBalance;
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeLanguage(lang: unknown): 'English' | 'Hindi' | 'Gujarati' {
  if (lang === 'Hindi' || lang === 'Gujarati') return lang;
  return 'English';
}

function handleGeminiRouteError(err: unknown, res: Response): void {
  const message = err instanceof Error ? err.message : String(err);
  if (message === 'GEMINI_API_KEY_MISSING') {
    res.status(503).json({
      error: 'Gemini API key is not configured yet. Please configure GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (message === 'USER_PROFILE_NOT_FOUND') {
    res.status(400).json({
      error: 'Your workspace profile is still initializing. Please refresh and try again.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI generation quota limit reached. Please retry shortly or check your Gemini API plan in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'Your Gemini API key could not access this model. Please verify your key in Settings > Secrets.',
    });
    return;
  }
  console.error('Server API error:', err);
  res.status(500).json({
    error: 'Unable to complete the AI request right now. Please try again.',
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'VYAPARPOST AI' });
  });

  // 1. AI Post Maker (2 credits)
  app.post('/api/ai/generate-post', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const authUser = req.userAuth!;
      const cost = 2;
      const creditState = await fetchUserCredits(authUser.uid, authUser.token);
      if (creditState.credits < cost) {
        res.status(402).json({
          error: `Insufficient credits (${creditState.credits} remaining, ${cost} required).`,
          credits: creditState.credits,
        });
        return;
      }

      const businessCategory = sanitizeString(req.body?.businessCategory, 80) || 'Retail Business';
      const purpose = sanitizeString(req.body?.purpose, 100) || 'Promotional Offer';
      const language = normalizeLanguage(req.body?.language);
      const brandName = sanitizeString(req.body?.brandName, 100) || 'Our Brand';
      const headlineHint = sanitizeString(req.body?.headline, 140);
      const description = sanitizeString(req.body?.description, 500);
      const targetAudience = sanitizeString(req.body?.targetAudience, 120) || 'Local customers';
      const designStyle = sanitizeString(req.body?.designStyle, 60) || 'Modern Editorial';
      const dimensions = sanitizeString(req.body?.dimensions, 20) || '1:1';

      const ai = getGeminiClient();
      const languageRule =
        language === 'Gujarati'
          ? 'Write headline, subheadline, bodyCopy, ctaText, badgeText, and caption in natural, idiomatic Gujarati script (ગુજરાતી). Hashtags may mix English and Gujarati.'
          : language === 'Hindi'
          ? 'Write headline, subheadline, bodyCopy, ctaText, badgeText, and caption in natural, idiomatic Hindi Devanagari script (हिन्दी). Hashtags may mix English and Hindi.'
          : 'Write all copy in crisp, persuasive Indian commercial English.';

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `You are a senior creative director for Indian SMB marketing agencies. Create high-converting social media creative copy and cohesive color palettes. ${languageRule} Never invent fake discounts if none were provided; keep claims authentic to the brief.`,
        input: JSON.stringify({
          brandName,
          businessCategory,
          purpose,
          language,
          headlineHint,
          description,
          targetAudience,
          designStyle,
          dimensions,
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              subheadline: { type: 'string' },
              bodyCopy: { type: 'string' },
              ctaText: { type: 'string' },
              badgeText: { type: 'string' },
              caption: { type: 'string' },
              hashtags: { type: 'array', items: { type: 'string' } },
              palette: {
                type: 'object',
                properties: {
                  background: { type: 'string' },
                  surface: { type: 'string' },
                  accent: { type: 'string' },
                  text: { type: 'string' },
                },
                required: ['background', 'surface', 'accent', 'text'],
              },
            },
            required: [
              'headline',
              'subheadline',
              'bodyCopy',
              'ctaText',
              'badgeText',
              'caption',
              'hashtags',
              'palette',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}');
      const remainingCredits = await commitCreditDeduction({
        uid: authUser.uid,
        token: authUser.token,
        previousCredits: creditState.credits,
        cost,
        updateTime: creditState.updateTime,
        txType: 'ai_post',
        description: `AI Post Maker (${language}) — ${brandName}`,
        studioType: 'post-maker',
        language,
        promptSummary: `${businessCategory}: ${purpose} for ${brandName}`,
        outputPreview: String(parsed.headline || '').slice(0, 400),
      });

      res.json({ ...parsed, remainingCredits });
    } catch (err) {
      handleGeminiRouteError(err, res);
    }
  });

  // 2. AI Caption Studio (1 credit)
  app.post('/api/ai/generate-caption', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const authUser = req.userAuth!;
      const cost = 1;
      const creditState = await fetchUserCredits(authUser.uid, authUser.token);
      if (creditState.credits < cost) {
        res.status(402).json({
          error: `Insufficient credits (${creditState.credits} remaining, ${cost} required).`,
          credits: creditState.credits,
        });
        return;
      }

      const businessName = sanitizeString(req.body?.businessName, 100) || 'My Business';
      const category = sanitizeString(req.body?.category, 80) || 'Retail';
      const topic = sanitizeString(req.body?.topic, 400);
      const tone = sanitizeString(req.body?.tone, 60) || 'Warm & Professional';
      const language = normalizeLanguage(req.body?.language);
      const offerDetails = sanitizeString(req.body?.offerDetails, 240);

      if (!topic) {
        res.status(400).json({ error: 'Please describe your post topic or product.' });
        return;
      }

      const ai = getGeminiClient();
      const languageInstruction =
        language === 'Gujarati'
          ? 'Write all captions, adCopy, productDescription, and headlines in authentic Gujarati (ગુજરાતી).'
          : language === 'Hindi'
          ? 'Write all captions, adCopy, productDescription, and headlines in natural Hindi (हिन्दी).'
          : 'Write all copy in crisp, engaging English suited for Indian social media audiences.';

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `You are an expert Indian digital marketing copywriter. ${languageInstruction}`,
        input: JSON.stringify({ businessName, category, topic, tone, language, offerDetails }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              instagramCaption: { type: 'string' },
              facebookPost: { type: 'string' },
              adCopy: { type: 'string' },
              productDescription: { type: 'string' },
              headlines: { type: 'array', items: { type: 'string' } },
              hashtags: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'instagramCaption',
              'facebookPost',
              'adCopy',
              'productDescription',
              'headlines',
              'hashtags',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}');
      const remainingCredits = await commitCreditDeduction({
        uid: authUser.uid,
        token: authUser.token,
        previousCredits: creditState.credits,
        cost,
        updateTime: creditState.updateTime,
        txType: 'ai_caption',
        description: `AI Caption Studio (${language}) — ${businessName}`,
        studioType: 'caption-studio',
        language,
        promptSummary: `${category}: ${topic.slice(0, 180)}`,
        outputPreview: String(parsed.instagramCaption || '').slice(0, 400),
      });

      res.json({ ...parsed, remainingCredits });
    } catch (err) {
      handleGeminiRouteError(err, res);
    }
  });

  // 3. AI Carousel Maker (3 credits)
  app.post('/api/ai/generate-carousel', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const authUser = req.userAuth!;
      const cost = 3;
      const creditState = await fetchUserCredits(authUser.uid, authUser.token);
      if (creditState.credits < cost) {
        res.status(402).json({
          error: `Insufficient credits (${creditState.credits} remaining, ${cost} required).`,
          credits: creditState.credits,
        });
        return;
      }

      const brandName = sanitizeString(req.body?.brandName, 100) || 'Brand';
      const topic = sanitizeString(req.body?.topic, 320);
      const slideCountRaw = Number(req.body?.slideCount ?? 4);
      const slideCount = Math.min(6, Math.max(3, Number.isFinite(slideCountRaw) ? slideCountRaw : 4));
      const language = normalizeLanguage(req.body?.language);
      const audience = sanitizeString(req.body?.audience, 120) || 'Customers';

      if (!topic) {
        res.status(400).json({ error: 'Please enter a carousel topic.' });
        return;
      }

      const ai = getGeminiClient();
      const langNote =
        language === 'Gujarati'
          ? 'Write all slide headlines, body text, badges, CTA, and caption in Gujarati (ગુજરાતી).'
          : language === 'Hindi'
          ? 'Write all slide headlines, body text, badges, CTA, and caption in Hindi (हिन्दी).'
          : 'Write all slide text in clear, punchy English.';

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `Create a high-retention ${slideCount}-slide Instagram carousel deck for an Indian business. Slide 1 is the hook, middle slides deliver structured value/tips/offers, and the final slide is a clear CTA. ${langNote}`,
        input: JSON.stringify({ brandName, topic, slideCount, language, audience }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              caption: { type: 'string' },
              hashtags: { type: 'array', items: { type: 'string' } },
              slides: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    headline: { type: 'string' },
                    body: { type: 'string' },
                    badge: { type: 'string' },
                    cta: { type: 'string' },
                  },
                  required: ['headline', 'body', 'badge'],
                },
              },
            },
            required: ['title', 'caption', 'hashtags', 'slides'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}');
      const remainingCredits = await commitCreditDeduction({
        uid: authUser.uid,
        token: authUser.token,
        previousCredits: creditState.credits,
        cost,
        updateTime: creditState.updateTime,
        txType: 'ai_carousel',
        description: `AI Carousel (${slideCount} slides, ${language}) — ${brandName}`,
        studioType: 'carousel',
        language,
        promptSummary: `${brandName}: ${topic.slice(0, 180)}`,
        outputPreview: String(parsed.title || '').slice(0, 400),
      });

      res.json({ ...parsed, remainingCredits });
    } catch (err) {
      handleGeminiRouteError(err, res);
    }
  });

  // 4. Product Poster AI Copy (1 credit)
  app.post('/api/ai/product-poster-copy', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const authUser = req.userAuth!;
      const cost = 1;
      const creditState = await fetchUserCredits(authUser.uid, authUser.token);
      if (creditState.credits < cost) {
        res.status(402).json({
          error: `Insufficient credits (${creditState.credits} remaining, ${cost} required).`,
          credits: creditState.credits,
        });
        return;
      }

      const productName = sanitizeString(req.body?.productName, 120);
      const price = sanitizeString(req.body?.price, 40);
      const category = sanitizeString(req.body?.category, 80) || 'E-Commerce';
      const language = normalizeLanguage(req.body?.language);

      if (!productName) {
        res.status(400).json({ error: 'Product name is required.' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `Create crisp e-commerce poster copy in ${language} for an Indian retail product advertisement.`,
        input: JSON.stringify({ productName, price, category, language }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              tagline: { type: 'string' },
              offerBadge: { type: 'string' },
              ctaText: { type: 'string' },
            },
            required: ['headline', 'tagline', 'offerBadge', 'ctaText'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}');
      const remainingCredits = await commitCreditDeduction({
        uid: authUser.uid,
        token: authUser.token,
        previousCredits: creditState.credits,
        cost,
        updateTime: creditState.updateTime,
        txType: 'product_studio',
        description: `Product Studio Copy (${language}) — ${productName}`,
        studioType: 'product-studio',
        language,
        promptSummary: `${productName} (${price || 'No price'})`,
        outputPreview: String(parsed.headline || '').slice(0, 400),
      });

      res.json({ ...parsed, remainingCredits });
    } catch (err) {
      handleGeminiRouteError(err, res);
    }
  });

  // 5. AI Image Artwork Generation (4 credits — requires paid key; returns honest error if unavailable)
  app.post('/api/ai/generate-image', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const authUser = req.userAuth!;
      const cost = 4;
      const creditState = await fetchUserCredits(authUser.uid, authUser.token);
      if (creditState.credits < cost) {
        res.status(402).json({
          error: `Insufficient credits (${creditState.credits} remaining, ${cost} required).`,
          credits: creditState.credits,
        });
        return;
      }

      const prompt = sanitizeString(req.body?.prompt, 500);
      const aspectRatio = sanitizeString(req.body?.aspectRatio, 10) || '1:1';
      if (!prompt) {
        res.status(400).json({ error: 'Please provide an artwork prompt.' });
        return;
      }

      const allowedRatios = new Set(['1:1', '3:4', '4:5', '9:16', '16:9']);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '1:1';

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: `Commercial studio marketing visual without distorted text: ${prompt}`,
        response_format: {
          type: 'image',
          aspect_ratio: safeRatio,
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error: 'Image generation did not return an image asset. No credits were deducted.',
        });
        return;
      }

      const remainingCredits = await commitCreditDeduction({
        uid: authUser.uid,
        token: authUser.token,
        previousCredits: creditState.credits,
        cost,
        updateTime: creditState.updateTime,
        txType: 'ai_image',
        description: `AI Artwork Generation (${safeRatio})`,
        studioType: 'post-maker',
        language: 'English',
        promptSummary: prompt.slice(0, 200),
        outputPreview: 'Generated image artwork',
      });

      res.json({
        imageDataUrl: `data:${img.mime_type || 'image/png'};base64,${img.data}`,
        remainingCredits,
      });
    } catch (err) {
      handleGeminiRouteError(err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`VYAPARPOST AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
