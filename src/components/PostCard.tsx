import React, { useState } from 'react';
import {
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Repeat2,
  Bookmark,
  Share2,
  Flag,
  Trash2,
  BadgeCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { Post } from '../types';
import { Avatar } from './Avatar';
import { formatCompactNumber, formatRelativeTime } from '../utils/ranking';
import { isSafeUrl } from '../utils/safety';

interface PostCardProps {
  post: Post;
  userVote: 'up' | 'down' | null;
  bookmarked: boolean;
  pollChoice: string | null;
  quizChoice: string | null;
  isOwnPost: boolean;
  expanded?: boolean;
  onVote: (postId: string, dir: 'up' | 'down') => void;
  onBookmark: (postId: string) => void;
  onShare: (postId: string) => void;
  onRepost: (postId: string) => void;
  onReport: (postId: string) => void;
  onDelete: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAnswerQuiz: (postId: string, optionId: string) => void;
  onOpenPost: (postId: string) => void;
  onOpenProfile: (handle: string) => void;
  onClickHashtag: (tag: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  userVote,
  bookmarked,
  pollChoice,
  quizChoice,
  isOwnPost,
  expanded = false,
  onVote,
  onBookmark,
  onShare,
  onRepost,
  onReport,
  onDelete,
  onVotePoll,
  onAnswerQuiz,
  onOpenPost,
  onOpenProfile,
  onClickHashtag,
}) => {
  const [failedMedia, setFailedMedia] = useState<Record<string, boolean>>({});
  const netScore = post.upvotes - post.downvotes;

  const renderContentWithHashtags = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, lineIdx) => (
      <React.Fragment key={lineIdx}>
        {lineIdx > 0 && <br />}
        {line.split(/(\s+)/).map((token, idx) => {
          if (/^#[a-zA-Z0-9_]{2,32}$/.test(token)) {
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickHashtag(token.toLowerCase());
                }}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {token}
              </button>
            );
          }
          return <React.Fragment key={idx}>{token}</React.Fragment>;
        })}
      </React.Fragment>
    ));
  };

  return (
    <article
      className={`border-b border-zinc-200 px-4 py-4 transition-colors dark:border-zinc-800 ${
        expanded ? '' : 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40'
      }`}
    >
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => onOpenProfile(post.authorHandle)}
          aria-label={`Open ${post.authorName} profile`}
          className="h-fit shrink-0 rounded-full focus-visible:outline-2"
        >
          <Avatar src={post.authorAvatar} name={post.authorName} size="md" />
        </button>

        <div className="min-w-0 flex-1">
          {/* Header metadata: zero-pill unboxed typography with separators */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
              <button
                type="button"
                onClick={() => onOpenProfile(post.authorHandle)}
                className="inline-flex items-center gap-1 font-display font-bold text-zinc-950 hover:underline dark:text-white"
              >
                <span className="truncate">{post.authorName}</span>
                {post.authorVerified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-label="Verified" />
                )}
              </button>
              <span className="text-zinc-500 dark:text-zinc-400">@{post.authorHandle}</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span aria-hidden="true" className="text-zinc-400">·</span>
                <span className="font-mono tabular-nums">{formatRelativeTime(post.createdAt)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span aria-hidden="true" className="text-zinc-400">·</span>
                <span>/{post.community}</span>
              </span>
            </div>

            {isOwnPost ? (
              <button
                type="button"
                onClick={() => onDelete(post.id)}
                aria-label="Delete post"
                title="Delete post"
                className="shrink-0 p-1.5 text-zinc-400 transition-colors hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onReport(post.id)}
                aria-label="Report post"
                title="Report post"
                className="shrink-0 p-1.5 text-zinc-400 transition-colors hover:text-amber-600"
              >
                <Flag className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Post body text */}
          {post.content && (
            <div
              onClick={() => !expanded && onOpenPost(post.id)}
              className={`mt-1.5 text-[15px] leading-[1.55] text-zinc-900 dark:text-zinc-100 ${
                expanded ? '' : 'cursor-pointer'
              }`}
            >
              {renderContentWithHashtags(post.content)}
            </div>
          )}

          {/* Media items (images & video) */}
          {post.media.length > 0 && (
            <div
              className={`mt-3 grid gap-2 ${
                post.media.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {post.media.map((item) => {
                const safeSrc = isSafeUrl(item.url) ? item.url : '';
                if (!safeSrc || failedMedia[item.id]) {
                  return (
                    <div
                      key={item.id}
                      className="flex h-48 items-center justify-center border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                    >
                      {item.alt || 'Media unavailable'}
                    </div>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {item.type === 'image' ? (
                      <img
                        src={safeSrc}
                        alt={item.alt}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedMedia((prev) => ({ ...prev, [item.id]: true }))}
                        className={`w-full object-cover ${
                          post.media.length > 1 ? 'h-56' : 'max-h-[460px]'
                        }`}
                      />
                    ) : (
                      <video
                        src={safeSrc}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => setFailedMedia((prev) => ({ ...prev, [item.id]: true }))}
                        className="max-h-[460px] w-full bg-black"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Poll block */}
          {post.poll && (
            <div className="mt-3 border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">Poll</span>
                <span className="font-mono tabular-nums">
                  {formatCompactNumber(post.poll.totalVotes)} votes · {post.poll.durationHours}h
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white">
                {post.poll.question}
              </p>
              <div className="mt-2.5 space-y-2">
                {post.poll.options.map((opt) => {
                  const pct =
                    post.poll && post.poll.totalVotes > 0
                      ? Math.round((opt.votes / post.poll.totalVotes) * 100)
                      : 0;
                  const isSelected = pollChoice === opt.id;
                  const revealed = pollChoice !== null;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onVotePoll(post.id, opt.id)}
                      className={`relative w-full overflow-hidden border px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                          : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-500'
                      }`}
                    >
                      {revealed && (
                        <div
                          aria-hidden="true"
                          style={{ width: `${pct}%` }}
                          className={`pointer-events-none absolute inset-y-0 left-0 transition-opacity ${
                            isSelected
                              ? 'bg-blue-500/20 dark:bg-blue-500/25'
                              : 'bg-zinc-200/70 dark:bg-zinc-800/80'
                          }`}
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-3">
                        <span
                          className={`${
                            isSelected
                              ? 'font-semibold text-blue-950 dark:text-blue-100'
                              : 'text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {opt.label}
                        </span>
                        {revealed && (
                          <span className="font-mono text-xs font-semibold text-zinc-700 tabular-nums dark:text-zinc-300">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quiz block */}
          {post.quiz && (
            <div className="mt-3 border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">Quiz</span>
                <span className="font-mono tabular-nums">
                  {post.quiz.attempts > 0
                    ? `${Math.round((post.quiz.correctCount / post.quiz.attempts) * 100)}% correct · ${formatCompactNumber(post.quiz.attempts)} answered`
                    : 'Test your knowledge'}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white">
                {post.quiz.question}
              </p>
              <div className="mt-2.5 space-y-2">
                {post.quiz.options.map((opt) => {
                  const answered = quizChoice !== null;
                  const isPicked = quizChoice === opt.id;
                  const isCorrect = opt.id === post.quiz?.correctOptionId;

                  let stateClasses =
                    'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-500';
                  if (answered) {
                    if (isCorrect) {
                      stateClasses =
                        'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100';
                    } else if (isPicked && !isCorrect) {
                      stateClasses =
                        'border-red-500 bg-red-50 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-100';
                    } else {
                      stateClasses =
                        'border-zinc-200 bg-white opacity-60 dark:border-zinc-800 dark:bg-zinc-950';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      onClick={() => onAnswerQuiz(post.id, opt.id)}
                      className={`flex w-full items-center justify-between gap-3 border px-3 py-2 text-left text-sm transition-colors ${stateClasses}`}
                    >
                      <span>{opt.label}</span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              {quizChoice !== null && post.quiz.explanation && (
                <p className="mt-2.5 border-t border-zinc-200 pt-2 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
                  <strong className="font-semibold text-zinc-950 dark:text-white">
                    {quizChoice === post.quiz.correctOptionId ? 'Correct: ' : 'Explanation: '}
                  </strong>
                  {post.quiz.explanation}
                </p>
              )}
            </div>
          )}

          {/* Action bar: Reddit voting + X actions */}
          <div className="mt-3 flex items-center justify-between gap-1 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => onVote(post.id, 'up')}
                aria-label="Upvote post"
                aria-pressed={userVote === 'up'}
                className={`flex h-8 w-8 items-center justify-center transition-colors ${
                  userVote === 'up'
                    ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400'
                    : 'hover:bg-zinc-100 hover:text-orange-600 dark:hover:bg-zinc-900'
                }`}
              >
                <ArrowBigUp className="h-[18px] w-[18px]" fill={userVote === 'up' ? 'currentColor' : 'none'} />
              </button>
              <span
                data-testid={`post-score-${post.id}`}
                className={`min-w-10 px-1.5 text-center font-mono text-xs font-semibold tabular-nums ${
                  userVote === 'up'
                    ? 'text-orange-600 dark:text-orange-400'
                    : userVote === 'down'
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-zinc-800 dark:text-zinc-200'
                }`}
              >
                {formatCompactNumber(netScore)}
              </span>
              <button
                type="button"
                onClick={() => onVote(post.id, 'down')}
                aria-label="Downvote post"
                aria-pressed={userVote === 'down'}
                className={`flex h-8 w-8 items-center justify-center transition-colors ${
                  userVote === 'down'
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400'
                    : 'hover:bg-zinc-100 hover:text-indigo-600 dark:hover:bg-zinc-900'
                }`}
              >
                <ArrowBigDown className="h-[18px] w-[18px]" fill={userVote === 'down' ? 'currentColor' : 'none'} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenPost(post.id)}
              aria-label={`View ${post.commentCount} replies`}
              className="flex h-8 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="font-mono tabular-nums">{formatCompactNumber(post.commentCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => onRepost(post.id)}
              aria-label="Repost"
              className="flex h-8 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-400"
            >
              <Repeat2 className="h-4 w-4" />
              <span className="font-mono tabular-nums">{formatCompactNumber(post.repostsCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => onBookmark(post.id)}
              aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark post'}
              aria-pressed={bookmarked}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                bookmarked
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={bookmarked ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => onShare(post.id)}
              aria-label="Share post link"
              className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
