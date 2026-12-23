import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCommentTree,
  computeControversialScore,
  computeHotScore,
  computeRisingScore,
  computeWilsonScore,
  extractHashtags,
  formatCompactNumber,
  sortPosts,
} from './ranking';
import { checkTextSafetyLocal, isSafeUrl, sanitizeExternalLink, validatePostComposition } from './safety';
import type { CommentItem, Post } from '../types';

const makePost = (id: string, upvotes: number, downvotes: number, createdAt: number): Post => ({
  id,
  authorId: 'u1',
  authorName: 'Tester',
  authorHandle: 'tester',
  authorAvatar: '',
  authorVerified: false,
  community: 'general',
  content: 'hello',
  hashtags: [],
  media: [],
  poll: null,
  quiz: null,
  upvotes,
  downvotes,
  commentCount: 0,
  repostsCount: 0,
  createdAt,
  moderationStatus: 'approved',
});

test('Reddit Hot score ranks higher-voted equal-age posts first', () => {
  const now = 1_750_000_000_000;
  assert.ok(computeHotScore(250, 10, now) > computeHotScore(15, 2, now));
});

test('Reddit Rising velocity boosts newer strong posts over older flat posts', () => {
  const now = 1_750_000_000_000;
  const recentVelocity = computeRisingScore(40, 2, now - 1_800_000, now);
  const olderVelocity = computeRisingScore(60, 2, now - 86_400_000, now);
  assert.ok(recentVelocity > olderVelocity);
});

test('Wilson lower bound handles zero votes and rewards confident positive ratio', () => {
  assert.equal(computeWilsonScore(0, 0), 0);
  assert.ok(computeWilsonScore(100, 5) > computeWilsonScore(2, 0));
});

test('Controversial score peaks on balanced high-volume engagement', () => {
  assert.equal(computeControversialScore(10, 0), 0);
  assert.ok(computeControversialScore(50, 48) > computeControversialScore(50, 5));
});

test('sortPosts hides removed posts and obeys Top/New sorting', () => {
  const now = 1_750_000_000_000;
  const posts = [
    makePost('a', 10, 0, now - 5_000),
    makePost('b', 100, 5, now - 100_000),
    { ...makePost('c', 999, 0, now), moderationStatus: 'removed' as const },
  ];
  assert.deepEqual(
    sortPosts(posts, 'top', now).map((p) => p.id),
    ['b', 'a'],
  );
  assert.deepEqual(
    sortPosts(posts, 'new', now).map((p) => p.id),
    ['a', 'b'],
  );
});

test('buildCommentTree nests replies accurately and sorts branches', () => {
  const comments: CommentItem[] = [
    {
      id: 'c1',
      postId: 'p1',
      parentId: null,
      authorId: 'u1',
      authorName: 'A',
      authorHandle: 'a',
      authorAvatar: '',
      authorVerified: false,
      content: 'Root 1',
      upvotes: 20,
      downvotes: 1,
      createdAt: 1000,
    },
    {
      id: 'c2',
      postId: 'p1',
      parentId: 'c1',
      authorId: 'u2',
      authorName: 'B',
      authorHandle: 'b',
      authorAvatar: '',
      authorVerified: false,
      content: 'Child 1',
      upvotes: 12,
      downvotes: 0,
      createdAt: 2000,
    },
  ];
  const tree = buildCommentTree(comments, 'best');
  assert.equal(tree.length, 1);
  assert.equal(tree[0].children.length, 1);
  assert.equal(tree[0].children[0].depth, 1);
});

test('extractHashtags and formatCompactNumber produce clean output', () => {
  assert.deepEqual(extractHashtags('Building #Zevdit and #design + #Design!'), ['#zevdit', '#design']);
  assert.equal(formatCompactNumber(1450), '1.5K');
  assert.equal(formatCompactNumber(2_300_000), '2.3M');
});

test('safety module blocks explicit sexual content and dangerous URLs', () => {
  assert.equal(checkTextSafetyLocal('Check out this design thread!').safe, true);
  assert.equal(checkTextSafetyLocal('Sharing explicit nudity and nsfw video').safe, false);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('https://example.com/photo.jpg'), true);
  assert.equal(sanitizeExternalLink('javascript:void(0)'), null);
  assert.equal(sanitizeExternalLink('zevdit.network'), 'https://zevdit.network/');
});

test('validatePostComposition supports text, poll, and quiz combined posts', () => {
  assert.ok(
    validatePostComposition({ content: '', hasMedia: false, poll: null, quiz: null }) !== null,
  );
  assert.equal(
    validatePostComposition({
      content: 'Launch day post!',
      hasMedia: false,
      poll: {
        question: 'Favorite feed sort?',
        options: [
          { id: '1', label: 'Hot', votes: 0 },
          { id: '2', label: 'Rising', votes: 0 },
        ],
        durationHours: 24,
        endsAt: Date.now() + 86_400_000,
        totalVotes: 0,
      },
      quiz: {
        question: 'Which score powers Best comments?',
        options: [
          { id: 'a', label: 'Wilson Score' },
          { id: 'b', label: 'Random' },
        ],
        correctOptionId: 'a',
        explanation: 'Wilson score balances upvote ratio with sample size.',
        attempts: 0,
        correctCount: 0,
      },
    }),
    null,
  );
});
