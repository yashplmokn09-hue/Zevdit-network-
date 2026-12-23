import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { checkTextSafetyLocal } from './src/utils/safety.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODERATION_SCHEMA = {
  type: 'object',
  properties: {
    safe: { type: 'boolean', description: 'True only if the post and all media contain no sexual, nude, or pornographic content.' },
    flagged: { type: 'boolean', description: 'True if any sexual, nude, pornographic, or sexually explicit element is detected.' },
    category: {
      type: 'string',
      enum: ['safe', 'sexual_content', 'explicit_media', 'nsfw_video', 'harassment'],
    },
    reason: { type: 'string', description: 'Short plain-language reason explaining the moderation decision.' },
    confidence: { type: 'number', description: 'Confidence score between 0 and 1.' },
  },
  required: ['safe', 'flagged', 'category', 'reason', 'confidence'],
};

interface MediaFramePayload {
  mimeType: string;
  data: string; // base64 without data: prefix
  kind?: 'image' | 'video_frame';
}

function isValidBase64Media(item: unknown): item is MediaFramePayload {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  if (typeof candidate.mimeType !== 'string' || !ALLOWED_IMAGE_MIME.has(candidate.mimeType)) {
    return false;
  }
  if (typeof candidate.data !== 'string' || candidate.data.length === 0 || candidate.data.length > 6_000_000) {
    return false;
  }
  return /^[A-Za-z0-9+/=]+$/.test(candidate.data.replace(/\s+/g, ''));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zevdit-network' });
  });

  app.post('/api/moderate', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const text = typeof body?.text === 'string' ? body.text.slice(0, 4000) : '';
      const rawFrames = Array.isArray(body?.mediaFrames) ? body.mediaFrames.slice(0, 4) : [];
      const validFrames = rawFrames.filter(isValidBase64Media);
      const hasVideo = validFrames.some((f) => f.kind === 'video_frame');

      // 1. Instant deterministic explicit-text guard
      const localCheck = checkTextSafetyLocal(text);
      if (!localCheck.safe) {
        res.json(localCheck);
        return;
      }

      // 2. Empty safe payload check
      if (!text.trim() && validFrames.length === 0) {
        res.json({
          safe: true,
          flagged: false,
          category: 'safe',
          reason: 'No content to flag.',
          confidence: 1,
          engine: 'policy-guard',
        });
        return;
      }

      // 3. Server-side Gemini moderation for nuanced text, images, and extracted video frames
      if (!process.env.GEMINI_API_KEY) {
        res.json({
          safe: true,
          flagged: false,
          category: 'safe',
          reason: 'Passed automatic text policy screening.',
          confidence: 0.85,
          engine: 'policy-guard',
        });
        return;
      }

      const contentBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      for (const frame of validFrames) {
        contentBlocks.push({
          type: 'image',
          mime_type: frame.mimeType,
          data: frame.data.replace(/\s+/g, ''),
        });
      }

      contentBlocks.push({
        type: 'text',
        text: `Evaluate the following social media submission for Zevdit Network.
Strict rule: Flag and remove ANY sexually explicit content, pornography, nudity, sexual solicitation, suggestive erotic imagery, or NSFW video frames.
Normal everyday discussion, photography, landscapes, architecture, tech, sports, art, education, polls, and quizzes are SAFE.
${hasVideo ? 'Note: One or more attached images are sampled keyframes from an uploaded video. If ANY frame is sexual or explicit, classify as nsfw_video and safe=false.' : ''}

Submission text:
"""
${text || '(media only)'}
"""`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: contentBlocks,
        system_instruction:
          'You are the automated safety moderator for Zevdit Network. Respond strictly in JSON matching the schema. Be strict against sexual/nude/pornographic posts, images, and videos, and fair to safe everyday content.',
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MODERATION_SCHEMA,
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({
          error: 'Safety moderation service returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawOutput) as {
        safe?: boolean;
        flagged?: boolean;
        category?: string;
        reason?: string;
        confidence?: number;
      };

      const safe = parsed.safe !== false && parsed.flagged !== true;
      res.json({
        safe,
        flagged: !safe,
        category: typeof parsed.category === 'string' ? parsed.category : safe ? 'safe' : 'sexual_content',
        reason:
          typeof parsed.reason === 'string' && parsed.reason.trim().length > 0
            ? parsed.reason.trim()
            : safe
              ? 'Approved by Zevdit safety screening.'
              : 'Automatically removed for violating Zevdit Network sexual content policy.',
        confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.9,
        engine: 'gemini',
      });
    } catch (error) {
      console.error('Moderation endpoint error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to complete content safety screening.';
      res.status(502).json({
        error: `Safety screening unavailable: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zevdit Network server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
