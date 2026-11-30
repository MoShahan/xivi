# Xivi - Features

Full feature list for the current app, plus planned items for a later release.

← Back to [README](../README.md)

---

## Auth & accounts

- Register (slim form: first name, last name, email, password + confirm)
- Auto-login after register (lands on home)
- Log in / log out
- Password show/hide on auth forms
- Client + server password policy on register (8–24 chars; upper, lower, number, symbol)
- Single-character first/last names allowed (1–50 characters)
- Protected routes (`AuthProvider`); guests redirected to login
- Bearer **access JWT** (default expiry **1 day**) + **refresh JWT** (default **7 days**)
- Silent token refresh on API `401` (axios interceptor); logout if refresh fails
- Password hashes never returned to the client (`select: false` + strip on responses)
- Rate limiting on login / register / refresh / OAuth
- Consistent “Invalid credentials” login errors (no email enumeration)
- Optional OAuth sign-in: Google, GitHub, Discord (when configured in backend env)
- OAuth can link to an existing account with the same email

## Posts & feed

- Create text and/or image posts (emoji picker on the compose bar; image dropzone with preview)
- **@mentions** in post descriptions and comments: type `@` for a people picker (first/last name + avatar); inserted as `@First Last` profile links; mention notifications; blocked users cannot be tagged
- Home feed with author name, avatar, and relative time
- Infinite scroll on home feed and profile Posts tab (`?limit=&cursor=`)
- Live feed updates on Home (Everyone / Following), profile Posts, and `/post/[postId]`: poll every 60s while the tab is visible; a floating **new posts** button stays at the top of the screen when you have scrolled down (click to scroll up and load); new posts also insert if you scroll back to the top yourself; comments and author photos on visible posts merge in place; profile header photo refreshes silently
- Home feed tabs: **Everyone** and **Following** (you + friends + people you follow)
- Like / unlike posts (optimistic UI; rolls back on failure)
- View who liked a post (click like count → list with profiles)
- Save / unsave posts (bookmark on post cards)
- Own profile tabs: Posts / Saved / Liked / Commented; other profiles show Posts only
- Comment on posts (optimistic add + list with author; emoji picker on the comment box)
- Edit / delete **own** comments (⋮ menu; confirm on delete); edited comments show a muted **Edited** mark
- Like / unlike comments (optimistic; heart + count)
- View who liked a comment (click comment like count → list)
- Edit **own** posts (⋮ → Edit; text + replace/remove image); edited posts show a muted **Edited** mark next to the time
- Delete **own** posts (⋮ menu + confirm dialog)
- Single-post page at `/post/[postId]`
- Share menu (copy link, X, Facebook, LinkedIn, WhatsApp)
- Expandable post/comment text (“See more”)
- URLs in post/comment text are auto-linked (http/https/www) and open in a new tab
- Click a post photo to open a fullscreen lightbox (Escape, backdrop click, or close)

## Friends, follow & profiles

- **Friend requests** (send → accept / decline / cancel) - mutual friends only after accept
- Unfriend removes both sides
- **Follow / unfollow** (one-way) - see someone’s posts in **Following** without being friends; no auto-follow-back
- Friend-request inbox in the left rail (badge) + `/friend-requests` (Incoming / Outgoing)
- Friend-request activity also appears in the notifications bell
- Separate **Follow** and **Friend** actions on profiles and Add people (icon-only in dense lists)
- Profile header: clickable **friends / followers / following** counts → modal with tabs + infinite scroll (paginated APIs); privacy can hide counts (lock placeholder) or lists (**403**)
- **Block user** (mutual hide): reason (harassment, bullying, hate speech, offensive, spam, impersonation, fake account, don’t want to see them, or other with custom text); unfriends and unfollows both ways; hides posts, comments, profiles, discover, likers, and notifications; blocked person sees a generic 404. Own profile **Blocked** count to review and unblock. Block from another profile, a post ⋮ menu, or a comment ⋮ menu.
- **Find people** at `/people` (left rail / mobile drawer) with search + **infinite scroll**
- Own profile (`/profile`) and other profiles (`/profile/[userId]`)
- Edit own profile (name, location, occupation, avatar, social handles, avatar color, cover color)
- Solid color profile header (`coverColor`) and initials avatar color (`avatarColor`) when no photo
- Optional public social links (Facebook, X, LinkedIn, Instagram) - shown only when set
- Profile visit counter (`viewedProfile`) when another user loads your profile
- Join date on profiles and Find people / Add people rows (`Joined Mon YYYY`)
- Click name/avatar to open the correct profile
- User details widget on profile only (not on home)

## Notifications

- In-app notifications for likes, comments, mentions, friend requests / accepts, and admin post removals
- Slim top-bar bell with unread badge
- `/notifications` page with mark-read / mark-all-read

