# IISER Connect — Social Networking & SPL Anonymous Dating App

An Android mobile application built with **React + TypeScript + Vite + Capacitor**, adapting the Discord-inspired messenger UI and communication components from `C:\NEXUS-iisert_final` into two **strictly isolated sandboxes**.

## Architecture: Two Independent Sandboxes

1. **Sandbox A — General Social / Messenger (`src/sandboxes/general/`)**
   - Individual DMs, Group messaging, and **IISER Global Community Chat**.
   - Real user profiles with display names, usernames, avatars, and IISER campus/department affiliation.
   - Voice, Video, and Group Call UI.
   - Storage namespace: `iiser_general_v1:`

2. **Sandbox B — SPL Anonymous Social & 18+ Dating (`src/sandboxes/spl/`)**
   - Completely isolated from General: separate data models, conversation IDs (`spl_conv_*`), storage namespace (`iiser_spl_v1:`), and UI state.
   - **Zero identity leakage**: no real names, no profile photos, no emails/phone numbers, and no General profile links.
   - Displays only the user's `splHandle` and optional `IISER Verified` tag.
   - 18+ adult verification gate for anonymous interest-based discovery, mutual-interest matching, and block/report controls.

## Messenger UI

The General messenger uses a shared Discord-inspired mobile theme for direct messages, group conversations, global chat, and server channels. Its design tokens are centralized in `src/styles/themes.css`; the mobile server rail is 72px wide, server icons are 48px, the navigation panel is capped at 240px, and the message composer respects device safe areas. Messages use 40px circular avatars, Inter typography, author grouping, and the shared reply preview/composer bar. Reply sending and synchronization remain backed by the existing Supabase Worker integration.

The SPL sandbox remains a separate experience with its own theme and anonymous identity model.

## Messenger loading and cache

`src/sandboxes/general/GeneralSandbox.tsx` coordinates the General messenger's initial DM/server index load and bounded background history warmup (three histories at a time). Conversation lists, server/channel metadata and each conversation's latest 30 messages are cached under a key scoped to the active user in WebView `localStorage`, so they can render immediately after the app or WebView restarts. A shared in-flight request map prevents a preload and a tap from fetching the same history simultaneously. Cache hits render immediately; index refresh and history reconciliation run in the background. Existing WebSocket `message.new` events update visible messages, previews and loaded history caches.

The Worker validates membership before every history read. DM and server history queries fetch 30 newest rows using the existing `(conversation_id, created_at DESC)` and `(channel_id, created_at DESC)` indexes, then batch-fetch the distinct sender profiles instead of joining profiles per message. Older-history pagination, scroll restoration and edit/delete/reaction events are not implemented in the current API and should not be considered complete. Cache entries are user-keyed; logout/account changes therefore cannot read another user's cache. Storage quota errors leave network loading available but may prevent cache writes.

## Authentication & Mock Data

Sign-in and registration are intentionally deferred. Mock data is used for both sandboxes, with clean integration points in `src/services/authBridge.ts` (`AuthIntegrationBridge`).

## Calling setup and current limits

The General DM call flow uses LiveKit for foreground media. Apply `supabase/migrations/0004_general_calls.sql` to the configured Supabase project before deploying the Worker. Configure the Worker secrets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `LIVEKIT_URL`; the LiveKit secret stays server side. The frontend only needs the existing `VITE_API_BASE_URL` and `VITE_SUPABASE_*` settings. Call buttons require a persisted DM conversation and authenticated profiles.

The Android manifest declares microphone, camera, and notification permission capabilities. The app requests media permissions from the browser media API when joining a call, but notification permission prompts and native call notifications are not wired yet. Background, locked-screen, and terminated-app incoming calls need an Android FCM project (`google-services.json`), push credentials and a native notification/call action implementation. No iOS project is present in this checkout. Calls have no durable call-history message integration yet. Run `npm run android:sync` after applying native changes.

The calling UI and LiveKit connection code compile, but actual audio/video, Android permission prompts, push delivery, and device/network recovery have not been verified on physical devices. This workspace has no `adb`, connected-device tooling, Android push credentials, or deployed migration/Worker access, so do not treat production calling as validated until those steps are completed.

## Opening & Running in Android Studio

1. Open **Android Studio** -> **Open** -> select `C:\dating app-fay's\android`.
2. Wait for **Gradle Sync** to finish.
3. Select an Android Emulator (or connect a physical Android phone with USB Debugging enabled).
4. Click **Run** (`Shift+F10`).

### Building & Installing an APK

```powershell
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

The debug APK is generated at:
`android\app\build\outputs\apk\debug\app-debug.apk`

Install on a connected device:
```powershell
adb install android\app\build\outputs\apk\debug\app-debug.apk
```
