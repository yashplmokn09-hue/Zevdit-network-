import React, { useState } from 'react';
import {
  ArrowBigUp,
  MessageSquare,
  UserPlus,
  ShieldAlert,
  AtSign,
  CheckCheck,
} from 'lucide-react';
import type { NotificationItem } from '../types';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../utils/ranking';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: NotificationItem) => void;
}

type FilterType = 'all' | 'reply' | 'upvote' | 'moderation';

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');

  const filtered =
    filter === 'all' ? notifications : notifications.filter((n) => n.type === filter);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const renderIcon = (type: NotificationItem['type']) => {
    if (type === 'upvote') return <ArrowBigUp className="h-5 w-5 text-orange-600 dark:text-orange-400" fill="currentColor" />;
    if (type === 'reply') return <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
    if (type === 'follow') return <UserPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    if (type === 'moderation') return <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />;
    return <AtSign className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />;
  };

  return (
    <div>
      <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
              Notifications
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        <div className="flex border-t border-zinc-200 dark:border-zinc-800">
          {([
            { id: 'all', label: 'All' },
            { id: 'reply', label: 'Replies' },
            { id: 'upvote', label: 'Votes' },
            { id: 'moderation', label: 'Safety' },
          ] as { id: FilterType; label: string }[]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`relative flex-1 py-2.5 text-center text-sm font-semibold whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-500 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-900/40'
              }`}
            >
              {tab.label}
              {filter === tab.id && (
                <span className="absolute right-6 bottom-0 left-6 h-0.5 bg-blue-600 dark:bg-blue-400" />
              )}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No notifications in this view yet.
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {filtered.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => onSelectNotification(notif)}
              className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/40 ${
                notif.read ? '' : 'bg-blue-50/40 dark:bg-blue-950/20'
              }`}
            >
              <div className="mt-1 flex w-6 shrink-0 justify-center">
                {renderIcon(notif.type)}
              </div>
              <Avatar src={notif.actorAvatar} name={notif.actorName} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-display font-bold text-zinc-950 dark:text-white">
                    {notif.actorName}
                  </span>
                  <span>@{notif.actorHandle}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {formatRelativeTime(notif.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {notif.message}
                </p>
              </div>
              {!notif.read && (
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
