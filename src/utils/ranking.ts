import type { CommentItem, CommentNode, CommentSort, FeedSort, Post, TopTimeRange } from '../types';

/**
 * Reddit Hot ranking score.
 * Combines logarithmic vote score with a time boost so fresh, well-received posts rise.
 */
export function computeHotScore(upvotes: number, downvotes: number, createdAtMs: number): number {
  const score = upvotes - downvotes;
  const order = Math.log10(Math.max(Math.abs(score), 1));
  const sign = score > 0 ? 1 : score < 0 ? -1 : 0;
  // Epoch offset aligned so modern timestamps stay well-conditioned
  const epochSeconds = createdAtMs / 1000 - 1_700_000_000;
  return Number((sign * order + epochSeconds / 45_000).toFixed(7));
}

/**
 * Reddit Rising velocity score based on net votes per decaying hour window.
 */
export function computeRisingScore(
  upvotes: number,
  downvotes: number,
  createdAtMs: number,
  nowMs: number = Date.now(),
): number {
  const net = upvotes - downvotes;
  const hoursOld = Math.max((nowMs - createdAtMs) / 3_600_000, 0.25);
  return Number((net / Math.pow(hoursOld + 0.5, 1.35)).toFixed(6));
}

/**
 * Wilson score lower bound (z = 1.96, 95% confidence) used for Reddit "Best" comment sorting.
 */
export function computeWilsonScore(upvotes: number, downvotes: number): number {
  const n = upvotes + downvotes;
  if (n === 0) return 0;
  const z = 1.96;
  const p = upvotes / n;
  const numerator = p + (z * z) / (2 * n) - z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  const denominator = 1 + (z * z) / n;
  return Math.max(0, Number((numerator / denominator).toFixed(6)));
}

/**
 * Reddit Controversial score: high total engagement with nearly balanced upvotes & downvotes.
 */
export function computeControversialScore(upvotes: number, downvotes: number): number {
  if (upvotes <= 0 || downvotes <= 0) return 0;
  const magnitude = upvotes + downvotes;
  const balance = upvotes > downvotes ? downvotes / upvotes : upvotes / downvotes;
  return Number(Math.pow(magnitude, balance).toFixed(6));
}

export function sortPosts(
  posts: Post[],
  sort: FeedSort,
  nowMs: number = Date.now(),
  topRange: TopTimeRange = 'all',
): Post[] {
  const visible = posts.filter((p) => p.moderationStatus !== 'removed');

  const rangeMs: Record<TopTimeRange, number | null> = {
    day: 24 * 3_600_000,
    week: 7 * 24 * 3_600_000,
    month: 30 * 24 * 3_600_000,
    all: null,
  };

  const filtered =
    sort === 'top' && rangeMs[topRange] !== null
      ? visible.filter((p) => nowMs - p.createdAt <= (rangeMs[topRange] as number))
      : visible;

  const list = filtered.length > 0 || sort !== 'top' ? filtered : visible;

  return [...list].sort((a, b) => {
    if (sort === 'new') return b.createdAt - a.createdAt;
    if (sort === 'top') return b.upvotes - b.downvotes - (a.upvotes - a.downvotes);
    if (sort === 'rising') {
      return (
        computeRisingScore(b.upvotes, b.downvotes, b.createdAt, nowMs) -
        computeRisingScore(a.upvotes, a.downvotes, a.createdAt, nowMs)
      );
    }
    return (
      computeHotScore(b.upvotes, b.downvotes, b.createdAt) -
      computeHotScore(a.upvotes, a.downvotes, a.createdAt)
    );
  });
}

export function sortComments(comments: CommentItem[], sort: CommentSort): CommentItem[] {
  return [...comments].sort((a, b) => {
    if (sort === 'new') return b.createdAt - a.createdAt;
    if (sort === 'top') return b.upvotes - b.downvotes - (a.upvotes - a.downvotes);
    if (sort === 'controversial') {
      return (
        computeControversialScore(b.upvotes, b.downvotes) -
        computeControversialScore(a.upvotes, a.downvotes)
      );
    }
    return (
      computeWilsonScore(b.upvotes, b.downvotes) - computeWilsonScore(a.upvotes, a.downvotes)
    );
  });
}

export function buildCommentTree(comments: CommentItem[], sort: CommentSort = 'best'): CommentNode[] {
  const byParent = new Map<string | null, CommentItem[]>();
  for (const comment of comments) {
    const key = comment.parentId ?? null;
    const bucket = byParent.get(key) ?? [];
    bucket.push(comment);
    byParent.set(key, bucket);
  }

  const buildBranch = (parentId: string | null, depth: number): CommentNode[] => {
    const children = byParent.get(parentId) ?? [];
    return sortComments(children, sort).map((child) => ({
      ...child,
      depth,
      children: buildBranch(child.id, depth + 1),
    }));
  };

  return buildBranch(null, 0);
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{2,32}/g) ?? [];
  const unique = new Set(matches.map((tag) => tag.toLowerCase()));
  return Array.from(unique).slice(0, 8);
}

export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const scaled = Math.round(abs / 100_000) / 10;
    return `${sign}${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const scaled = Math.round(abs / 100) / 10;
    return `${sign}${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}K`;
  }
  return String(value);
}

export function formatRelativeTime(createdAtMs: number, nowMs: number = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d`;
  const date = new Date(createdAtMs);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
