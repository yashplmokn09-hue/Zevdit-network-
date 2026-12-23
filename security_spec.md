# Zevdit Network Security Specification

## 1. Data Invariants
1. Public user profiles (`/users/{userId}`) NEVER store `email` or private PII; PII lives strictly inside `/users/{userId}/private/info` readable only by the owner.
2. Posts (`/posts/{postId}`) can only be created with `moderationStatus == 'approved'`, `authorId == request.auth.uid`, verified email, bounded strings/arrays, and server `request.time`.
3. Non-authors cannot edit post text, media, or `authorId`; they may only perform scoped engagement updates (`upvotes`, `downvotes`, `commentCount`, `repostsCount`, `poll`, `quiz`, `updatedAt`) when signed in and verified.
4. Comments (`/posts/{postId}/comments/{commentId}`) must reference an existing parent post, match `authorId == request.auth.uid`, and lock `postId`, `authorId`, and `createdAt` as immutable.
5. Notifications (`/users/{userId}/notifications/{notificationId}`) are readable and listable strictly by the recipient owner (`resource.data.recipientUid == request.auth.uid`).
6. Bookmarks and follows are private to the owning user (`isOwner(userId)`).
7. Document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to 128 chars.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Spoofed authorId on post create (`authorId: "other-user"`).
2. Shadow field injection on post create (`isAdmin: true`).
3. Unverified email creating a post (`email_verified: false`).
4. Cross-user PII read (`/users/victim/private/info`).
5. Cross-user notification list scraping (`/users/victim/notifications`).
6. Forged client timestamp on post create (`createdAt: "1999-01-01"`).
7. Orphaned comment targeting nonexistent postId.
8. Oversized ID poisoning (`postId` length 500).
9. Oversized content string (`content` length 5000).
10. Non-author mutating post `content` or `moderationStatus`.
11. Unbounded hashtag array injection (`hashtags` length 50).
12. Deleting another user's post or comment.
