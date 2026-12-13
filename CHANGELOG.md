# Changelog

## 2026-12-13 — Chat startup and history loading

- Added persistent, user scoped DM, server, and message caching so previous chats render immediately on app reopen and refresh quietly.
- Removed the heavy embedded message join from the DM index and fetch recent messages without the per row profile join that was timing out.
- Kept the entry loading screen focused on DM and server indexes while channel and DM histories warm in the background.

## 2026-12-10 — Calling foundation

- Replaced the local-only call mock with authenticated DM call creation, real-time invitations, accept/decline/end state changes, and a LiveKit media screen.
- Added server-side participant-scoped LiveKit token issuance and a Supabase migration for persistent call records.
- Added Android microphone, camera, and notification permission declarations and documented setup requirements and unverified device flows.
- Background/terminated-app push notifications, durable call history, iOS support, and real-device validation remain incomplete pending native push setup, deployment, and devices.

## 2026-12-10

- Aligned the General messenger with the Discord-inspired mobile design tokens and Inter typography.
- Standardized message, DM-list, profile, and reply avatars; added author grouping while keeping reply references visible.
- Tuned channel rows, server rail indicators, composer spacing, and safe-area handling for mobile screens.
- Preserved existing navigation, gestures, realtime messaging, and Supabase reply integration.
