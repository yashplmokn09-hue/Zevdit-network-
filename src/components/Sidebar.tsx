import React from 'react';
import {
  Home,
  Search,
  Bell,
  Bookmark,
  User,
  Plus,
  Moon,
  Sun,
  LogOut,
} from 'lucide-react';
import type { ActiveView, UserProfile } from '../types';
import { BrandMark } from './BrandMark';
import { Avatar } from './Avatar';

interface SidebarProps {
  activeView: ActiveView;
  unreadNotifications: number;
  currentUser: UserProfile;
  isAuthenticated: boolean;
  darkMode: boolean;
  onNavigate: (view: ActiveView) => void;
  onOpenCompose: () => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Search },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: User },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  unreadNotifications,
  currentUser,
  isAuthenticated,
  darkMode,
  onNavigate,
  onOpenCompose,
  onToggleTheme,
  onOpenAuth,
  onSignOut,
}) => {
  return (
    <>
      {/* Desktop / tablet left rail */}
      <aside className="sticky top-0 hidden h-screen w-[76px] shrink-0 flex-col justify-between border-r border-zinc-200 px-3 py-4 md:flex xl:w-[256px] xl:px-4 dark:border-zinc-800">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="mb-3 flex items-center gap-3 px-2 py-2 text-left transition-opacity hover:opacity-85"
          >
            <BrandMark className="h-8 w-8 shrink-0" />
            <span className="hidden font-display text-lg font-extrabold tracking-tight text-zinc-950 whitespace-nowrap xl:inline dark:text-white">
              Zevdit Network
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-11 items-center justify-center gap-3.5 rounded-full px-3 py-2.5 text-[15px] transition-colors xl:justify-start xl:px-4 ${
                    isActive
                      ? 'bg-zinc-100 font-bold text-zinc-950 dark:bg-zinc-900 dark:text-white'
                      : 'font-medium text-zinc-700 hover:bg-zinc-100/80 dark:text-zinc-300 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="relative shrink-0">
                    <Icon className="h-5 w-5" />
                    {id === 'notifications' && unreadNotifications > 0 && (
                      <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                        {unreadNotifications > 9 ? '9+' : unreadNotifications}
                      </span>
                    )}
                  </div>
                  <span className="hidden whitespace-nowrap xl:inline">{label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenCompose}
            aria-label="Create post"
            className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 xl:w-full dark:bg-blue-600"
          >
            <Plus className="h-5 w-5 shrink-0" />
            <span className="hidden whitespace-nowrap xl:inline">Post</span>
          </button>
        </div>

        {/* Bottom account & theme controls */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex min-h-10 items-center justify-center gap-3 rounded-full px-3 py-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 xl:justify-start dark:text-zinc-400 dark:hover:bg-zinc-900"
          >
            {darkMode ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            <span className="hidden whitespace-nowrap xl:inline">
              {darkMode ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          {isAuthenticated ? (
            <div className="flex items-center justify-between gap-2 rounded-full p-2 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex min-w-0 items-center gap-2.5 text-left"
              >
                <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
                <div className="hidden min-w-0 xl:block">
                  <p className="truncate font-display text-xs font-bold text-zinc-950 dark:text-white">
                    {currentUser.displayName}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    @{currentUser.handle}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-200 hover:text-zinc-950 xl:flex dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex min-h-10 items-center justify-center rounded-full border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:text-white dark:hover:bg-zinc-900"
            >
              <span className="xl:hidden">In</span>
              <span className="hidden xl:inline">Sign in / Sign up</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile bottom bar (compact, <= 10% of 844px viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 flex h-14 items-center justify-around border-t border-zinc-200 bg-white/95 backdrop-blur-md md:hidden dark:border-zinc-800 dark:bg-[#0B0D10]/95"
      >
        {NAV_ITEMS.filter((item) => item.id !== 'bookmarks').map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-label={label}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full ${
                isActive ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              {id === 'notifications' && unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-orange-600" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenCompose}
          aria-label="New post"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-blue-600"
        >
          <Plus className="h-5 w-5" />
        </button>
      </nav>
    </>
  );
};
