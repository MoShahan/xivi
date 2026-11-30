# Xivi - API overview

Express REST API used by the Next.js frontend. Auth (except register, login, refresh, and OAuth start/callback) expects:

```http
Authorization: Bearer <accessToken>
```

← Back to [README](../README.md) · [Features](./FEATURES.md)

---

## Endpoints

| Method   | Path                                           | Purpose                                                                                                                                                                                         |
| -------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/auth/register`                               | Create account; returns user + access + refresh tokens                                                                                                                                          |
| `POST`   | `/auth/login`                                  | Log in; returns user + access + refresh tokens                                                                                                                                                  |
| `POST`   | `/auth/refresh`                                | Rotate refresh: exchange valid refresh for a new access + refresh pair                                                                                                                          |
| `POST`   | `/auth/logout`                                 | Revoke refresh session(s) (Bearer access; body may include `refreshToken`). Access JWT stays valid until `exp` (default `15m`)                                                                  |
| `GET`    | `/auth/me`                                     | Current user (Bearer)                                                                                                                                                                           |
| `GET`    | `/auth/providers`                              | Configured OAuth providers                                                                                                                                                                      |
| `GET`    | `/auth/:provider`                              | Start OAuth (`google` \| `github` \| `discord`)                                                                                                                                                 |
| `GET`    | `/auth/:provider/callback`                     | OAuth callback → redirect to FE with tokens in URL fragment                                                                                                                                     |
| `GET`    | `/notifications`                               | Notifications page (`?limit=&cursor=` → `{ notifications, nextCursor, hasMore }`)                                                                                                               |
| `GET`    | `/notifications/unread-count`                  | Unread notification count                                                                                                                                                                       |
| `PATCH`  | `/notifications/read-all`                      | Mark all notifications read                                                                                                                                                                     |
| `PATCH`  | `/notifications/:id/read`                      | Mark one notification read                                                                                                                                                                      |
| `GET`    | `/news`                                        | Top headlines (`{ hourKey, fetchedAt, articles }` - GNews, UTC-hour Mongo cache; requires `GNEWS_API_KEY`)                                                                                      |
| `GET`    | `/users/discover`                              | Recent users or search (`?q=&limit=&cursor=` → `{ users, nextCursor, hasMore }`; excludes self; includes `relationship`)                                                                        |
| `GET`    | `/users/mention-suggest`                       | `@` mention picker (`?q=&limit=`; default 8, max 15; network-first then name search; excludes self/blocked; no email)                                                                            |
| `PATCH`  | `/users/me`                                    | Update own profile (multipart optional `picture` → ImageKit; `avatarColor` / `coverColor` allowlisted hex)                                                                                      |
| `GET`    | `/users/me/privacy`                            | Own privacy audiences (`everyone` \| `followers` \| `only_me` for graph counts/lists, lastSeen, whoCanMessage/Comment/Mention)                                                                  |
| `PATCH`  | `/users/me/privacy`                            | Partial update of privacy fields → `{ privacy }`                                                                                                                                                |
| `GET`    | `/users/me/friend-requests`                    | Pending requests (`?box=incoming\|outgoing`)                                                                                                                                                    |
| `GET`    | `/users/me/friend-requests/count`              | Incoming pending count                                                                                                                                                                          |
| `POST`   | `/users/me/friend-requests/:requestId/accept`  | Accept → mutual friends                                                                                                                                                                         |
| `POST`   | `/users/me/friend-requests/:requestId/decline` | Decline                                                                                                                                                                                         |
| `DELETE` | `/users/me/friend-requests/:requestId`         | Cancel own outgoing request                                                                                                                                                                     |
| `DELETE` | `/users/me/friends/:friendId`                  | Unfriend (mutual remove)                                                                                                                                                                        |
| `GET`    | `/users/me/following`                          | People I follow (`?cursor=&limit=` → `{ users, nextCursor, hasMore, total }`)                                                                                                                   |
| `GET`    | `/users/me/blocks`                             | People I blocked (`?cursor=&limit=` → `{ users, nextCursor, hasMore, total }` + `reason` / `customReason` / `blockedAt`)                                                                        |
| `POST`   | `/users/:id/block`                             | Block (`{ reason, customReason? }`); severs friends/follows; **201** `{ block, blockedUser }`                                                                                                   |
| `DELETE` | `/users/:id/block`                             | Unblock                                                                                                                                                                                         |
| `POST`   | `/users/:id/friend-requests`                   | Send friend request                                                                                                                                                                             |
| `POST`   | `/users/:id/follow`                            | Follow                                                                                                                                                                                          |
| `DELETE` | `/users/:id/follow`                            | Unfollow                                                                                                                                                                                        |
| `POST`   | `/users/:id/deactivate`                        | Admin: soft-deactivate user                                                                                                                                                                     |
| `POST`   | `/users/:id/reactivate`                        | Admin: reactivate user                                                                                                                                                                          |
| `GET`    | `/users/:id/relationship`                      | Viewer relationship flags + `permissions` (canMessage, canComment, canSee*List/Count, canSeeLastSeen, canMention). **404** if they blocked you                                                  |
| `GET`    | `/users/:id`                                   | Get a user (no password). Counts may be `null` with `*CountHidden: true` per privacy. Friend/following ids omitted for non-self. Own profile includes `privacy`. Blocked-by-me / blocked-you as before |
| `GET`    | `/users/:id/friends`                           | Friends list (`?cursor=&limit=`, default 20, max 30) → `{ users, nextCursor, hasMore, total }` + `relationship` per row; **403** `PRIVACY_RESTRICTED` if list hidden                             |
| `GET`    | `/users/:id/following`                         | People `:id` follows (same pagination shape; privacy-gated)                                                                                                                                     |
| `GET`    | `/users/:id/followers`                         | People who follow `:id` (same pagination shape; privacy-gated)                                                                                                                                  |
| `POST`   | `/posts`                                       | Create a post (multipart optional `picture` → ImageKit; optional `mentionedUserIds` JSON array); `{ post }` with `mentions`                                                                     |
| `GET`    | `/posts`                                       | Home feed (`?scope=all\|friends&limit=&cursor=&since=`; `cursor` = older than ISO `createdAt`; `since` = newer than; `since` wins if both set; `friends` = me ∪ friends ∪ following)            |
| `GET`    | `/posts/saved`                                 | Saved posts (paginated `{ posts, nextCursor, hasMore }`)                                                                                                                                        |
| `GET`    | `/posts/liked`                                 | Liked posts (paginated `{ posts, nextCursor, hasMore }`)                                                                                                                                        |
| `GET`    | `/posts/commented`                             | Commented posts (paginated envelope)                                                                                                                                                            |
| `GET`    | `/posts/:userId/posts`                         | One user’s posts (same `cursor` / `since` pagination as the feed)                                                                                                                               |
| `GET`    | `/posts/:postId`                               | Single post                                                                                                                                                                                     |
| `PUT`    | `/posts/:postId/save`                          | Save/bookmark a post (idempotent)                                                                                                                                                               |
| `DELETE` | `/posts/:postId/save`                          | Unsave a post                                                                                                                                                                                   |
| `PATCH`  | `/posts/:postId`                               | Edit own post (multipart optional `picture`, `removeImage`, `mentionedUserIds`)                                                                                                                 |
| `GET`    | `/posts/:postId/likes`                         | Users who liked the post (`?page=&limit=`, default 20, max 50)                                                                                                                                  |
| `PATCH`  | `/posts/:postId/like`                          | Like or unlike                                                                                                                                                                                  |
| `POST`   | `/posts/:postId/comments`                      | Add a comment (`{ text, mentionedUserIds? }`)                                                                                                                                                   |
| `PATCH`  | `/posts/:postId/comments/:commentId`           | Edit own comment (`{ text, mentionedUserIds? }`)                                                                                                                                                |
| `DELETE` | `/posts/:postId/comments/:commentId`           | Owner: hard-delete comment. Admin on someone else’s comment: soft-hide (`{ hidden: true }`)                                                                                                     |
| `GET`    | `/posts/:postId/comments/:commentId/likes`     | Users who liked a comment (`?page=&limit=`)                                                                                                                                                     |
| `PATCH`  | `/posts/:postId/comments/:commentId/like`      | Like or unlike a comment                                                                                                                                                                        |
| `DELETE` | `/posts/:postId`                               | Owner: hard-delete post. Admin on someone else’s post: soft-hide (`{ hidden: true }`)                                                                                                           |
| `POST`   | `/reports`                                     | Create report (`{ targetType: post\|comment\|user, postId?, commentId?, userId?, reason, customReason? }`) → **201** `{ report }` or **409** if already open                                    |
| `GET`    | `/conversations`                               | Inbox (`?box=friends\|requests&limit=&cursor=` → `{ conversations, nextCursor, hasMore }`)                                                                                                      |
| `GET`    | `/conversations/unread-count`                  | Unread conversation count (Messages rail badge)                                                                                                                                                 |
| `POST`   | `/conversations`                               | Find-or-create 1:1 thread (`{ recipientId, text? }`)                                                                                                                                            |
| `GET`    | `/conversations/:id`                           | Thread header + other user + presence                                                                                                                                                           |
| `GET`    | `/conversations/:id/messages`                  | Messages newest-first (`?limit=&cursor=`)                                                                                                                                                       |
| `POST`   | `/conversations/:id/messages`                  | Send `{ text }` (max 2000) then socket `message`                                                                                                                                                |
| `PATCH`  | `/conversations/:id/read`                      | Mark thread read for the caller; socket `read`                                                                                                                                                  |
| `GET`    | `/settings/features`                           | Site feature flags (auth; defaults all `true`)                                                                                                                                                  |
| `PATCH`  | `/settings/features`                           | Admin: merge partial `{ features: { postsCreate: false, … } }`                                                                                                                                  |
| `GET`    | `/admin/summary`                               | Admin: dashboard totals + charts (`reportsOpen`, `postsHidden`, `commentsHidden`, `reportsByStatus`, `reportsByTargetType`, `reportsByReason`, 14-day `activity` with users/posts/reports)      |
| `GET`    | `/admin/users`                                 | Admin: user list (`?q=&status=all\|active\|deactivated\|admin&sort=createdAt\|name&order=asc\|desc&page=&limit=` → `{ users, page, hasMore, sort, order }`; includes `email`)                     |
| `GET`    | `/admin/posts`                                 | Admin: visible posts (`?q=&sort=createdAt\|likes\|comments&order=asc\|desc&page=&limit=`; excludes admin-hidden)                                                                                 |
| `GET`    | `/admin/media`                                 | Admin: media gallery (`?kind=image\|video\|gif\|audio&status=visible\|hidden\|all&page=&limit=` → `{ items, kind, status, page, hasMore }`). Only `kind=image` returns rows today (non-empty `Post.url`); other kinds return an empty page until those uploads exist. |
| `GET`    | `/admin/reports`                               | Admin: report inbox (`?status=open\|actioned\|dismissed\|all&targetType=&reason=&q=&page=&limit=`)                                                                                               |
| `GET`    | `/admin/reports/:id`                           | Admin: report detail + live target snapshot                                                                                                                                                     |
| `PATCH`  | `/admin/reports/:id`                           | Admin: resolve (`{ action: dismiss\|hide_post\|hide_comment\|deactivate_user, moderatorNote? }`); closes related open reports on same target                                                    |
| `GET`    | `/admin/taken-down/posts`                      | Admin: soft-hidden posts                                                                                                                                                                        |
| `GET`    | `/admin/taken-down/comments`                   | Admin: soft-hidden comments                                                                                                                                                                     |
| `POST`   | `/admin/posts/:postId/restore`                 | Admin: restore a hidden post                                                                                                                                                                    |
| `POST`   | `/admin/posts/:postId/comments/:commentId/restore` | Admin: restore a hidden comment                                                                                                                                                             |

### Feature flags

Flags apply to **`role: user` only** - admins always bypass. When a write is blocked the API returns **403** `{ error: "This feature is currently disabled" }`. See [FEATURES.md](./FEATURES.md) for the catalog and UI behavior.

### Realtime (Socket.io)

The API process also serves Socket.io on the same HTTP server (no extra host or API key). The browser connects to `NEXT_PUBLIC_API_URL` with `auth.token` = access JWT. Hosting must allow WebSocket upgrades. Events: `join` / `leave` / `typing` (client); `message` / `read` / `presence` / `typing` (server). Messages are always saved over REST first. Client `join` / `typing` events are lightly rate-limited per socket.

Heavy authenticated list GETs (feed, discover, messages, notifications, people lists) use a per-user read rate limiter (~300 / 15 min). Auth and write/create routes have separate limiters.

---

## Uploads

Post and avatar images are uploaded to **ImageKit** (Multer memory → ImageKit). MongoDB stores the returned HTTPS URL (e.g. on `Post.url` / user `picturePath`). Configure `IMAGEKIT_*` in `backend/.env` (see `backend/.env.example`). Max image size: **5 MB**; allowed types: jpeg, png, gif, webp.

**Residual:** ImageKit URLs are public CDN links; possession of the URL bypasses app auth for viewing the file.

---

## Security notes

- Access JWT default lifetime is **15m** (`ACCESS_TOKEN_EXPIRES`). Logout revokes refresh sessions only; a stolen access token works until `exp`.
- Profiles / posts / friend graphs are readable by any authenticated user (subject to blocks).
- Tokens live in the browser (localStorage via Redux Persist); XSS remains the main session-theft risk. See [README Auth note](../README.md#auth-note).

---

## Related

- [Features](./FEATURES.md)
- [Database schema](./SCHEMA.md)
- [ER diagram](./ERD.md)
- [README](../README.md) (setup, env, scripts)
