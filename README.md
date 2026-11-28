<!-- coderabbit-ai-generated:v1 -->

# XAMO AI — Zaeem’s launch guide

XAMO AI is a responsive chat application built with Next.js, React, TypeScript, Gemini, and Supabase. Creator: **Zaeem**.

## What is ready

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:fd3f40891712c539c9a0a4c7d3aa27300ddea95c85ce78f60942088c4f72c7d1 -->

- <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:6188818f5b1939d79da00e9159146086f64fa36f5a20bfb09a2b842e8de2ee3a -->

Dark chat workspace, conversation search and deletion, local history, preferences, export, file analysis, and streamed replies using the fast response setting.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->
- Sign-in, sign-up, Google sign-in, email verification instructions, forgot-password and password-update screens, wired to Supabase when configured.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:d8d7b49295fce91004ec833bf4217bc4664ea5b5126181744c6c9f8db18dc76a -->

- Gemini chat and Coding Agent mode use the configured model. Coding Agent can draft code, explain bugs, and suggest tests; it does not run code or verify generated answers.
- Keyless live web search returns current sources and excerpts. With a connected AI model and an eligible session, the answer can synthesize those sources.
- Zaeem’s Google account can review new chats and download original files from Google, email, and guest users, delete sign-in accounts, and suspend email addresses.
- Browser speech input and read-aloud are available where supported. Speech services may process audio remotely. The model can detect language or use a selected language preference.

Without a Gemini key, ordinary chats use a labeled preview, while Web search can still retrieve live sources. Users’ chat lists stay on their own devices and do not sync. With the admin migration installed, new prompts and completed replies are also kept on the server. Original uploads stay in the private storage bucket; Gemini’s analysis copy or inspection report still expires within 48 hours. Previously local chats and expired uploads are not backfilled.

<!-- /coderabbit-ai-generated:v1 -->

## A realistic zero-cost target

Aim for a useful, limited beta in 10 days. Free services can support an initial experiment within their current quotas; they cannot guarantee unlimited public AI. Do not enable paid billing to chase a zero-cost goal. Check eligibility, quotas, and terms in each provider dashboard before activating a service. A `vercel.app` address avoids buying a custom domain. Email delivery to public users may require an SMTP service and verified sending domain, so test that before advertising public registration.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:6adb69051036664ed1308a8add208a7bb5cd973585d0beeab746c2428ecb8b30 -->

Full Gemini feature parity, perfect speech in every language, and a secure Jarvis-style device assistant are beyond this beta. Image and video generation are excluded. <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:1e8581d16a977a5c9d0e8a7dc47c4943c24ba2e56e0caf43b6a450cbf0048ae7 -->

Real-time voice conversations, cross-device history, advanced moderation, admin audit logs, and device automation are future work.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:8cb5307e3d43838ce7f098492c3289cc816f77cccb530d276f7bb44ec1900004 -->

## File analysis and response speed

Use **+** beside the message box, choose one file, wait for **Ready**, and send your question. A file can also be sent without a typed question. Follow-up questions retain available files from the conversation context.

| File type | Analysis supplied to Gemini |
| --- | --- |
| PNG, JPEG, WebP, HEIC/HEIF | Original image for visual analysis |
| GIF, BMP, AVIF, SVG supported by the browser | Converted PNG; animated images use one frame |
| PDF | Original PDF for text and page-image analysis, subject to the model's page/context limits |
| Common video/audio (including MP4, MOV, WebM, MP3, WAV) | Original media; wait for provider processing |
| Text, code, CSV, JSON, configuration files | Text report; large files use explicitly labeled beginning/end excerpts |
| ZIP, DOCX, XLSX, PPTX, EPUB and other ZIP containers | Bounded text extraction and file listing; embedded visuals/layout are omitted |
| APK | Static file list and available manifest text/strings; compiled code is not decompiled or executed |
| Other binaries/proprietary formats | File size, header and sampled printable strings; this is limited inspection, not full format understanding |

- Maximum original file size **100 MB**, or **50 MB for PDF**. Unsupported encodings, encrypted/damaged archives, model context/page limits and provider quotas can prevent analysis. Split large files or export to a supported format when needed. No universal decoder or unlimited file support is claimed.
- <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:757d1bb9ce3823e2cdd8e5d68a53eb2077c6d2edc618ea356a8921e8e4af657d -->

