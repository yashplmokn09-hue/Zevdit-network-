import React, { useRef, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  Video,
  BarChart3,
  HelpCircle,
  Plus,
  Trash2,
  ShieldAlert,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { MediaItem, ModerationResult, PollData, Post, QuizData, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { extractHashtags } from '../utils/ranking';
import { validatePostComposition } from '../utils/safety';
import {
  extractImageFrame,
  extractVideoFrames,
  moderateSubmission,
  type MediaFrameInput,
} from '../lib/moderation';

interface ComposeModalProps {
  open: boolean;
  inline?: boolean;
  isAuthenticated: boolean;
  currentUser: UserProfile;
  onClose?: () => void;
  onRequireAuth: () => void;
  onPublish: (post: Post, moderation: ModerationResult) => Promise<void> | void;
  onBlocked: (reason: string, category: string) => void;
}

const COMMUNITIES = ['general', 'design', 'engineering', 'photography', 'science', 'announcements'];

export const ComposeModal: React.FC<ComposeModalProps> = ({
  open,
  inline = false,
  isAuthenticated,
  currentUser,
  onClose,
  onRequireAuth,
  onPublish,
  onBlocked,
}) => {
  const [content, setContent] = useState('');
  const [community, setCommunity] = useState('general');
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [pendingFrames, setPendingFrames] = useState<MediaFrameInput[]>([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDuration, setPollDuration] = useState(24);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['', '']);
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  if (!open && !inline) return null;

  const resetForm = () => {
    setContent('');
    setCommunity('general');
    setMedia([]);
    setPendingFrames([]);
    setShowPoll(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setPollDuration(24);
    setShowQuiz(false);
    setQuizQuestion('');
    setQuizOptions(['', '']);
    setQuizCorrectIdx(0);
    setQuizExplanation('');
    setErrorMsg(null);
    setBlockedMsg(null);
  };

  const handleImagePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, Math.max(0, 4 - media.length));
    event.target.value = '';
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const previewUrl = URL.createObjectURL(file);
      const frame = await extractImageFrame(file);
      setMedia((prev) => [
        ...prev,
        {
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'image',
          url: previewUrl,
          alt: file.name.replace(/\.[^.]+$/, '') || 'Uploaded image',
          aspectRatio: '16/9',
        },
      ]);
      if (frame) {
        setPendingFrames((prev) => [...prev.slice(-3), frame]);
      }
    }
  };

  const handleVideoPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('video/')) return;
    if (media.length >= 4) {
      setErrorMsg('You can attach up to 4 media items per post.');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setMedia((prev) => [
      ...prev,
      {
        id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'video',
        url: previewUrl,
        alt: file.name.replace(/\.[^.]+$/, '') || 'Uploaded video',
        aspectRatio: '16/9',
      },
    ]);
    const frames = await extractVideoFrames(file);
    if (frames.length > 0) {
      setPendingFrames((prev) => [...prev, ...frames].slice(0, 4));
    }
  };

  const removeMedia = (id: string) => {
    setMedia((prev) => {
      const removed = prev.find((m) => m.id === id);
      if (removed?.url.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
      }
      return prev.filter((m) => m.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setBlockedMsg(null);

    const poll: PollData | null = showPoll
      ? {
          question: pollQuestion.trim(),
          durationHours: pollDuration,
          endsAt: Date.now() + pollDuration * 3_600_000,
          totalVotes: 0,
          options: pollOptions
            .map((label, idx) => ({ id: `p_${idx}`, label: label.trim(), votes: 0 }))
            .filter((o) => o.label.length > 0),
        }
      : null;

    const cleanQuizOpts = quizOptions
      .map((label, idx) => ({ id: `q_${idx}`, label: label.trim(), origIdx: idx }))
      .filter((o) => o.label.length > 0);
    const chosenCorrect =
      cleanQuizOpts.find((o) => o.origIdx === quizCorrectIdx)?.id ?? cleanQuizOpts[0]?.id ?? '';

    const quiz: QuizData | null = showQuiz
      ? {
          question: quizQuestion.trim(),
          options: cleanQuizOpts.map(({ id, label }) => ({ id, label })),
          correctOptionId: chosenCorrect,
          explanation: quizExplanation.trim() || 'Thanks for testing your knowledge!',
          attempts: 0,
          correctCount: 0,
        }
      : null;

    const validationError = validatePostComposition({
      content,
      hasMedia: media.length > 0,
      poll,
      quiz,
    });

    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const textToScan = [
        content,
        poll ? `${poll.question} ${poll.options.map((o) => o.label).join(' ')}` : '',
        quiz
          ? `${quiz.question} ${quiz.options.map((o) => o.label).join(' ')} ${quiz.explanation}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const moderation = await moderateSubmission(textToScan, pendingFrames);

      if (!moderation.safe || moderation.flagged) {
        setBlockedMsg(moderation.reason);
        onBlocked(moderation.reason, moderation.category);
        return;
      }

      const newPost: Post = {
        id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        authorHandle: currentUser.handle,
        authorAvatar: currentUser.avatarUrl,
        authorVerified: currentUser.verified,
        community,
        content: content.trim(),
        hashtags: extractHashtags(content),
        media,
        poll,
        quiz,
        upvotes: 1,
        downvotes: 0,
        commentCount: 0,
        repostsCount: 0,
        createdAt: Date.now(),
        moderationStatus: 'approved',
      };

      await onPublish(newPost, moderation);
      resetForm();
      if (!inline && onClose) onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const formBody = (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex gap-3">
        <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <label htmlFor={inline ? 'inline-community' : 'modal-community'} className="sr-only">
              Community topic
            </label>
            <select
              id={inline ? 'inline-community' : 'modal-community'}
              value={community}
              onChange={(e) => setCommunity(e.target.value)}
              className="border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {COMMUNITIES.map((c) => (
                <option key={c} value={c}>
                  /{c}
                </option>
              ))}
            </select>
            <span>Combine text, media, poll, and quiz in one post</span>
          </div>

          <label htmlFor={inline ? 'inline-post-text' : 'modal-post-text'} className="sr-only">
            Write a post
          </label>
          <textarea
            id={inline ? 'inline-post-text' : 'modal-post-text'}
            rows={inline ? 2 : 4}
            maxLength={1500}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (blockedMsg) setBlockedMsg(null);
            }}
            placeholder="Share a thought, photo, video, poll, or quiz — or all of them together…"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />

          {/* Attached media previews */}
          {media.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {media.map((item) => (
                <div
                  key={item.id}
                  className="relative overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {item.type === 'image' ? (
                    <img
                      src={item.url}
                      alt={item.alt}
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <video
                      src={item.url}
                      controls
                      muted
                      className="h-44 w-full bg-black object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(item.id)}
                    aria-label={`Remove ${item.type}`}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white transition-opacity hover:bg-black"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Attached Poll Builder */}
          {showPoll && (
            <div className="mt-3 border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Poll
                </span>
                <button
                  type="button"
                  onClick={() => setShowPoll(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a poll question"
                className="mb-2 w-full border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v)),
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove poll option ${idx + 1}`}
                        className="p-1.5 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                {pollOptions.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add option
                  </button>
                ) : (
                  <span />
                )}
                <select
                  aria-label="Poll duration"
                  value={pollDuration}
                  onChange={(e) => setPollDuration(Number(e.target.value))}
                  className="border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <option value={12}>12 hours</option>
                  <option value={24}>24 hours</option>
                  <option value={72}>3 days</option>
                  <option value={168}>7 days</option>
                </select>
              </div>
            </div>
          )}

          {/* Attached Quiz Builder */}
          {showQuiz && (
            <div className="mt-3 border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Quiz (mark the correct answer)
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuiz(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={quizQuestion}
                onChange={(e) => setQuizQuestion(e.target.value)}
                placeholder="Ask a quiz question"
                className="mb-2 w-full border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="space-y-2">
                {quizOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuizCorrectIdx(idx)}
                      aria-label={`Mark option ${idx + 1} as correct`}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        quizCorrectIdx === idx
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-zinc-300 text-transparent hover:border-emerald-500 dark:border-zinc-700'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setQuizOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v)),
                        )
                      }
                      placeholder={`Choice ${idx + 1}`}
                      className="flex-1 border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    {quizOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizOptions((prev) => prev.filter((_, i) => i !== idx));
                          if (quizCorrectIdx >= idx && quizCorrectIdx > 0) {
                            setQuizCorrectIdx(quizCorrectIdx - 1);
                          }
                        }}
                        aria-label={`Remove quiz choice ${idx + 1}`}
                        className="p-1.5 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {quizOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setQuizOptions((prev) => [...prev, ''])}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Add choice
                </button>
              )}
              <input
                type="text"
                value={quizExplanation}
                onChange={(e) => setQuizExplanation(e.target.value)}
                placeholder="Optional explanation revealed after answering"
                className="mt-2.5 w-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          )}

          {/* Auto-removal alert */}
          {blockedMsg && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 border border-red-300 bg-red-50 p-3 text-xs leading-relaxed text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <p className="font-semibold">Post automatically removed</p>
                <p className="mt-0.5">{blockedMsg}</p>
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
              {errorMsg}
            </p>
          )}

          {/* Toolbar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <div className="flex items-center gap-1">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImagePick}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoPick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                aria-label="Attach image"
                title="Attach image"
                className="flex h-9 w-9 items-center justify-center rounded-full text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
              >
                <ImageIcon className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                aria-label="Attach video"
                title="Attach video"
                className="flex h-9 w-9 items-center justify-center rounded-full text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
              >
                <Video className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => setShowPoll((prev) => !prev)}
                aria-label="Toggle poll"
                aria-pressed={showPoll}
                title="Attach poll"
                className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors ${
                  showPoll
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40'
                }`}
              >
                <BarChart3 className="h-[17px] w-[17px]" />
                <span className="hidden sm:inline">Poll</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQuiz((prev) => !prev)}
                aria-label="Toggle quiz"
                aria-pressed={showQuiz}
                title="Attach quiz"
                className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors ${
                  showQuiz
                    ? 'bg-emerald-600 text-white'
                    : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                }`}
              >
                <HelpCircle className="h-[17px] w-[17px]" />
                <span className="hidden sm:inline">Quiz</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {content.length}/1500
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-9 items-center gap-2 rounded-full bg-zinc-950 px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:text-white"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submitting ? 'Screening…' : 'Post'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );

  if (inline) {
    if (!isAuthenticated) {
      return (
        <div className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-zinc-900 dark:text-zinc-100">
                  Join Zevdit Network to post
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Sign up with Google or Apple to share text, photos, videos, polls, and quizzes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequireAuth}
              className="shrink-0 whitespace-nowrap rounded-full bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-blue-600"
            >
              Sign up to post
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">{formBody}</div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 pt-12 backdrop-blur-xs sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Create post"
    >
      <div className="relative w-full max-w-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#111419]">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
            Create post
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {formBody}
      </div>
    </div>
  );
};
