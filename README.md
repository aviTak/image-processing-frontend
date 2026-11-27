# Photo upload: frontend

React 19 + TypeScript + Vite + Apollo Client 4. Talks to `image-processing-backend` (GraphQL).

**Live demo:** https://photocheck.up.railway.app

## What it does

- Pick or drag-and-drop photos. **Client-side checks before anything is sent:** extension, size, and the real
  format from the file's first bytes (JPG / PNG / HEIC; Chrome reports an empty MIME type for `.heic`, so the type
  string is never trusted).
- Direct-to-storage upload (presigned POST) via `XMLHttpRequest`, three at a time, with per-file progress
  (only XHR exposes upload progress).
- Real-time status: Apollo polls (1.5 s) **only while something is in flight**; an idle page makes no requests.
- Three phases like the reference UI: uploading → "Checking your photos…" (blurred previews) → **Accepted** /
  **Some photos didn't meet our guidelines** with a labelled reason + tooltip per photo, delete, and retry for failed checks.
- Survives reload: the anonymous PhotoSet token lives in `localStorage` and state is restored from the server.

## State management

React hooks only. `useUploader` owns the browser-only phases (validating, transferring), `useSession` owns the
token, `useToasts` owns notifications, and server state comes from one Apollo query (`PhotoSetState`).
`buildCards()` (pure, unit-tested) merges local items with server images so a photo never duplicates or jumps
while it moves from "uploading" to "verified". Browser-only states are kept separate from the server's `ImageStatus`.

## Types

Rejection reasons and statuses are **generated from the backend schema**
(`npm run gen:types` → `src/gql/schema-types.ts`), never re-declared by hand. `REASON_COPY` is keyed by the generated
type, so a new backend reason is a compile error until its copy is written. (graphql-codegen's CLI could not be
installed here because of an unresolvable `@babel/generator` dependency, so this is a small script instead.)

## Run

```bash
cp .env.example .env.local     # VITE_API_URL=http://localhost:4000/graphql
npm install
npm run dev                    # http://localhost:5173  (backend must be running; bucket CORS must allow this origin)
npm test                       # 11 unit tests
npm run build                  # type-check + production build
```

## Deploy (Railway)

`VITE_API_URL` is a **build-time** variable: set it to `https://<api-domain>/graphql` before building. Build command
`npm run build`, start command `npm start` (serves `dist/` with `vite preview`). Then add the web origin to the API's
`CORS_ORIGINS` and run `npm run cors` in the backend so the bucket accepts browser uploads from it.

## Accessibility

Keyboard-operable dropzone and collapsible sections (`aria-expanded`), tooltips on focus as well as hover, live
regions for toasts and slot counts, `role=progressbar`, reduced-motion support, dark mode.