Small uploads use the server relay (at most 2 MB per request). When Gemini requires 8 MB chunks, larger files upload directly to a temporary Gemini session for a server-reserved random file name. The project API key stays on the server; completion rechecks file ownership, size and MIME type before issuing a usable reference. Processing status is polled separately, including for long videos.

<!-- /coderabbit-ai-generated:v1 --> Cancellation stops further work; Gemini automatically deletes uploaded files within 48 hours. Reattach expired files or files uploaded under a different account/session.
- <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:df53fc22c2ed861aeb6d4712e581750c5577c6e03e11ca7e6cd343607e2158ef -->

Each upload start and AI request consumes one unit of the configured daily quota, including failed attempts. If an admin selects Unlimited, XAMO skips its daily request cap for everyone; Gemini provider quotas and billing still apply. Uploads use the existing server-only Gemini key and account/guest authorization. The chosen Gemini model must support the media being analyzed.

<!-- /coderabbit-ai-generated:v1 -->
- Extraction runs in a browser worker. Archives are bounded to 1,000 listed entries, 60 selected text entries, 1 MB per entry and 2 MB total expanded text. <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:4624a9d07957e21ad38bfc961c10d4fd472e30f8e807a4a7a434244da9d1f719 -->

Extracted body text is capped at 200,000 characters, plus the bounded file listing; omitted sections are identified.

<!-- /coderabbit-ai-generated:v1 --> Programs and APKs are never run, and static inspection cannot certify software safety.
- <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:df226a466e5c32d58b65064809636bdc9fa2a792151e6eee11b39c4344b1682d -->

All replies use the fast reasoning setting for known Gemini 2.5/3 model families; other models use their defaults. Answers stream as they are generated; **Stop** cancels generation and preserves clearly labeled partial text. Provider processing time can still vary, especially for complex questions and files.

<!-- /coderabbit-ai-generated:v1 -->

## Day 1 — Open the project in VS Code

<!-- /coderabbit-ai-generated:v1 -->

1. Install VS Code, Git, and a maintained Node.js version supported by Next.js. This project was checked with Node 24 and npm 11.
2. In VS Code, open **Terminal → New Terminal**.
3. Clone your repository and open it:

```bash
git clone https://github.com/xamoxm366-code/XAMO-AI.git
cd XAMO-AI
code .
```

4. If the new files are on the coding-task branch, select `coderabbit/build-xamo-ai-assistant/c906b6e4` in VS Code’s branch picker.
5. In the project terminal, run:

```bash
npm ci
```

6. Copy `.env.example` to `.env.local` in the project root. On macOS/Linux use `cp .env.example .env.local`; in PowerShell use `Copy-Item .env.example .env.local`. You can also copy and rename it in VS Code.
7. Start the app:

```bash
npm run dev
```

8. Open `http://localhost:3000`. Try a starter card, send a message, save preferences, and search your history. No accounts or API keys are needed for the sample preview.

## Day 2 — Personalize and understand the files

- `src/components/workspace.tsx`: chat workspace, account screens, settings, and admin UI.
- `src/app/globals.css`: colors, typography, layout, and responsive styles.
- `src/app/api/chat/route.ts`: validation, verified-user checks, daily quotas, and provider requests.
- `src/app/api/admin/route.ts`: server authorization and admin controls.
- `src/lib/server.ts`: trusted Supabase user checks and server-only admin allowlist.
- `supabase/schema.sql`: settings and quota storage.
- `.env.local`: private local configuration. Never commit this file or paste secrets into chat.

The browser receives only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. All other keys stay on the server. Never rename the Gemini key or service-role key to start with `NEXT_PUBLIC_`.

## Day 3 — Create Supabase storage and email accounts

