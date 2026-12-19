# Medical Report Analyzer (Prototype)

An informational, plain-language web prototype that helps adults understand the printed terminology in their own medical reports. It is **not** a diagnostic tool, triage service, medication advisor, or replacement for a qualified healthcare professional.

## Features

- **Blood report workflow**: Upload PDF/JPG/PNG (max 10 MB), extract printed test rows with source page numbers and confidence levels, manually review/edit every row (missing fields flagged `"Not found"`), confirm flagged rows, and receive plain-language explanations, review flags, 3–5 questions to ask your doctor, emergency care guidance, printable/PDF view, and text export.
- **X-ray and ECG printed-text mode**: Displays the badge `"AI interpretation of images: not yet enabled."` Extracts and explains **only** printed measurements and written report text—never the X-ray image or ECG waveform. When no written report text is present, displays the exact fallback guidance asking the patient to consult their issuing doctor.
- **Prototype account & guest handling**: Sign in, create an account, or continue as a guest. User data (consent, saved reports, feedback) is namespaced in `localStorage` under `mra:{userId}:*` with a 30-minute inactivity warning timeout and full account/data deletion.
- **Admin review queue**: Toggleable `"Reviewer"` view listing reports flagged for low confidence or missing fields with a `"Mark reviewed"` action (prototype placeholder for clinician review).

## How to Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.
3. Build for production preview:
   ```bash
   npm run build
   ```

## Adding a Gemini API Key

Copy `.env.example` to `.env` and set your server-side key:

```env
GEMINI_API_KEY="your_real_gemini_api_key"
```

Restart the server after updating `.env`. The key is read **only** on the server (`server.ts`) and is never sent to the browser. This app uses the `gemini-helium` model via the `@google/genai` Interactions API (`ai.interactions.create`) with `store: false` so medical document inputs are not retained on the API server.

## Connecting Supabase (Optional Cloud Auth & Database Sync)

1. Open your **Supabase Dashboard → SQL Editor** and run the SQL in `supabase/schema.sql`. This creates `consent_records`, `reports`, and `feedback_entries` with strict Row Level Security (`auth.uid() = user_id`).
2. Add your Supabase project URL and publishable key to `.env` (or **Settings > Secrets** for deployed builds):
   ```env
   VITE_SUPABASE_URL="https://<your-project-id>.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
   ```
   Never put a `sb_secret_` or `service_role` key in client configuration; the app only accepts the public RLS-protected publishable key.
3. Restart the dev server. Signed-in accounts authenticate with Supabase Auth and automatically save consent records, reports, review status, and feedback to your Supabase tables. Guest mode and the one-click demo account stay local to the browser.

## What Mock Mode Does

When `GEMINI_API_KEY` is missing or left as the placeholder `"MY_GEMINI_API_KEY"`, the app automatically runs in **Mock Mode**:

- Displays a `"Demo sign-in. No real account is created."` notice on `/login` with a one-click demo account button (`demo@example.com`).
- Provides realistic sample extractions and plain-language explanations for **Blood Report**, **X-ray printed text**, **ECG printed text**, and an **ECG/X-ray no-written-text** sample so every flow and safeguard can be demonstrated end to end without an API key.
- Still validates file types (PDF/JPG/PNG) and file size (max 10 MB), enforces consent, masks patient identifiers by default, and enforces low-confidence row confirmation.

## Key Assumptions Made

1. **Server-side proxy for `GEMINI_API_KEY`**: To avoid exposing provider credentials in the browser bundle while supporting `GEMINI_API_KEY` from the environment, Gemini calls run through local Express routes (`/api/analyze/extract` and `/api/analyze/explain`) in `server.ts`. No backend database is used; all user data remains in browser `localStorage`.
2. **Account enumeration protection vs. demo sign-in**: Sign-in checks a local salted SHA-256 verifier (never storing plaintext passwords) and always returns `"Email or password is incorrect."` for both unknown emails and wrong passwords. To keep zero-friction demos working without a backend, `/login` offers a labeled one-click demo account and instant local account creation.
3. **Strict range comparison**: Status badges (`Within range` / `Outside range` / `Cannot determine`) evaluate numeric values strictly against the reference range printed on the report using common interval formats (`min - max`, `< X`, `<= X`, `> X`, `>= X`). Non-numeric or unprinted ranges always resolve to `Cannot determine`.
4. **Reviewer queue scope**: Because storage is local to the browser device, the prototype `"Reviewer"` queue lists flagged reports saved under the active local session.

## Production Steps Still Required Before Real Use

This repository is an **educational prototype only**. Before any real clinical, commercial, or public deployment, all of the following are required:

- **Secure server-side AI architecture**: Move AI orchestration behind a hardened, rate-limited, audited backend service with strict schema enforcement, prompt-injection defenses, and zero key exposure.
- **Real server-side authentication**: Replace local browser auth with a production identity provider (e.g., Supabase Auth, Auth0, or FastAPI auth service) using secure HttpOnly session cookies or short-lived tokens.
- **Password hashing**: Use industry-standard slow adaptive hashing (`Argon2id`, `scrypt`, or `bcrypt`) on the server.
- **MFA for reviewer accounts**: Enforce multi-factor authentication and role-based access control (RBAC) for all clinician/admin reviewer accounts.
- **Email verification**: Require verified email addresses before account activation.
- **Password reset by email**: Implement signed, single-use, time-limited password reset links delivered via email.
- **Encrypted storage**: Store uploaded files and extracted records encrypted at rest (AES-256/KMS) and in transit (TLS 1.3), with strict tenant isolation.
- **Clinician review workflow**: Establish qualified medical reviewer oversight, escalation procedures, and error monitoring.
- **Privacy notice reviewed by counsel**: Have healthcare/privacy legal counsel draft and approve the Terms of Use, Privacy Notice, and HIPAA/GDPR/regional notices.
- **Retention and deletion policy**: Implement documented, automated retention schedules and verifiable deletion across databases, backups, and subprocessors.
- **Regulatory advice**: Obtain qualified medical-device / digital-health regulatory guidance (e.g., FDA SaMD, CE/MDR, or applicable local laws) before real-world use.
