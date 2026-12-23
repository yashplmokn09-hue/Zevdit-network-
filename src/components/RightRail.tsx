import React from 'react';
import { Search, ShieldCheck, BadgeCheck, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { TRENDING_TOPICS } from '../data/seedData';
import { Avatar } from './Avatar';

interface RightRailProps {
  searchQuery: string;
  suggestedUsers: UserProfile[];
  followedHandles: string[];
  onSearchChange: (q: string) => void;
  onSelectTopic: (tag: string) => void;
  onToggleFollow: (handle: string) => void;
  onOpenProfile: (handle: string) => void;
  onOpenAuth: () => void;
  isAuthenticated: boolean;
}

export const RightRail: React.FC<RightRailProps> = ({
  searchQuery,
  suggestedUsers,
  followedHandles,
  onSearchChange,
  onSelectTopic,
  onToggleFollow,
  onOpenProfile,
  onOpenAuth,
  isAuthenticated,
}) => {
  return (
    <aside className="sticky top-0 hidden h-screen w-[320px] shrink-0 overflow-y-auto px-5 py-4 lg:flex lg:flex-col lg:gap-5 xl:w-[350px]">
      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400"
          aria-hidden="true"
        />
        <label htmlFor="zevdit-search" className="sr-only">
          Search Zevdit Network
        </label>
        <input
          id="zevdit-search"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search posts, people, #tags"
          className="w-full rounded-full border border-zinc-200 bg-zinc-50 py-2.5 pr-9 pl-10 text-sm text-zinc-950 placeholder:text-zinc-500 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-950"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Sign in callout when browsing signed out */}
      {!isAuthenticated && (
        <div className="border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
            Join the conversation
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Sign in with Google or Apple to save posts, customize your profile, and receive real-time notifications.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-3 w-full rounded-full bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-zinc-950"
          >
            Sign in / Sign up
          </button>
        </div>
      )}

      {/* Trending Topics */}
      <section className="border border-zinc-200 dark:border-zinc-800">
        <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
            Trending on Zevdit
          </h2>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {TRENDING_TOPICS.map((topic) => (
            <button
              key={topic.tag}
              type="button"
              onClick={() => onSelectTopic(topic.tag)}
              className="flex w-full flex-col items-start px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
            >
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {topic.category}
              </span>
              <span className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                {topic.tag}
              </span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {topic.postsCount}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Who to follow */}
      <section className="border border-zinc-200 dark:border-zinc-800">
        <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
            Who to follow
          </h2>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {suggestedUsers.map((user) => {
            const isFollowing = followedHandles.includes(user.handle);
            return (
              <div key={user.uid} className="flex items-center justify-between gap-2.5 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(user.handle)}
                  className="flex min-w-0 items-center gap-2.5 text-left"
                >
                  <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="truncate font-display text-xs font-bold text-zinc-950 dark:text-white">
                        {user.displayName}
                      </span>
                      {user.verified && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      @{user.handle}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFollow(user.handle)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isFollowing
                      ? 'border border-zinc-300 text-zinc-900 dark:border-zinc-700 dark:text-zinc-100'
                      : 'bg-zinc-950 text-white hover:opacity-90 dark:bg-white dark:text-zinc-950'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Automated Safety Policy Note */}
      <div className="flex items-start gap-2.5 px-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <p>
          Automatic safety screening scans every text post, image, and uploaded video frame to remove sexually explicit content before publication.
        </p>
      </div>
    </aside>
  );
};
