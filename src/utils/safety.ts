import type { ModerationResult, PollData, QuizData } from '../types';

const EXPLICIT_TERM_PATTERNS: RegExp[] = [
  /\b(porn|pornography|pornhub|xvideos|xnxx|hentai|nsfw|xxx|onlyfans|camgirl|sex\s*tape)\b/i,
  /\b(explicit\s+sex|hardcore\s+sex|nude\s+pics|nude\s+video|send\s+nudes|naked\s+photo|naked\s+video)\b/i,
  /\b(erotic\s+video|erotica|strip\s*club|sexual\s+content|explicit\s+nudity|escort\s+service)\b/i,
  /\b(blowjob|handjob|intercourse|masturbat\w*|orgasm|fetish\s+video|bdsm\s+porn)\b/i,
];

export function checkTextSafetyLocal(text: string): ModerationResult {
  const normalized = text.trim();
  for (const pattern of EXPLICIT_TERM_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safe: false,
        flagged: true,
        category: 'sexual_content',
        reason:
          'Automatically removed: sexually explicit text violates Zevdit Network safety guidelines.',
        confidence: 0.96,
        engine: 'policy-guard',
      };
    }
  }
  return {
    safe: true,
    flagged: false,
    category: 'safe',
    reason: 'Content meets community safety guidelines.',
    confidence: 0.92,
    engine: 'policy-guard',
  };
}

export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:video/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeExternalLink(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export interface ComposeValidationInput {
  content: string;
  hasMedia: boolean;
  poll: PollData | null;
  quiz: QuizData | null;
}

export function validatePostComposition(input: ComposeValidationInput): string | null {
  const hasText = input.content.trim().length > 0;
  if (!hasText && !input.hasMedia && !input.poll && !input.quiz) {
    return 'Add text, media, a poll, or a quiz before posting.';
  }
  if (input.content.length > 1500) {
    return 'Post text must be 1,500 characters or fewer.';
  }
  if (input.poll) {
    if (input.poll.question.trim().length < 3) {
      return 'Poll question must be at least 3 characters.';
    }
    const validOptions = input.poll.options.filter((o) => o.label.trim().length > 0);
    if (validOptions.length < 2) {
      return 'Polls require at least 2 options.';
    }
  }
  if (input.quiz) {
    if (input.quiz.question.trim().length < 3) {
      return 'Quiz question must be at least 3 characters.';
    }
    const validOptions = input.quiz.options.filter((o) => o.label.trim().length > 0);
    if (validOptions.length < 2) {
      return 'Quizzes require at least 2 answer choices.';
    }
    if (!validOptions.some((o) => o.id === input.quiz?.correctOptionId)) {
      return 'Select one correct answer for your quiz.';
    }
  }
  return null;
}
