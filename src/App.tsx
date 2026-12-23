import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
  getDoc,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Flame,
  TrendingUp,
  Clock,
  Award,
  Search,
  CheckCircle2,
  ShieldAlert,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  ActiveView,
  CommentItem,
  FeedSort,
  NotificationItem,
  Post,
  TopTimeRange,
  UserProfile,
} from './types';
import { auth, db, handleFirestoreError, OperationType, signOutUser } from './lib/firebase';
import { SEED_COMMENTS, SEED_NOTIFICATIONS, SEED_POSTS, SEED_USERS, TRENDING_TOPICS } from './data/seedData';
import { sortPosts } from './utils/ranking';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { RightRail } from './components/RightRail';
import { ComposeModal } from './components/ComposeModal';
import { PostCard } from './components/PostCard';
import { CommentThread } from './components/CommentThread';
import { ProfileView } from './components/ProfileView';
import { NotificationsView } from './components/NotificationsView';
import { AuthModal } from './components/AuthModal';
import { BrandMark } from './components/BrandMark';

const GUEST_USER: UserProfile = {
  uid: 'guest_viewer',
  handle: 'you',
  displayName: 'Zevdit Member',
  bio: 'Sign in with Google or Apple to personalize your profile and sync across devices.',
  location: 'Global',
  website: 'https://zevdit.network',
  avatarUrl: '',
  bannerUrl: '/src/assets/images/banner_zevdit_profile_1797986082250.jpg',
  verified: false,
  joinedLabel: 'Joined today',
  followersCount: 12,
  followingCount: 3,
};