## News

- `/news` in the left rail - top headlines separate from the social feed
- GNews English general headlines (up to 10); server caches by UTC hour so free-tier quota stays low
- Image cards with title, source, time, and description; stories open on the original site
- Requires `GNEWS_API_KEY` on the backend (never exposed to the frontend)

## Messages

- 1:1 DMs at `/messages` (desktop two-pane; mobile list then thread)
- **Friends** inbox after an accepted friend request; **Other** inbox for follow-only or pending requests
- Start a chat from Messages (new chat search) or a **Message** button on profiles / people rows
- Live delivery via Socket.io on the API server (same JWT; no extra Socket.io account or secret)
- Typing indicator, online / last-seen in the thread header
- Ticks on your messages: clock (sending), single tick (saved), double tick (they opened the thread)
- Unread badge on the Messages rail item (not the notifications bell)
- Blocked pairs cannot message each other
- Feature flag `messaging` (admins always keep access)

## Settings

- `/settings` in the left app shell for every signed-in user
- **Privacy** (all signed-in users): per-control audience `Everyone` / `People who follow me` / `No one` for:
  - Friends / followers / following **counts** and **lists** (hidden counts show a lock placeholder on profiles)
  - Last seen & online (DMs / presence)
  - Who can message you (new conversations only; existing threads stay open)
  - Who can comment on your posts
  - Who can @mention you
- Owner always sees their own graph, presence, and can comment on their own posts
- `GET` / `PATCH` `/users/me/privacy`; enforced on profile DTOs, list endpoints, conversations, comments, mentions, and presence
- Admins also manage **Site settings / Features** (live toggles): create/edit/delete posts, images, emoji picker, comments, likes, share, notifications, profile edit/avatar, save, friend requests, follow, messaging
- Flags apply to **users only**; **admins always keep full capability**
- FE hides related controls when a flag is off; API rejects restricted writes with 403
- `GET /settings/features` (any auth user); `PATCH /settings/features` (admin only)

## Media & uploads

- Image uploads via **Multer (memory) → ImageKit**
- Image MIME whitelist (jpeg / png / gif / webp), **5 MB** size limit
- Server-generated unique filenames
- Avatars fall back to initials (user-chosen solid color) when no photo
- Clear toast when an image exceeds the size limit

## Admin

- Admins are normal users with `role: admin`
- Promotion from **`ADMIN_EMAILS`** in local `backend/.env` on password login only (not committed; not on register/OAuth signup)
- In-app admin section at `/admin` (own sidebar; Admin link in the main rail for admins only)
  - **Dashboard** - totals, open reports, hidden posts/comments, user-status pie, 14-day signup/post/report activity, reports by status/target/reason, moderation snapshot bar
  - **Users** - search/filter/sort (name or created date, asc/desc), open profile, deactivate / reactivate
  - **Posts** - search/sort (date, likes, comments), open post, **hide** (soft; recoverable)
  - **Media** - hub at `/admin/media` with Images gallery (post attachments); Video / GIF / Audio tabs stubbed until those uploads exist; hide/restore from preview
  - **Reports** - inbox for post / comment / user reports; dismiss, hide content, or deactivate
  - **Taken down** - admin-hidden posts & comments + deactivated users; restore / reactivate
- Frontend `/admin` layout redirects non-admins to `/home`; all `/admin/*` APIs require `requireAdmin`
- Members can **report** posts, comments, and profiles (reason required; reported person is not notified)
- Admin removal of someone else’s post/comment is a **soft-hide** (hidden from feeds; owner self-delete remains hard delete)
- When an admin hides another user’s post, that user gets an in-app `admin_post_delete` notification; hidden comments notify with `admin_comment_hide`
- Admins can deactivate / reactivate users (not self / not other admins)
- Deactivated users cannot authenticate
- Profile shows an **Admin** badge for admin accounts
- Do **not** put real admin emails or passwords in git

## UX & client architecture

- Light / dark mode (persisted; first visit follows system preference)
- Stone-first theme + Fraunces / Source Sans 3; Xivi logo + mark; favicon / apple-touch icon
- Split login/register layout with atmosphere images
- **Help & FAQ** (`/help`), **Coming soon** (`/coming-soon`), **Privacy** (`/privacy`), **Terms** (`/terms`)
- Authenticated **app shell**: left sidebar (Home, Messages, Find people, Friend requests, Groups, Events, Marketplace, News, Settings, Coming soon, Help, tutorial, theme; name/photo opens your profile; logout) + slim top bar (notifications bell); mobile hamburger drawer. Groups / Events / Marketplace are **Coming soon placeholders**; **News** is live. Notifications stay on the bell, not a second rail item.
- In-app **product tutorial** (`react-joyride`): rail **Show tutorial** (compose, Find people, notifications, profile); replayable; optional one-time auto-run
- Mobile nav drawer mirrors the left rail items
- Skeleton loaders for posts feed, profile header, likers / friends / followers / following lists, and friend-request inbox
- Toast / snackbar feedback for key actions (compact, centered)
- Formik + Yup validation with visible field errors
- Accessibility: skip-to-content, labeled controls, focus-visible rings, contrast
- Shared **axios** client + Bearer request interceptor
- Redux Toolkit for auth, posts, theme (redux-persist)
- TypeScript frontend (no `any` in `frontend/src`)
- npm workspaces monorepo (`frontend` + `backend`)