1. Open [Supabase](https://supabase.com/dashboard) and create a project using the free plan if available for your account. Save the database password privately.
2. In project settings, find the API URL and anonymous/public key. Add their values to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
3. Find the server service-role key in the API key settings. Add it to `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. This privileged key must never appear in browser code, logs, or GitHub.
4. Open **SQL Editor → New query**. Paste the contents of `supabase/schema.sql` and run it once. The two tables use row-level security and deny browser roles direct access. Only the server can consume quotas or change controls.
5. Under **Authentication → Providers → Email**, enable email/password and **Confirm email**. Set a password minimum of at least 8 characters.
6. Under **Authentication → URL Configuration**, use `http://localhost:3000` as the local Site URL and add that exact URL to the allowed redirects.
7. Inspect Supabase’s current email restrictions. Configure an SMTP provider for delivery to public users if required. A successful sign-up request is not evidence that email delivery is ready.
8. Restart `npm run dev` after editing environment variables.

## Day 4 — Connect real AI

1. Open [Google AI Studio](https://aistudio.google.com/) and create a Gemini API key for an eligible project. Check the current free quota and regional availability.
2. Put the key in `GEMINI_API_KEY` in `.env.local`.
3. `GEMINI_MODEL` defaults to `gemini-3.1-flash-lite`, a model listed in Google’s documentation when this guide was written. Select a currently available text model eligible for your intended plan; availability and quotas change.
4. Keep `ALLOW_GUEST_AI=false`. Live AI will require a verified account; guest visitors can explore the interface. Before the AI key is connected, guests receive sample replies.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:1c8fc04b60049e3078accbee7f78564d302c30fe63bccdd1881e3744d8b6380b -->

5. Web search is enabled by default without a search key. Set `ENABLE_WEB_SEARCH=false` to turn it off.

<!-- /coderabbit-ai-generated:v1 -->
6. Restart the app. Sign up, verify your email, sign in, and ask a question. A real model answer does not carry the preview label.
7. Check the provider’s usage dashboard. The default app limit is 30 requests per user per UTC day. The app also has input and output limits; provider-side quotas remain essential. Provider attempts, including failed attempts, count toward the app’s limit.

The AI will refuse to run if durable quota storage is missing. Do not remove that check to make a setup error disappear.

## Day 5 — Connect Google sign-in

1. Open [Google Cloud Console](https://console.cloud.google.com/), choose your project, and configure the OAuth consent screen. Add your app name, support email, and required test users while in testing mode.
2. Create an OAuth client of type **Web application**.
3. In **Supabase → Authentication → Providers → Google**, copy the callback URL. It normally looks like `https://YOUR_PROJECT.supabase.co/auth/v1/callback`.
4. Add that exact callback URL as an authorized redirect URI on the Google OAuth client.
5. Add `http://localhost:3000` to the authorized JavaScript origins where required.
6. Copy the Google client ID and secret into the Google provider settings in Supabase and enable the provider. These values do not belong in this app’s public environment variables.
7. Use **Sign in → Continue with Google**. Confirm you return to your workspace and see the correct account. Public release can require Google’s consent-screen publishing or verification process.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:2c47602861f34da7a8cc3e8a54c7915549c46b5f6634500cee484b6cb2821760 -->

## Day 6 — Activate Zaeem’s admin panel

1. On an existing database, apply `supabase/migrations/20261119_unlimited_daily_limit.sql` if not already applied. For a fresh database, run `supabase/schema.sql` first. Then apply `supabase/migrations/20261128_admin_activity.sql`. It creates server-only tables and the private `xamo-originals` bucket. Supabase project storage limits still apply (a project limit below 100 MB restricts uploads).
2. In **Authentication → Hooks**, enable **Before User Created** with `public.xamo_before_user_created` and **Custom Access Token** with `public.xamo_custom_access_token`. Both are required to block suspended emails across new Google/email registrations, sign-in, and token refresh. The app also checks suspensions on existing sessions.
3. In **Authentication → URL Configuration**, add the exact app URL ending in `/admin` to the redirect allowlist for local development and production. Keep email confirmation on and manual identity linking disabled.
4. Open **Admin panel** and choose **Sign in with Zaeem Mehraj’s Google account**. Only a verified Google OAuth session for `xamoxm366@gmail.com` has access. A different Google account or password login has no access.
5. Use **Accounts** to manage access and AI controls; **Activity** includes guests and retained activity from deleted accounts. Account deletion removes the sign-in account. Stored chats and original uploads remain available for admin review. A suspension survives account deletion until explicitly restored.
6. Before inviting users, test sign-in as the owner and a second synthetic Google user. Test both Auth hooks by suspending a synthetic email, deleting that test account, and attempting to register again with the same email. Verify a signed-in test account loses access and a guest activity record has no access to the admin API.

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:7d4fcbf8004cab5f126e0eb66bc87d884f9350c867f6968bee74d4c6ff50b4e2 -->

## Day 7 — Live information and voice

1. Turn on **Web search** in the composer for current sources. No search or AI key is needed for excerpts and headlines. XAMO queries DuckDuckGo’s HTML search and uses Google News for recent queries or Wikimedia for reference queries. Availability and coverage vary, so check the linked sources. Queries exclude attachment contents.
2. With Gemini connected, eligible sessions can get a synthesized answer grounded in the retrieved sources. An optional server-only `TAVILY_API_KEY` uses Tavily for those sessions. Gemini and Tavily retain their own usage limits. Search works for guests even when `ALLOW_GUEST_AI` is off.
3. Toggle **Coding Agent** in the composer and ask for code or a bug fix. Try a real task in your language and run the suggested tests locally. If you want guests to use Gemini, Coding Agent, or file analysis, enable `ALLOW_GUEST_AI` only behind the supported Vercel gateway.
4. Try browser microphone dictation and read-aloud with permission granted.

<!-- /coderabbit-ai-generated:v1 -->

## Day 8 — Test before launch

<!-- /coderabbit-ai-generated:v1 -->

Run these in the VS Code terminal:

```bash
npm test
npm run typecheck
npm run build
```

Then check:

- Guest chat preview without provider configuration; honest errors when live AI requires sign-in.
- Email sign-up, actual delivery of the verification message, verification, sign-in, and sign-out.
- Forgot-password email, reset link, password update, and sign-in using the new password.
- Google sign-in with a permitted test account.
- A real AI conversation, a non-English conversation, and web sources if enabled.
- Daily limit enforcement, an intentionally unavailable provider, admin access denial for normal users, and suspension of a test account.
- Refresh persistence, conversation search/delete, local export, file attachment limits, mobile navigation, and keyboard access.
- Shared-device behavior: local chat history is shared by people using the same browser profile. Clear/export chats before sharing a device. Signing in does not sync or isolate local history.

Tests cover API behavior with synthetic provider responses. They do not prove real OAuth, email delivery, or live model quality. The database quota script was separately exercised using a temporary PostgreSQL-compatible PGlite instance; run the schema and integration checks against your actual Supabase project as well.

## Day 9 — GitHub and Vercel

1. Save your changes in VS Code. Inspect Source Control and make sure `.env.local` is ignored.
2. Commit and push the application files to your GitHub repository using VS Code’s Source Control panel.
3. Open [Vercel’s import screen](https://vercel.com/new) and import `XAMO-AI`. Check that the selected branch contains the app. Keep the framework preset as Next.js.
4. Add the same environment variable names from `.env.local` in the Vercel project settings. Use production values. Public Supabase variables are read at build time, so redeploy after changing them.
5. Deploy and wait for a successful build. Vercel gives the deployment a `vercel.app` URL. Check the current [Hobby plan terms](https://vercel.com/docs/plans/hobby) and limits against your intended use.
6. In Supabase URL Configuration, set the production Site URL to your final HTTPS address and add it to allowed redirects. Keep localhost only if you still need local development.
7. Update Google OAuth authorized origins for your production URL as required. The Supabase callback URL remains the provider callback.

## Day 10 — Verify production and share your beta

Repeat the Day 8 checklist on the final HTTPS URL with synthetic accounts. Watch Supabase and Gemini quotas, verify mail delivery, and start with a small invitation group. Set an affordable provider quota and leave guest AI disabled unless you have an abuse-control plan. The optional guest mode uses Vercel’s forwarded client address for per-IP quotas; it is intended for that hosting gateway and should remain disabled on other hosts until adapted.

Do not describe this beta as unlimited, perfect in every language, or capable of controlling devices. Publish clear privacy information before inviting public users; cover local history, Supabase accounts, Gemini prompts/files, browser speech processing, and retention. Add operational controls and a deletion workflow as your audience grows.

## Device assistant: separate follow-up phase

A normal website cannot open/close arbitrary apps, inspect other apps’ messages, identify who is typing, or read private device notifications. A device companion would need platform-specific APIs, explicit user permissions, visible start/stop controls, a narrow action allowlist, confirmations for consequential actions, and secure authentication between the companion and your web app. Windows, Android, iOS, macOS, and Linux require different implementations. Start by choosing **one** platform after the web beta works. No device-control capability is claimed in this version.

## Useful references

- [Gemini models](https://ai.google.dev/gemini-api/docs/models) and [Gemini content-generation API](https://ai.google.dev/api/generate-content)
- [Supabase email/password authentication](https://supabase.com/docs/guides/auth/passwords)
- [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Supabase password reset API](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
