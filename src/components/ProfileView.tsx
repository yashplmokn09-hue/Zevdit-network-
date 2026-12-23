import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Link as LinkIcon,
  Calendar,
  Award,
  X,
} from 'lucide-react';
import type { CommentItem, Post, ProfileTab, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { formatCompactNumber, formatRelativeTime } from '../utils/ranking';
import { sanitizeExternalLink } from '../utils/safety';
import { PostCard } from './PostCard';

interface ProfileViewProps {
  profile: UserProfile;
  isOwnProfile: boolean;
  isFollowing: boolean;
  posts: Post[];
  likedPosts: Post[];
  userComments: CommentItem[];
  postVotes: Record<string, 'up' | 'down' | null>;
  bookmarks: string[];
  pollChoices: Record<string, string>;
  quizChoices: Record<string, string>;
  onBack: () => void;
  onToggleFollow: (handle: string) => void;
  onUpdateProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'handle' | 'bio' | 'location' | 'website'>>) => Promise<void> | void;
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

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'replies', label: 'Replies' },
  { id: 'media', label: 'Media' },
  { id: 'interactive', label: 'Polls & Quizzes' },
  { id: 'likes', label: 'Likes' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isOwnProfile,
  isFollowing,
  posts,
  likedPosts,
  userComments,
  postVotes,
  bookmarks,
  pollChoices,
  quizChoices,
  onBack,
  onToggleFollow,
  onUpdateProfile,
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
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftLocation, setDraftLocation] = useState(profile.location);
  const [draftWebsite, setDraftWebsite] = useState(profile.website);
  const [bannerFailed, setBannerFailed] = useState(false);

  const safeWebsite = sanitizeExternalLink(profile.website);

  const tabPosts = (() => {
    if (tab === 'media') return posts.filter((p) => p.media.length > 0);
    if (tab === 'interactive') return posts.filter((p) => p.poll !== null || p.quiz !== null);
    if (tab === 'likes') return likedPosts;
    return posts;
  })();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedHandle = draftHandle.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32) || profile.handle;
    await onUpdateProfile({
      displayName: draftName.trim().slice(0, 64) || profile.displayName,
      handle: cleanedHandle,
      bio: draftBio.trim().slice(0, 280),
      location: draftLocation.trim().slice(0, 64),
      website: draftWebsite.trim().slice(0, 200),
    });
    setEditing(false);
  };

  return (
    <div>
      {/* Sticky top profile header */}
      <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-zinc-200 bg-white/90 px-4 py-2.5 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to feed"
          className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h1 className="truncate font-display text-lg font-bold text-zinc-950 dark:text-white">
              {profile.displayName}
            </h1>
            {profile.verified && (
              <BadgeCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            )}
          </div>
          <p className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
            {posts.length} {posts.length === 1 ? 'post' : 'posts'}
          </p>
        </div>
      </div>

      {/* X-style banner */}
      <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-zinc-900 sm:h-52">
        {profile.bannerUrl && !bannerFailed && (
          <img
            src={profile.bannerUrl}
            alt={`${profile.displayName} banner`}
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* Avatar + Action Button */}
      <div className="px-4 pb-4">
        <div className="relative flex items-end justify-between">
          <div className="-mt-12 rounded-full border-4 border-white bg-white dark:border-[#0B0D10] dark:bg-[#0B0D10] sm:-mt-14">
            <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" />
          </div>

          <div className="pt-3">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={() => {
                  setDraftName(profile.displayName);
                  setDraftHandle(profile.handle);
                  setDraftBio(profile.bio);
                  setDraftLocation(profile.location);
                  setDraftWebsite(profile.website);
                  setEditing(true);
                }}
                className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:text-white dark:hover:bg-zinc-800"
              >
                Edit profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onToggleFollow(profile.handle)}
                className={`rounded-full px-5 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  isFollowing
                    ? 'border border-zinc-300 text-zinc-900 hover:border-red-400 hover:text-red-600 dark:border-zinc-700 dark:text-white'
                    : 'bg-zinc-950 text-white hover:opacity-90 dark:bg-white dark:text-zinc-950'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>
        </div>

        {/* Identity */}
        <div className="mt-3">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
              {profile.displayName}
            </h2>
            {profile.verified && (
              <BadgeCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            )}
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">@{profile.handle}</p>

          {profile.bio && (
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              {profile.bio}
            </p>
          )}

          {/* Unboxed profile metadata */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {profile.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {profile.location}
              </span>
            )}
            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                {safeWebsite.replace(/^https?:\/\//, '').replace(/\/$/, '')}
              </a>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {profile.joinedLabel}
            </span>
          </div>

          {/* Follower, Following & Karma counts */}
          <div className="mt-3 flex flex-wrap items-center gap-5 text-sm">
            <span>
              <strong className="font-mono font-bold text-zinc-950 tabular-nums dark:text-white">
                {formatCompactNumber(profile.followingCount)}
              </strong>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">Following</span>
            </span>
            <span>
              <strong className="font-mono font-bold text-zinc-950 tabular-nums dark:text-white">
                {formatCompactNumber(profile.followersCount)}
              </strong>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">Followers</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Award className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              <strong className="font-mono font-bold text-zinc-950 tabular-nums dark:text-white">
                {formatCompactNumber(profile.karma)}
              </strong>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">Karma</span>
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`relative flex-1 px-4 py-3 text-center text-sm font-semibold whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'text-zinc-950 dark:text-white'
                : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900/50 dark:hover:text-zinc-200'
            }`}
          >
            {item.label}
            {tab === item.id && (
              <span className="absolute right-4 bottom-0 left-4 h-0.5 bg-blue-600 dark:bg-blue-400" />
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'replies' ? (
        userComments.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No replies posted yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {userComments.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenPost(c.postId)}
                className="flex w-full gap-3 px-4 py-4 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
              >
                <Avatar src={c.authorAvatar} name={c.authorName} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-semibold text-zinc-950 dark:text-white">
                      {c.authorName}
                    </span>
                    <span>@{c.authorHandle}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{formatRelativeTime(c.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">{c.content}</p>
                </div>
              </button>
            ))}
          </div>
        )
      ) : tabPosts.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Nothing here yet.
        </div>
      ) : (
        <div>
          {tabPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              userVote={postVotes[post.id] ?? null}
              bookmarked={bookmarks.includes(post.id)}
              pollChoice={pollChoices[post.id] ?? null}
              quizChoice={quizChoices[post.id] ?? null}
              isOwnPost={isOwnProfile && post.authorId === profile.uid}
              onVote={onVote}
              onBookmark={onBookmark}
              onShare={onShare}
              onRepost={onRepost}
              onReport={onReport}
              onDelete={onDelete}
              onVotePoll={onVotePoll}
              onAnswerQuiz={onAnswerQuiz}
              onOpenPost={onOpenPost}
              onOpenProfile={onOpenProfile}
              onClickHashtag={onClickHashtag}
            />
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Edit profile"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-lg border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111419]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                Edit profile
              </h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Cancel profile edit"
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="profile-name" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Display name
                </label>
                <input
                  id="profile-name"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={64}
                  className="w-full border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="profile-handle" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Handle
                </label>
                <input
                  id="profile-handle"
                  value={draftHandle}
                  onChange={(e) => setDraftHandle(e.target.value)}
                  maxLength={32}
                  className="w-full border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="profile-bio" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Bio
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  maxLength={280}
                  className="w-full resize-none border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-location" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Location
                  </label>
                  <input
                    id="profile-location"
                    value={draftLocation}
                    onChange={(e) => setDraftLocation(e.target.value)}
                    maxLength={64}
                    className="w-full border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="profile-website" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Website
                  </label>
                  <input
                    id="profile-website"
                    value={draftWebsite}
                    onChange={(e) => setDraftWebsite(e.target.value)}
                    maxLength={200}
                    className="w-full border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-full border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-zinc-950 px-5 py-2 text-xs font-semibold text-white dark:bg-blue-600"
              >
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