function ZevditApp() {
  const [darkMode, setDarkMode] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedProfileHandle, setSelectedProfileHandle] = useState<string | null>(null);
  const [feedSort, setFeedSort] = useState<FeedSort>('hot');
  const [topRange, setTopRange] = useState<TopTimeRange>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  const openAuthModal = (mode: 'signin' | 'signup' = 'signin', reason: string | null = null) => {
    setAuthModalMode(mode);
    setAuthPromptReason(reason);
    setAuthModalOpen(true);
  };

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profiles, setProfiles] = useState<UserProfile[]>(SEED_USERS);
  const [myProfile, setMyProfile] = useState<UserProfile>(GUEST_USER);

  const [posts, setPosts] = useState<Post[]>(SEED_POSTS);
  const [comments, setComments] = useState<CommentItem[]>(SEED_COMMENTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(SEED_NOTIFICATIONS);

  const [postVotes, setPostVotes] = useState<Record<string, 'up' | 'down' | null>>({});
  const [commentVotes, setCommentVotes] = useState<Record<string, 'up' | 'down' | null>>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [followedHandles, setFollowedHandles] = useState<string[]>(['mayachen']);
  const [pollChoices, setPollChoices] = useState<Record<string, string>>({});
  const [quizChoices, setQuizChoices] = useState<Record<string, string>>({});

  const [toast, setToast] = useState<{ kind: 'info' | 'safety'; text: string } | null>(null);

  const showToast = (text: string, kind: 'info' | 'safety' = 'info') => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4200);
  };

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Listen to Firebase Auth state & hydrate user profile (PII isolated)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setMyProfile(GUEST_USER);
        return;
      }

      const defaultHandle =
        (user.email?.split('@')[0] ?? user.displayName ?? 'member')
          .replace(/[^a-zA-Z0-9_]/g, '')
          .slice(0, 24)
          .toLowerCase() || `user_${user.uid.slice(0, 6)}`;

      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          setMyProfile({
            uid: user.uid,
            handle: String(data.handle || defaultHandle),
            displayName: String(data.displayName || user.displayName || 'Zevdit Member'),
            bio: String(data.bio || ''),
            location: String(data.location || ''),
            website: String(data.website || ''),
            avatarUrl: String(data.avatarUrl || user.photoURL || ''),
            bannerUrl: String(
              data.bannerUrl || '/src/assets/images/banner_zevdit_profile_1797986082250.jpg',
            ),
            verified: Boolean(data.verified),
            joinedLabel: String(data.joinedLabel || 'Joined 2026'),
            followersCount: Number(data.followersCount || 0),
            followingCount: Number(data.followingCount || 0),
          });
        } else {
          const fresh: UserProfile = {
            uid: user.uid,
            handle: defaultHandle,
            displayName: user.displayName || 'Zevdit Member',
            bio: 'Exploring Zevdit Network.',
            location: '',
            website: '',
            avatarUrl: user.photoURL || '',
            bannerUrl: '/src/assets/images/banner_zevdit_profile_1797986082250.jpg',
            verified: false,
            joinedLabel: `Joined ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`,
            followersCount: 0,
            followingCount: 0,
          };
          setMyProfile(fresh);
          if (user.emailVerified) {
            await setDoc(userRef, {
              uid: fresh.uid,
              handle: fresh.handle,
              displayName: fresh.displayName,
              bio: fresh.bio,
              location: fresh.location,
              website: fresh.website,
              avatarUrl: fresh.avatarUrl,
              bannerUrl: fresh.bannerUrl,
              verified: false,
              joinedLabel: fresh.joinedLabel,
              followersCount: 0,
              followingCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            if (user.email) {
              await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
                uid: user.uid,
                email: user.email,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        console.warn('Profile sync skipped:', err);
      }
    });
    return unsub;
  }, []);

  // Subscribe to approved Firestore posts (merged with seed posts so feed is always lively)
  useEffect(() => {
    if (!authReady) return;
    const path = 'posts';
    const q = query(
      collection(db, path),
      where('moderationStatus', '==', 'approved'),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const remotePosts: Post[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const ts = d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now();
          return {
            id: docSnap.id,
            authorId: String(d.authorId || ''),
            authorName: String(d.authorName || 'Member'),
            authorHandle: String(d.authorHandle || 'member'),
            authorAvatar: String(d.authorAvatar || ''),
            authorVerified: Boolean(d.authorVerified),
            community: String(d.community || 'general'),
            content: String(d.content || ''),
            hashtags: Array.isArray(d.hashtags) ? d.hashtags : [],
            media: Array.isArray(d.media) ? d.media : [],
            poll: d.poll ?? null,
            quiz: d.quiz ?? null,
            upvotes: Number(d.upvotes || 0),
            downvotes: Number(d.downvotes || 0),
            commentCount: Number(d.commentCount || 0),
            repostsCount: Number(d.repostsCount || 0),
            createdAt: ts,
            moderationStatus: 'approved',
          };
        });
        setPosts((prev) => {
          const localOnly = prev.filter(
            (p) => !remotePosts.some((rp) => rp.id === p.id) && (p.isSeeded || !firebaseUser),
          );
          return [...remotePosts, ...localOnly];
        });
      },
      (error) => {
        console.warn('Posts listener note:', error.message);
      },
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Real-time notifications listener for authenticated users
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const q = query(
      collection(db, 'users', uid, 'notifications'),
      where('recipientUid', '==', uid),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const live: NotificationItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recipientUid: String(data.recipientUid),
            type: data.type,
            actorName: String(data.actorName || 'Zevdit'),
            actorHandle: String(data.actorHandle || 'zevdit'),
            actorAvatar: String(data.actorAvatar || ''),
            message: String(data.message || ''),
            postId: data.postId ? String(data.postId) : undefined,
            read: Boolean(data.read),
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });
        if (live.length > 0) {
          setNotifications((prev) => {
            const seen = new Set(live.map((n) => n.id));
            return [...live, ...prev.filter((n) => !seen.has(n.id))].sort(
              (a, b) => b.createdAt - a.createdAt,
            );
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/notifications`);
      },
    );
    return unsub;
  }, [authReady, firebaseUser?.uid]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const rankedPosts = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    const filtered = queryLower
      ? posts.filter(
          (p) =>
            p.content.toLowerCase().includes(queryLower) ||
            p.authorName.toLowerCase().includes(queryLower) ||
            p.authorHandle.toLowerCase().includes(queryLower) ||
            p.community.toLowerCase().includes(queryLower) ||
            p.hashtags.some((t) => t.toLowerCase().includes(queryLower)),
        )
      : posts;
    return sortPosts(filtered, feedSort, Date.now(), topRange);
  }, [posts, searchQuery, feedSort, topRange]);

  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedPostId) ?? null,
    [posts, selectedPostId],
  );

  const activeProfile = useMemo(() => {
    if (!selectedProfileHandle || selectedProfileHandle === myProfile.handle) {
      return myProfile;
    }
    return profiles.find((u) => u.handle === selectedProfileHandle) ?? myProfile;
  }, [selectedProfileHandle, myProfile, profiles]);

  const handleNavigate = (view: ActiveView) => {
    setActiveView(view);
    setSelectedPostId(null);
    if (view === 'profile') {
      setSelectedProfileHandle(myProfile.handle);
    }
  };

  const handleOpenProfile = (handle: string) => {
    setSelectedPostId(null);
    setSelectedProfileHandle(handle);
    setActiveView('profile');
  };

  const handleSelectTopic = (tag: string) => {
    setSearchQuery(tag);
    setSelectedPostId(null);
    setActiveView('home');
  };

  const pushLocalNotification = (notif: Omit<NotificationItem, 'id' | 'recipientUid' | 'createdAt' | 'read'>) => {
    const newItem: NotificationItem = {
      ...notif,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recipientUid: myProfile.uid,
      read: false,
      createdAt: Date.now(),
    };
    setNotifications((prev) => [newItem, ...prev]);

    if (firebaseUser?.emailVerified) {
      void setDoc(doc(db, 'users', firebaseUser.uid, 'notifications', newItem.id), {
        recipientUid: firebaseUser.uid,
        type: newItem.type,
        actorName: newItem.actorName,
        actorHandle: newItem.actorHandle,
        actorAvatar: newItem.actorAvatar,
        message: newItem.message,
        ...(newItem.postId ? { postId: newItem.postId } : {}),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handlePublishPost = async (newPost: Post) => {
    if (!firebaseUser) {
      openAuthModal('signup', 'Create an account or sign in to publish posts on Zevdit Network.');
      return;
    }
    setPosts((prev) => [newPost, ...prev]);
    setPostVotes((prev) => ({ ...prev, [newPost.id]: 'up' }));
    setFeedSort('new');
    setSelectedPostId(null);
    setActiveView('home');
    showToast('Post passed safety screening and is live.');

    if (firebaseUser?.emailVerified) {
      try {
        const persistedMedia = newPost.media.filter((m) => !m.url.startsWith('blob:'));
        await setDoc(doc(db, 'posts', newPost.id), {
          authorId: firebaseUser.uid,
          authorName: myProfile.displayName,
          authorHandle: myProfile.handle,
          authorAvatar: myProfile.avatarUrl,
          authorVerified: myProfile.verified,
          community: newPost.community,
          content: newPost.content,
          hashtags: newPost.hashtags,
          media: persistedMedia,
          poll: newPost.poll,
          quiz: newPost.quiz,
          upvotes: newPost.upvotes,
          downvotes: newPost.downvotes,
          commentCount: 0,
          repostsCount: 0,
          moderationStatus: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `posts/${newPost.id}`);
      }
    }
  };

  const handleBlockedContent = (reason: string) => {
    pushLocalNotification({
      type: 'moderation',
      actorName: 'Zevdit Safety',
      actorHandle: 'zevdit',
      actorAvatar: '',
      message: reason,
    });
    showToast('Explicit content automatically removed.', 'safety');
  };

  const handleVotePost = (postId: string, dir: 'up' | 'down') => {
    const prevVote = postVotes[postId] ?? null;
    const nextVote = prevVote === dir ? null : dir;
    setPostVotes((prev) => ({ ...prev, [postId]: nextVote }));

    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        let upvotes = post.upvotes;
        let downvotes = post.downvotes;
        if (prevVote === 'up') upvotes = Math.max(0, upvotes - 1);
        if (prevVote === 'down') downvotes = Math.max(0, downvotes - 1);
        if (nextVote === 'up') upvotes += 1;
        if (nextVote === 'down') downvotes += 1;

        if (firebaseUser?.emailVerified && !post.isSeeded) {
          void updateDoc(doc(db, 'posts', postId), {
            upvotes,
            downvotes,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return { ...post, upvotes, downvotes };
      }),
    );
  };

  const handleVoteComment = (commentId: string, dir: 'up' | 'down') => {
    const prevVote = commentVotes[commentId] ?? null;
    const nextVote = prevVote === dir ? null : dir;
    setCommentVotes((prev) => ({ ...prev, [commentId]: nextVote }));

    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        let upvotes = c.upvotes;
        let downvotes = c.downvotes;
        if (prevVote === 'up') upvotes = Math.max(0, upvotes - 1);
        if (prevVote === 'down') downvotes = Math.max(0, downvotes - 1);
        if (nextVote === 'up') upvotes += 1;
        if (nextVote === 'down') downvotes += 1;
        return { ...c, upvotes, downvotes };
      }),
    );
  };

  const handleAddComment = async (postId: string, parentId: string | null, content: string) => {
    if (!firebaseUser) {
      openAuthModal('signup', 'Create an account or sign in to reply in threads.');
      return;
    }
    const newComment: CommentItem = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      postId,
      parentId,
      authorId: myProfile.uid,
      authorName: myProfile.displayName,
      authorHandle: myProfile.handle,
      authorAvatar: myProfile.avatarUrl,
      authorVerified: myProfile.verified,
      content,
      upvotes: 1,
      downvotes: 0,
      createdAt: Date.now(),
    };
    setComments((prev) => [...prev, newComment]);
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p)),
    );
    pushLocalNotification({
      type: 'reply',
      actorName: myProfile.displayName,
      actorHandle: myProfile.handle,
      actorAvatar: myProfile.avatarUrl,
      message: `Your reply was added to the thread: "${content.slice(0, 72)}"`,
      postId,
    });
    showToast('Reply posted.');

    if (firebaseUser?.emailVerified) {
      const targetPost = posts.find((p) => p.id === postId);
      if (targetPost && !targetPost.isSeeded) {
        await setDoc(doc(db, 'posts', postId, 'comments', newComment.id), {
          postId,
          parentId,
          authorId: firebaseUser.uid,
          authorName: myProfile.displayName,
          authorHandle: myProfile.handle,
          authorAvatar: myProfile.avatarUrl,
          authorVerified: myProfile.verified,
          content,
          upvotes: 1,
          downvotes: 0,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  };

  const handleVotePoll = (postId: string, optionId: string) => {
    const previousChoice = pollChoices[postId];
    if (previousChoice === optionId) return;

    setPollChoices((prev) => ({ ...prev, [postId]: optionId }));
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || !post.poll) return post;
        const options = post.poll.options.map((o) => {
          if (o.id === optionId) return { ...o, votes: o.votes + 1 };
          if (o.id === previousChoice) return { ...o, votes: Math.max(0, o.votes - 1) };
          return o;
        });
        const totalVotes = options.reduce((acc, o) => acc + o.votes, 0);
        return { ...post, poll: { ...post.poll, options, totalVotes } };
      }),
    );
  };

  const handleAnswerQuiz = (postId: string, optionId: string) => {
    if (quizChoices[postId]) return;
    setQuizChoices((prev) => ({ ...prev, [postId]: optionId }));
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || !post.quiz) return post;
        const isCorrect = optionId === post.quiz.correctOptionId;
        return {
          ...post,
          quiz: {
            ...post.quiz,
            attempts: post.quiz.attempts + 1,
            correctCount: post.quiz.correctCount + (isCorrect ? 1 : 0),
          },
        };
      }),
    );
  };

  const handleBookmark = (postId: string) => {
    setBookmarks((prev) => {
      const exists = prev.includes(postId);
      showToast(exists ? 'Removed from bookmarks.' : 'Saved to bookmarks.');
      if (firebaseUser?.emailVerified) {
        const ref = doc(db, 'users', firebaseUser.uid, 'bookmarks', postId);
        if (exists) {
          void deleteDoc(ref).catch(() => {});
        } else {
          void setDoc(ref, {
            userId: firebaseUser.uid,
            postId,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
      return exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
    });
  };

  const handleRepost = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, repostsCount: p.repostsCount + 1 } : p)),
    );
    showToast('Reposted to your followers.');
  };

  const handleShare = (postId: string) => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(postId)}`;
    void navigator.clipboard?.writeText(shareUrl).catch(() => {});
    showToast('Post link copied.');
  };

  const handleReport = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    pushLocalNotification({
      type: 'moderation',
      actorName: 'Zevdit Safety',
      actorHandle: 'zevdit',
      actorAvatar: '',
      message: `Report queued for @${target.authorHandle}'s post. Automated review is active.`,
      postId,
    });
    showToast('Report submitted to Zevdit Safety.');
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    if (selectedPostId === postId) setSelectedPostId(null);
    if (firebaseUser?.emailVerified) {
      void deleteDoc(doc(db, 'posts', postId)).catch(() => {});
    }
    showToast('Post deleted.');
  };

  const handleToggleFollow = (handle: string) => {
    setFollowedHandles((prev) => {
      const following = prev.includes(handle);
      setProfiles((all) =>
        all.map((u) =>
          u.handle === handle
            ? { ...u, followersCount: Math.max(0, u.followersCount + (following ? -1 : 1)) }
            : u,
        ),
      );
      setMyProfile((me) => ({
        ...me,
        followingCount: Math.max(0, me.followingCount + (following ? -1 : 1)),
      }));
      if (!following) {
        pushLocalNotification({
          type: 'follow',
          actorName: 'Zevdit Network',
          actorHandle: handle,
          actorAvatar: '',
          message: `You are now following @${handle}.`,
        });
      }
      return following ? prev.filter((h) => h !== handle) : [...prev, handle];
    });
  };

  const handleUpdateProfile = async (
    updates: Partial<Pick<UserProfile, 'displayName' | 'handle' | 'bio' | 'location' | 'website'>>,
  ) => {
    setMyProfile((prev) => ({ ...prev, ...updates }));
    if (updates.handle) setSelectedProfileHandle(updates.handle);
    showToast('Profile updated.');
    if (firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Profile update remote warning:', err);
      }
    }
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (firebaseUser?.emailVerified) {
      for (const n of notifications) {
        if (!n.read) {
          void updateDoc(doc(db, 'users', firebaseUser.uid, 'notifications', n.id), {
            read: true,
          }).catch(() => {});
        }
      }
    }
  };

  const renderFeedTabs = () => (
    <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
      <div className="flex items-center justify-between px-4 py-2.5 md:hidden">
        <div className="flex items-center gap-2">
          <BrandMark className="h-7 w-7" />
          <span className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Zevdit Network
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 dark:text-zinc-300"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {!firebaseUser && (
            <button
              type="button"
              onClick={() => openAuthModal('signin', null)}
              className="rounded-full bg-zinc-950 px-3 py-1 text-xs font-semibold text-white dark:bg-white dark:text-zinc-950"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Reddit ranking tabs: Hot / Top / New / Rising */}
      <div className="flex items-center" role="tablist" aria-label="Feed ranking algorithm">
        {([
          { id: 'hot', label: 'Hot', icon: Flame },
          { id: 'top', label: 'Top', icon: Award },
          { id: 'new', label: 'New', icon: Clock },
          { id: 'rising', label: 'Rising', icon: TrendingUp },
        ] as { id: FeedSort; label: string; icon: React.ComponentType<{ className?: string }> }[]).map(
          ({ id, label, icon: Icon }) => {
            const active = feedSort === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFeedSort(id)}
                className={`relative flex flex-1 items-center justify-center gap-1.5 py-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900/50 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {active && (
                  <span className="absolute right-4 bottom-0 left-4 h-0.5 bg-blue-600 dark:bg-blue-400" />
                )}
              </button>
            );
          },
        )}
      </div>

      {feedSort === 'top' && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-100 px-3 py-1.5 text-xs dark:border-zinc-900">
          <span className="shrink-0 text-zinc-500 dark:text-zinc-400">Range:</span>
          {(['day', 'week', 'month', 'all'] as TopTimeRange[]).map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setTopRange(range)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 font-medium capitalize transition-colors ${
                topRange === range
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {range === 'all' ? 'All time' : `Past ${range}`}
            </button>
          ))}
        </div>
      )}

      {searchQuery && (
        <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2 text-xs dark:border-zinc-900">
          <span className="text-zinc-600 dark:text-zinc-400">
            Filtering by <strong className="text-zinc-950 dark:text-white">{searchQuery}</strong>
          </span>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-zinc-950 dark:bg-[#0B0D10] dark:text-zinc-100">
      <div className="mx-auto flex max-w-[1320px] justify-center">
        <Sidebar
          activeView={activeView}
          unreadNotifications={unreadNotifications}
          currentUser={myProfile}
          isAuthenticated={Boolean(firebaseUser)}
          darkMode={darkMode}
          onNavigate={handleNavigate}
          onOpenCompose={() => {
            if (!firebaseUser) {
              openAuthModal('signup', 'Create an account or sign in to post on Zevdit Network.');
              return;
            }
            setComposeOpen(true);
          }}
          onToggleTheme={() => setDarkMode((prev) => !prev)}
          onOpenAuth={() => openAuthModal('signin', null)}
          onSignOut={() => {
            void signOutUser().then(() => showToast('Signed out.'));
          }}
        />

        {/* Center primary column */}
        <main className="min-h-screen w-full max-w-[660px] flex-1 border-r border-zinc-200 pb-20 md:pb-8 dark:border-zinc-800">
          {selectedPost ? (
            <div>
              <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
                <button
                  type="button"
                  onClick={() => setSelectedPostId(null)}
                  aria-label="Back to feed"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Thread
                </h1>
              </div>

              <PostCard
                post={selectedPost}
                userVote={postVotes[selectedPost.id] ?? null}
                bookmarked={bookmarks.includes(selectedPost.id)}
                pollChoice={pollChoices[selectedPost.id] ?? null}
                quizChoice={quizChoices[selectedPost.id] ?? null}
                isOwnPost={selectedPost.authorId === myProfile.uid}
                expanded
                onVote={handleVotePost}
                onBookmark={handleBookmark}
                onShare={handleShare}
                onRepost={handleRepost}
                onReport={handleReport}
                onDelete={handleDeletePost}
                onVotePoll={handleVotePoll}
                onAnswerQuiz={handleAnswerQuiz}
                onOpenPost={() => {}}
                onOpenProfile={handleOpenProfile}
                onClickHashtag={handleSelectTopic}
              />

              <CommentThread
                postId={selectedPost.id}
                comments={comments.filter((c) => c.postId === selectedPost.id)}
                currentUser={myProfile}
                isAuthenticated={Boolean(firebaseUser)}
                commentVotes={commentVotes}
                onVoteComment={handleVoteComment}
                onAddComment={handleAddComment}
                onOpenProfile={handleOpenProfile}
                onBlocked={(reason) => handleBlockedContent(reason)}
                onRequireAuth={() =>
                  openAuthModal('signup', 'Create an account or sign in to reply in threads.')
                }
              />
            </div>
          ) : activeView === 'profile' ? (
            <ProfileView
              profile={activeProfile}
              isOwnProfile={activeProfile.uid === myProfile.uid}
              isFollowing={followedHandles.includes(activeProfile.handle)}
              posts={posts.filter(
                (p) =>
                  p.authorHandle === activeProfile.handle || p.authorId === activeProfile.uid,
              )}
              likedPosts={posts.filter((p) => postVotes[p.id] === 'up')}
              userComments={comments.filter(
                (c) =>
                  c.authorHandle === activeProfile.handle || c.authorId === activeProfile.uid,
              )}
              postVotes={postVotes}
              bookmarks={bookmarks}
              pollChoices={pollChoices}
              quizChoices={quizChoices}
              onBack={() => handleNavigate('home')}
              onToggleFollow={handleToggleFollow}
              onUpdateProfile={handleUpdateProfile}
              onVote={handleVotePost}
              onBookmark={handleBookmark}
              onShare={handleShare}
              onRepost={handleRepost}
              onReport={handleReport}
              onDelete={handleDeletePost}
              onVotePoll={handleVotePoll}
              onAnswerQuiz={handleAnswerQuiz}
              onOpenPost={(id) => setSelectedPostId(id)}
              onOpenProfile={handleOpenProfile}
              onClickHashtag={handleSelectTopic}
            />
          ) : activeView === 'notifications' ? (
            <NotificationsView
              notifications={notifications}
              onMarkAllRead={handleMarkAllRead}
              onSelectNotification={(notif) => {
                setNotifications((prev) =>
                  prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)),
                );
                if (notif.postId) setSelectedPostId(notif.postId);
              }}
            />
          ) : activeView === 'bookmarks' ? (
            <div>
              <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
                <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Bookmarks
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Posts you saved for later
                </p>
              </div>
              {bookmarks.length === 0 ? (
                <div className="px-6 py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  No bookmarks yet. Tap the bookmark icon on any post to keep it here.
                </div>
              ) : (
                posts
                  .filter((p) => bookmarks.includes(p.id))
                  .map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      userVote={postVotes[post.id] ?? null}
                      bookmarked
                      pollChoice={pollChoices[post.id] ?? null}
                      quizChoice={quizChoices[post.id] ?? null}
                      isOwnPost={post.authorId === myProfile.uid}
                      onVote={handleVotePost}
                      onBookmark={handleBookmark}
                      onShare={handleShare}
                      onRepost={handleRepost}
                      onReport={handleReport}
                      onDelete={handleDeletePost}
                      onVotePoll={handleVotePoll}
                      onAnswerQuiz={handleAnswerQuiz}
                      onOpenPost={(id) => setSelectedPostId(id)}
                      onOpenProfile={handleOpenProfile}
                      onClickHashtag={handleSelectTopic}
                    />
                  ))
              )}
            </div>
          ) : activeView === 'explore' ? (
            <div>
              <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0D10]/90">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topics, people, or keywords…"
                    className="w-full rounded-full border border-zinc-200 bg-zinc-50 py-2 pr-4 pl-10 text-sm text-zinc-950 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </div>

              <section className="border-b border-zinc-200 dark:border-zinc-800">
                <h2 className="px-4 pt-4 pb-2 font-display text-sm font-bold text-zinc-950 dark:text-white">
                  Trending topics
                </h2>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
                  {TRENDING_TOPICS.map((topic) => (
                    <button
                      key={topic.tag}
                      type="button"
                      onClick={() => handleSelectTopic(topic.tag)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                    >
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {topic.category}
                        </p>
                        <p className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                          {topic.tag}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                        {topic.postsCount}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <div>
                {rankedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    userVote={postVotes[post.id] ?? null}
                    bookmarked={bookmarks.includes(post.id)}
                    pollChoice={pollChoices[post.id] ?? null}
                    quizChoice={quizChoices[post.id] ?? null}
                    isOwnPost={post.authorId === myProfile.uid}
                    onVote={handleVotePost}
                    onBookmark={handleBookmark}
                    onShare={handleShare}
                    onRepost={handleRepost}
                    onReport={handleReport}
                    onDelete={handleDeletePost}
                    onVotePoll={handleVotePoll}
                    onAnswerQuiz={handleAnswerQuiz}
                    onOpenPost={(id) => setSelectedPostId(id)}
                    onOpenProfile={handleOpenProfile}
                    onClickHashtag={handleSelectTopic}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div>
              {renderFeedTabs()}
              <ComposeModal
                open
                inline
                currentUser={myProfile}
                isAuthenticated={Boolean(firebaseUser)}
                onPublish={handlePublishPost}
                onBlocked={(reason) => handleBlockedContent(reason)}
                onRequireAuth={() =>
                  openAuthModal('signup', 'Create an account or sign in to post on Zevdit Network.')
                }
              />
              {rankedPosts.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    No posts match your search.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-3 rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white dark:bg-blue-600"
                  >
                    Reset search
                  </button>
                </div>
              ) : (
                rankedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    userVote={postVotes[post.id] ?? null}
                    bookmarked={bookmarks.includes(post.id)}
                    pollChoice={pollChoices[post.id] ?? null}
                    quizChoice={quizChoices[post.id] ?? null}
                    isOwnPost={post.authorId === myProfile.uid}
                    onVote={handleVotePost}
                    onBookmark={handleBookmark}
                    onShare={handleShare}
                    onRepost={handleRepost}
                    onReport={handleReport}
                    onDelete={handleDeletePost}
                    onVotePoll={handleVotePoll}
                    onAnswerQuiz={handleAnswerQuiz}
                    onOpenPost={(id) => setSelectedPostId(id)}
                    onOpenProfile={handleOpenProfile}
                    onClickHashtag={handleSelectTopic}
                  />
                ))
              )}
            </div>
          )}
        </main>

        <RightRail
          searchQuery={searchQuery}
          suggestedUsers={profiles}
          followedHandles={followedHandles}
          onSearchChange={setSearchQuery}
          onSelectTopic={handleSelectTopic}
          onToggleFollow={handleToggleFollow}
          onOpenProfile={handleOpenProfile}
          onOpenAuth={() => openAuthModal('signin', null)}
          isAuthenticated={Boolean(firebaseUser)}
        />
      </div>

      {/* Compose modal */}
      <ComposeModal
        open={composeOpen}
        currentUser={myProfile}
        isAuthenticated={Boolean(firebaseUser)}
        onClose={() => setComposeOpen(false)}
        onPublish={handlePublishPost}
        onBlocked={(reason) => handleBlockedContent(reason)}
        onRequireAuth={() => {
          setComposeOpen(false);
          openAuthModal('signup', 'Create an account or sign in to post on Zevdit Network.');
        }}
      />

      {/* Sign in / Sign up modal */}
      <AuthModal
        open={authModalOpen}
        mode={authModalMode}
        promptReason={authPromptReason}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthPromptReason(null);
        }}
        onSuccess={() => {
          setAuthPromptReason(null);
          showToast('Signed in to Zevdit Network.');
        }}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-50 flex max-w-sm -translate-x-1/2 items-center gap-2.5 border px-4 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap md:bottom-6 ${
            toast.kind === 'safety'
              ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100'
              : 'border-zinc-200 bg-zinc-950 text-white dark:border-zinc-700 dark:bg-white dark:text-zinc-950'
          }`}
        >
          {toast.kind === 'safety' ? (
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ZevditApp />
    </ErrorBoundary>
  );
}
