# Changelog

All notable changes to Xivi are documented in this file.

Dates are **commit dates** (when the work landed in git), not necessarily the exact production deploy moment. Prefer grouping by user-visible feature rather than every commit.

Format inspired by [Keep a Changelog](https://keepachangelog.com/).

---

## [Unreleased]

---

## 2026-11-30

### Added

- User **privacy settings** (`/settings`): audience controls for friend/follower/following counts and lists, last seen & online, who can message you, and who can comment on your posts
- User **reporting** for posts and comments (reason presets + custom text)
- Admin **reports** queue, soft-hide / restore for posts and comments, and **Taken down** management
- Admin **media** hub (`/admin/media`) with image listing and stubs for video / GIF / audio
- Notifications when an admin hides a user’s comment

### Changed

- Admin post moderation prefers soft-hide over hard delete where applicable
- Coming Soon / FEATURES docs updated to match shipped moderation and privacy work

---

## 2026-11-29

### Added

- Admin **dashboard** with summary metrics and charts (users, posts, reports, moderation snapshots)
- Admin **Users** and **Posts** management pages (pagination, sorting, moderation actions)
- Admin notification when a post is removed by moderation

---

## 2026-11-26

### Added

- **@mentions** in posts and comments (people picker, profile links, mention notifications; blocked users cannot be tagged)
- Auto-**linkification** of `http` / `https` / `www` URLs in post and comment text

### Changed

- Auth / rate-limiting hardening and dependency updates alongside mentions work

---

## 2026-11-25

### Added

- **News** feed at `/news` (GNews English headlines, server-side hourly cache, article cards)

---

## 2026-10-30

### Added

- Fullscreen **image lightbox** for post photos
- Cursor-based feed **pagination** / infinite scroll improvements
- **Live feed** updates with a floating “new posts” button and auto-reveal at top of feed
- **Block user** (mutual hide, reasons, unblock from own profile Blocked count)
- **Hashtags** on posts with UI support
- Real-time **1:1 messaging** via Socket.io (Friends / Other inboxes, typing, presence, delivery ticks)

---

## 2026-10-29

### Added

- Vercel deployment success/failure notification workflow (Discord / Telegram / GitHub comment fallback)

---

## 2026-10-25

### Added

- Edited timestamps for post and comment edits
- Shared notification actor avatar rendering
- Broader image-upload validation and accessibility polish (focus, aria labels, shared styles)

### Changed

- Profile edit flow in UserWidget streamlined
- Help FAQ structure refactored

---

## 2026-10-20

### Added

- Unified **AppShell** navigation (settings, help, coming soon, roadmap stubs for groups / events / marketplace / news)
- **Coming Soon** page for planned product areas
- Live feed updates (initial implementation; later refined on 2026-10-30)
- Emoji picker on comments / edit flows
- Husky + lint-staged pre-commit linting; consolidated CI workflow
- Production / live app links documented (`xivi.vercel.app`, Render API)

### Changed

- Merged full **revamp** to `main` (PR #1)
- Admin promotion documented via env / role management (seed-admins script removed)
- Branding and FAQ / product-tour copy aligned with AppShell

### Security

- Refresh-token rotation and write rate limiting improved during late revamp hardening

---

## 2026-10-19

### Added

- In-app **product tour** (react-joyride)
- Docs suite: API, FEATURES, SCHEMA, ERD, design roadmap
- Paginated friends / followers / following lists and relationship counts
- Cursor pagination for **Find people** / discover
- Join date on profiles and people rows
- Skeleton loaders across major loading states
- Site **feature flags** API and UI gating
- Character limits (grapheme-aware) for posts and comments

### Changed

- Registration name validation (trim, length rules, clearer errors)

---

## 2026-10-18

### Changed

- Centralized image upload validation (size / type); max image size **5MB**

---

## 2026-10-17

### Added

- Friend **requests** and one-way **follow** / unfollow
- Early **admin** role management and moderation hooks
- Backend test framework structure

### Changed

- Project renamed from **MockBook** to **Xivi**
- Admin seeding / demos tightened for security (no hardcoded demo admin emails)

---

## 2026-10-16

### Added

- **ImageKit** image uploads
- Comments with author details; like / unlike comments; view likers
- Edit / delete own comments and posts; save / unsave posts
- Profile tabs (posts and related collections)
- Single-post page and share menu
- **Notifications** (likes, comments, friend activity) + notifications page
- **OAuth** sign-in (Google, GitHub, Discord) when configured
- Home feed **Everyone** / **Following** tabs
- Help, Privacy, and Terms pages
- Toast feedback for common actions
- Customizable avatar / cover colors
- JWT **refresh** tokens and stronger password validation
- CORS and friend-management API improvements

---

## 2026-10-15

### Added

- Modernization baseline: ESLint / Prettier, CI workflows, agent instructions
- Shared **axios** API client + `NEXT_PUBLIC_API_URL`
- Theme and auth Redux state; typed frontend models
- Auth redirect / protected-route handling

### Changed

- Stack and tooling upgraded to support the revamp
- Registration / login validation and safer user response shaping (no password hashes)

---

## 2023-09-20

### Added

- Initial learning-project baseline: early frontend and backend social networking functionality
