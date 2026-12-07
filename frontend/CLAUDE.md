# CLAUDE.md — Hello Founder

Guidance for AI edits to this project.

## Architecture

- **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind + shadcn/ui.
  - Auth is handled exclusively via **Firebase Authentication (Google Sign-In only)** in `src/lib/firebase.ts` and `src/contexts/AuthContext.tsx`.
  - All data operations (users, clients, invoices) go through the **Express backend (`backend/`)** via `src/lib/api.ts`, which attaches the Firebase ID token (`Authorization: Bearer <token>`).
- **Backend (`backend/`)**: Express + `firebase-admin` (token verification) + `@supabase/supabase-js` (database).
  - Protected pages are wrapped in `ProtectedRoute` (`src/components/ProtectedRoute.tsx`).
  - Post-auth routes are defined in `src/lib/auth-routes.ts` (`DEFAULT_AUTHED_ROUTE` / `SIGNED_OUT_ROUTE`).
