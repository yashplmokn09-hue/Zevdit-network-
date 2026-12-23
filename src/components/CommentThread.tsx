import React, { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  BadgeCheck,
  ShieldAlert,
} from 'lucide-react';
import type { CommentItem, CommentNode, CommentSort, UserProfile } from '../types';
import { buildCommentTree, formatCompactNumber, formatRelativeTime } from '../utils/ranking';
import { Avatar } from './Avatar';
import { moderateSubmission } from '../lib/moderation';

interface CommentThreadProps {
  postId: string;
  comments: CommentItem[];
  currentUser: UserProfile;
  isAuthenticated: boolean;
  commentVotes: Record<string, 'up' | 'down' | null>;
  onVoteComment: (commentId: string, dir: 'up' | 'down') => void;
  onAddComment: (postId: string, parentId: string | null, content: string) => Promise<void> | void;
  onOpenProfile: (handle: string) => void;
  onRequireAuth: () => void;
  onBlocked: (reason: string) => void;
}

const SORT_LABELS: { id: CommentSort; label: string }[] = [
  { id: 'best', label: 'Best' },
  { id: 'top', label: 'Top' },
  { id: 'new', label: 'New' },
  { id: 'controversial', label: 'Controversial' },
];

export const CommentThread: React.FC<CommentThreadProps> = ({
  postId,
  comments,
  currentUser,
  isAuthenticated,
  commentVotes,
  onVoteComment,
  onAddComment,
  onOpenProfile,
  onRequireAuth,
  onBlocked,
}) => {
  const [sort, setSort] = useState<CommentSort>('best');
  const [rootDraft, setRootDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);

  const tree = useMemo(() => buildCommentTree(comments, sort), [comments, sort]);

  const submitComment = async (parentId: string | null, text: string) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;
    setBlockedMsg(null);
    setSubmitting(true);
    try {
      const mod = await moderateSubmission(trimmed, []);
      if (!mod.safe || mod.flagged) {
        setBlockedMsg(mod.reason);
        onBlocked(mod.reason);
        return;
      }
      await onAddComment(postId, parentId, trimmed);
      if (parentId === null) {
        setRootDraft('');
      } else {
        setReplyDraft('');
        setReplyingTo(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderNode = (node: CommentNode) => {
    const isCollapsed = Boolean(collapsed[node.id]);
    const vote = commentVotes[node.id] ?? null;
    const score = node.upvotes - node.downvotes;

    return (
      <div
        key={node.id}
        className={`${node.depth > 0 ? 'ml-4 pl-3 sm:ml-6 sm:pl-4' : ''} relative`}
      >
        {/* Subtle vertical thread collapse guide */}
        {node.depth > 0 && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !isCollapsed }))}
            aria-label={isCollapsed ? 'Expand thread branch' : 'Collapse thread branch'}
            className="absolute inset-y-0 left-0 w-px bg-zinc-200 transition-colors hover:bg-blue-500 dark:bg-zinc-800 dark:hover:bg-blue-400"
          />
        )}

        <div className="py-3">
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              onClick={() => onOpenProfile(node.authorHandle)}
              className="mt-0.5 shrink-0 rounded-full"
            >
              <Avatar src={node.authorAvatar} name={node.authorName} size="sm" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onOpenProfile(node.authorHandle)}
                  className="inline-flex items-center gap-1 font-display font-bold text-zinc-950 hover:underline dark:text-white"
                >
                  {node.authorName}
                  {node.authorVerified && (
                    <BadgeCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  )}
                </button>
                <span className="text-zinc-500 dark:text-zinc-400">@{node.authorHandle}</span>
                <span aria-hidden="true" className="text-zinc-400">·</span>
                <span className="font-mono text-zinc-500 tabular-nums dark:text-zinc-400">
                  {formatRelativeTime(node.createdAt)}
                </span>
                {node.children.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => ({ ...prev, [node.id]: !isCollapsed }))
                    }
                    className="ml-1 inline-flex items-center gap-0.5 font-medium text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                  >
                    {isCollapsed ? (
                      <>
                        <ChevronRight className="h-3.5 w-3.5" />
                        <span>{node.children.length} hidden</span>
                      </>
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              {!isCollapsed && (
                <>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {node.content}
                  </p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onVoteComment(node.id, 'up')}
                        aria-label="Upvote comment"
                        className={`p-1 transition-colors ${
                          vote === 'up'
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'hover:text-orange-600'
                        }`}
                      >
                        <ArrowBigUp
                          className="h-4 w-4"
                          fill={vote === 'up' ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span className="min-w-6 text-center font-mono text-xs font-semibold tabular-nums">
                        {formatCompactNumber(score)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onVoteComment(node.id, 'down')}
                        aria-label="Downvote comment"
                        className={`p-1 transition-colors ${
                          vote === 'down'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'hover:text-indigo-600'
                        }`}
                      >
                        <ArrowBigDown
                          className="h-4 w-4"
                          fill={vote === 'down' ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isAuthenticated) {
                          onRequireAuth();
                          return;
                        }
                        setReplyingTo(replyingTo === node.id ? null : node.id);
                        setReplyDraft('');
                      }}
                      className="inline-flex items-center gap-1 font-medium transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>

                  {replyingTo === node.id && (
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void submitComment(node.id, replyDraft);
                          }
                        }}
                        placeholder={`Reply to @${node.authorHandle}…`}
                        className="flex-1 border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        disabled={submitting || !replyDraft.trim()}
                        onClick={() => void submitComment(node.id, replyDraft)}
                        className="rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-blue-600"
                      >
                        Reply
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {!isCollapsed && node.children.length > 0 && (
          <div>{node.children.map((child) => renderNode(child))}</div>
        )}
      </div>
    );
  };

  return (
    <section className="px-4 py-4">
      {/* Top-level reply input */}
      <div className="flex gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
        {isAuthenticated ? (
          <div className="flex-1">
            <label htmlFor={`reply-root-${postId}`} className="sr-only">
              Write a comment
            </label>
            <textarea
              id={`reply-root-${postId}`}
              rows={2}
              value={rootDraft}
              onChange={(e) => setRootDraft(e.target.value)}
              placeholder="Add to the thread…"
              className="w-full resize-none border border-zinc-200 bg-zinc-50 p-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-950"
            />
            {blockedMsg && (
              <div className="mt-2 flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{blockedMsg}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-end">
              <button
                type="button"
                disabled={submitting || !rootDraft.trim()}
                onClick={() => void submitComment(null, rootDraft)}
                className="rounded-full bg-zinc-950 px-5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-blue-600"
              >
                {submitting ? 'Screening…' : 'Comment'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Sign up or sign in to join the reply thread.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="shrink-0 whitespace-nowrap rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-blue-600"
            >
              Sign up to reply
            </button>
          </div>
        )}
      </div>

      {/* Reddit comment sort bar */}
      <div className="flex items-center justify-between gap-2 py-3">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {comments.length} {comments.length === 1 ? 'reply' : 'replies'}
        </span>
        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-900">
          {SORT_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSort(item.id)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                sort === item.id
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tree.length === 0 ? (
        <div className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No replies yet. Start the discussion above.
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {tree.map((node) => renderNode(node))}
        </div>
      )}
    </section>
  );
};
