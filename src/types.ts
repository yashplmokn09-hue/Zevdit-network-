export type FeedSort = 'hot' | 'top' | 'new' | 'rising';
export type CommentSort = 'best' | 'top' | 'new' | 'controversial';
export type TopTimeRange = 'day' | 'week' | 'month' | 'all';
export type ActiveView = 'home' | 'explore' | 'notifications' | 'bookmarks' | 'profile';
export type ProfileTab = 'posts' | 'replies' | 'media' | 'interactive' | 'likes';

export interface UserProfile {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  website: string;
  avatarUrl: string;
  bannerUrl: string;
  verified: boolean;
  joinedLabel: string;
  followersCount: number;
  followingCount: number;
  karma: number;
}

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  alt: string;
  aspectRatio?: '16/9' | '4/3' | '1/1';
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollData {
  question: string;
  options: PollOption[];
  durationHours: number;
  endsAt: number;
  totalVotes: number;
}

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizData {
  question: string;
  options: QuizOption[];
  correctOptionId: string;
  explanation: string;
  attempts: number;
  correctCount: number;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorVerified: boolean;
  community: string;
  content: string;
  hashtags: string[];
  media: MediaItem[];
  poll: PollData | null;
  quiz: QuizData | null;
  upvotes: number;
  downvotes: number;
  commentCount: number;
  repostsCount: number;
  createdAt: number;
  isSeeded?: boolean;
  moderationStatus: 'approved' | 'removed';
}

export interface CommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorVerified: boolean;
  content: string;
  upvotes: number;
  downvotes: number;
  createdAt: number;
}

export interface CommentNode extends CommentItem {
  children: CommentNode[];
  depth: number;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  type: 'reply' | 'upvote' | 'follow' | 'mention' | 'moderation';
  actorName: string;
  actorHandle: string;
  actorAvatar: string;
  message: string;
  postId?: string;
  read: boolean;
  createdAt: number;
}

export interface ModerationResult {
  safe: boolean;
  flagged: boolean;
  category: 'safe' | 'sexual_content' | 'explicit_media' | 'nsfw_video' | 'harassment' | 'unknown';
  reason: string;
  confidence: number;
  engine: 'gemini' | 'policy-guard';
}