## API security & hygiene

- CORS allowlist via `FRONTEND_URL`
- Helmet security headers
- Central error handler (no stack traces to clients); Mongoose validation → clear 400 messages
- ObjectId validation on route params
- JWT identity for create post / like / comment / delete / friends (not body `userId` trust)
- Auth secrets and token lifetimes configurable via env

---

## Coming soon (future version)

These are **not** in the current release. Planned for a later update:

- Comment replies (one-level indent; see below) - @mentions already ship in posts and comments
- Hashtags on posts (see below)
- Multiple images per post, image compression, and soft-delete for **owner** self-delete
- Richer DMs (see below) - delivered ticks, images in chat, edit/delete, push alerts, group threads
- Groups - create/join communities with their own feed (sidebar placeholder)
- Events - time-bound hangouts, separate from Groups (sidebar placeholder)
- Marketplace - member buy/sell listings, not site ads (sidebar placeholder)
- Ads / sponsored content - not a sidebar tab; different from Marketplace
- GIF, audio, or other non-image post attachments

### @mentions (shipped)

- Available in **post descriptions and comments** (create + edit). Comment **replies** are still future (below).
- Typing `@` opens a people picker (network-first, then name search). Duplicate names are disambiguated by avatar.
- Choosing someone inserts `@First Last` (no separate username) and stores a validated `userId`.
- Posted mentions are profile links to `/profile/[userId]`. Mentioned people get an in-app `mention` notification.
- Server validates mention ids (active, not blocked, `@First Last` must appear in the text; max 10).

### Comment replies (design)

**Not in this release.**

**Replies - one indent only (not Reddit / Tumblr nesting)**

- A **top-level comment** sits flush with the comment list.
- A **reply** is indented once, slightly to the right of that comment.
- There is **no second indent**. A reply cannot have its own nested thread.
- Replying to a reply still creates a sibling at that same indent, stacked below.
- Mentions in reply composers will reuse the same `@` picker once replies ship.

Example:

```text
A   Comment
    B   Reply to A
    C   Reply to B (same indent as B, directly under B)
    D   Another reply to A (same indent as B and C)
```

So: comment A → children B, C, D in one column. Reply to C still lands under D as another child of A, not pushed further right.

### Hashtags on posts (design)

**Not in this release.** Scope is **post captions** - comments do not get searchable tags in this pass.

**Hashtags (Instagram / Facebook / LinkedIn style)**

- Typing `#` plus a word in a post (`#travel`, `#Food`) is stored as a tag.
- In the feed, that word is a hyperlink. Clicking it opens a page of posts that used the same tag (`/hashtag/travel`).
- `#Travel` and `#travel` are the same tag. The caption keeps the author’s casing; the link is case-insensitive.
- Tags are derived from the caption on create/edit. They are not a separate picker in v1.
- Mentions (`@name`) stay people; hashtags (`#topic`) stay topics.

### Richer DMs

**Not in this release.** 1:1 text chat already ships. These extras come later:

- **Delivered-to-device tick** - grey double tick when the other person’s client has the message, before they open the thread. Today: clock (sending), one tick (saved on the server), two ticks (they opened the chat).
- **Images in DMs** - photos, GIFs, or files in a thread. Chat is text-only now.
- **Edit / delete** - change or remove a sent message.
- **Push notifications** - a browser or phone alert when the tab is closed. Unread today is only the in-app Messages badge.
- **Group chats** - one thread with several people. Separate from the **Groups** community tab.

### Groups, Events, Marketplace

**Not in this release.** Each has a sidebar tab that explains the idea:

- **Groups** (`/groups`) - ongoing communities people can create and join.
- **Events** (`/events`) - one occasion with a date/time (meetup, birthday). Not a group.
- **Marketplace** (`/marketplace`) - person-to-person listings. **Not** sponsored ads.

**News** ships in this release (`/news`). **Ads / sponsored content** stay on this roadmap only (no member sidebar tab). **Notifications** stay on the existing bell / `/notifications` page.

---

See also: [Design roadmap](./DESIGN_ROADMAP.md) · [API overview](./API.md) · [Schema](./SCHEMA.md) · [ER diagram](./ERD.md) · [README](../README.md)
