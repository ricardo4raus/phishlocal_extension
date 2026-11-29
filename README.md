<p align="center">
  <img src="design/logo.svg" alt="PhishLocal logo: a smiling koi inside a house" width="320">
</p>

# PhishLocal

Chrome extension that checks emails for phishing on-device with Gemini Nano, using the cloud only
as a fallback.

> Your emails never leave your browser. PhishLocal uses on-device AI to spot phishing, explain
> every red flag, and work offline, with a cloud only as fallback.

Built for the Firebase #BuildHybridAI hackathon. **Status:** feature complete, version 0.1.3
([releases](https://github.com/ricardo4raus/phishlocal_extension/releases)).

- **Private by default:** every email is checked by Gemini Nano in Chrome, through Firebase AI
  Logic. No email content leaves the device unless you send it to the cloud deep check.
- **Cloud only with consent:** a deep check in the cloud on request, after a privacy filter on the
  device removed personal data, and after the user saw exactly what goes.
- **Explains every red flag** in plain words, in six languages; the on-device check needs no
  network.

## Try it (for judges)

You need no Firebase project and no build: the release build works with PhishLocal's own
Firebase project.

**Requirements** (Chrome's, for Gemini Nano;
[details](https://developer.chrome.com/docs/ai/get-started)): Chrome 139 or newer on Windows
10/11, macOS 13 or newer, Linux or a Chromebook Plus; a GPU with more than 4 GB of video memory,
or 16 GB of RAM and 4 CPU cores; 22 GB of free disk space for the model download. Without Gemini
Nano, PhishLocal still shows the rule checks and offers the cloud deep check.

1. **Download** `phishlocal-<version>.zip` from the
   [latest release](https://github.com/ricardo4raus/phishlocal_extension/releases/latest) and
   unzip it.
2. **Load the extension:** open `chrome://extensions`, turn on "Developer mode" (top right),
   click "Load unpacked" and choose the unzipped folder. A welcome page opens.
3. **Open the side panel:** click the PhishLocal icon in the toolbar (pin it under the puzzle
   icon first). If the panel shows "Set up on-device AI", click "Download now": Chrome downloads
   Gemini Nano once (about 4 GB; 18 minutes in our test with a fresh Chrome). No Chrome flag is
   needed (tested with Chrome 157). The rule checks and the samples work while you wait. The
   first model load after a Chrome restart can take a few minutes on some machines; the AI
   verdict then appears by itself.
4. **Check an email:**
   - **In Gmail:** open Gmail on the web in the same tab and open any email. PhishLocal checks it
     at once, with the sender checks from Gmail's "Show original" page. If Gmail was open before
     the install, reload the Gmail tab.
   - **Without phishing at hand:** open "Check another email" at the bottom of the panel, choose
     a made-up sample under "Or load a made-up sample" and click "Load". The samples include a
     forged sender and an email that tries to talk the AI into "safe".
   - **From any other mail app:** paste the email, or its raw source, into "Check another email".
5. **Read the result:** the verdict at the top (safe, suspicious, dangerous) with the AI's
   reasons, then every red flag in plain words and every link with its real target. The footer
   says where the check ran ("Checked on this device").
6. **Try the cloud deep check (optional):** click "Deep check in the cloud…". The panel shows
   what the privacy filter removed on the device and, under "Show what will be sent", the exact
   data. Nothing leaves the browser until you click "Send to the cloud". The cloud has daily
   limits to keep its cost capped; when one is reached, the panel says so and nothing is sent.
7. **Other languages:** the flag button at the top switches the panel and the AI's answers
   between English, German, French, Spanish, Italian and Portuguese.

To build it yourself with your own Firebase project, see [Setup](#setup).

## How it works

```text
Email (Gmail or pasted)
  │
  ▼
Rule checks: plain TypeScript, no network            ─► red flags
  │  findings go into the prompt and are the verdict's lower limit
  ▼
Gemini Nano on the device                            ─► verdict, reasons, advice
(Firebase AI Logic, ONLY_ON_DEVICE)
  │  only on request, with the user's consent for this email
  │  (recommended when Gemini Nano is missing or gave no answer)
  ▼
Privacy filter on the device ─► user sees the exact data ─► click on "Send to the cloud"
  │
  ▼
Gemini in the cloud (Firebase AI Logic)              ─► second verdict
```

1. **Read:** the open Gmail email (sender, subject, text, links and the headers from Gmail's own
   "Show original" page), or a pasted email or raw source.
2. **Rules:** plain TypeScript checks find dangerous links, link text that names another domain,
   lookalike domains, forged senders and pressure phrases ([`docs/rules.md`](docs/rules.md)).
3. **AI on the device:** Gemini Nano gets the email and the rule findings as escaped data and
   answers in a fixed JSON schema. The rules are the verdict's lower limit, so an email that talks
   the AI into "safe" still shows at least what the rules found
   ([`docs/ai-check.md`](docs/ai-check.md)).
4. **Deep check (optional):** only on request. The privacy filter removes personal data on the
   device, the panel shows exactly what will be sent, and only "Send to the cloud" sends it.

### How Firebase AI Logic is used

Every prompt goes through the Firebase AI Logic SDK (`firebase/ai`, Gemini Developer API as the
cloud backend), in [`src/ai.ts`](src/ai.ts):

| Task                                 | Where it runs                               | SDK call                                                                                                        |
| ------------------------------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| AI check of every email              | Gemini Nano, on the device                  | `getGenerativeModel` with `InferenceMode.ONLY_ON_DEVICE`, `generateContentStream`, `responseConstraint`         |
| Finding names of people (level High) | Gemini Nano, on the device                  | `ONLY_ON_DEVICE`, `generateContent`, `responseConstraint`                                                       |
| Deep check                           | Gemini in the cloud (Flash-Lite by default) | cloud model with `systemInstruction` and `responseJsonSchema`, `generateContent`                                |
| Test prompt (developer builds only)  | on the device, cloud as fallback            | `InferenceMode.PREFER_ON_DEVICE` (or `ONLY_IN_CLOUD` with a switch); the panel shows `response.inferenceSource` |

Why not `PREFER_ON_DEVICE` for real emails: it falls back to the cloud silently when the model
is missing, and the SDK even sends `ONLY_ON_DEVICE` requests to the cloud when Chrome's Prompt
API is missing. Both would send an email without consent. So real emails use `ONLY_ON_DEVICE`, a
guard checks for the Prompt API right before each check, and a test through the SDK's browser
build proves that the check never reaches the cloud without it. The cloud is a separate,
explicit step.

Before the first check, the panel loads (or, on a click, downloads) Gemini Nano with Chrome's
Prompt API directly, so a model load does not count against the check's time limit.

The other Firebase parts:

- **App Check** guards the cloud calls. A browser extension has no attestation provider
  (reCAPTCHA would load remote scripts), so a `CustomProvider` gets its tokens from PhishLocal's
  token server: a callable **Cloud Function** ([`functions/`](functions/)) for **anonymous
  Firebase Auth** users, with daily limits in **Firestore**. It is asked only after the click on
  "Send to the cloud", and never gets email content.
- **Remote Config** sets the cloud model (from an allow-list), the time limits and extra
  guidance for the AI, without a new release. The prompt's security rules stay in the code.

## What it does today

- **Side panel** (Chrome Manifest V3): click the toolbar icon to open it. After the first install
  a welcome page opens once: how to start, and how your privacy is kept.
- **Six languages:** the panel and the AI's answers in English, German, French, Spanish, Italian
  or Portuguese. "Automatic" follows Chrome's language; the flag button (or Settings, which also
  offers "Automatic" again) picks another one, which is remembered in this browser.
- **Automatic check in Gmail:** while the side panel is open, every email you open in Gmail is
  read and checked at once: sender, subject, visible text, and every link with its text and real
  target. Its headers (SPF, DKIM, DMARC, Reply-To) are loaded in the background from Gmail's own
  "Show original" page. When the panel is closed, nothing is read. Nothing leaves the browser.
- **Paste an email** from any other mail app ("Check another email" at the bottom of the panel).
  Links keep their real targets from the copied formatting. Five made-up sample emails are there
  too, for a try without phishing at hand.
- **Sender checks from the headers:** for Gmail automatically; for other mail apps, paste the
  raw source ("View source") and PhishLocal also reads the headers: whether SPF, DKIM and DMARC
  passed, and where replies go. A forged sender whose domain says "not from us" (DMARC failed)
  is flagged as danger.
- **Red flags without AI:** rule checks list what is suspicious and why, in one sentence each.
  Dangerous links, link text that names a different domain than the real target, lookalike
  domains such as `paypa1.com`, a sender name that claims another domain or brand, invisible
  characters and lookalike letters, and pressure phrases in English, German, French, Spanish,
  Italian and Portuguese.
  All rules: [`docs/rules.md`](docs/rules.md).
- **AI verdict, on the device:** Gemini Nano rates every shown email (safe, suspicious,
  dangerous) with up to five reasons and one piece of advice, in the panel's language. The rule
  checks are its lower limit, so an email that talks the AI into "safe" still shows at least
  what the rules found. How it works and how it resists prompt injection:
  [`docs/ai-check.md`](docs/ai-check.md).
- **Traffic light at the top:** green, yellow or red, each with its own symbol and word. It stays
  grey ("Checking…") until the AI has answered. When the rules found a red flag and the AI takes
  longer than 10 s, or Chrome is still loading the model, the rules' verdict shows meanwhile.
- **Links at a glance:** every link shows where it really goes (the domain in bold, also the final
  target of a forwarding link), a shortened URL (the full one as tooltip) and its text. Links
  behind a red flag are marked, and each red flag names its links ("link 2").
- **Deep check in the cloud, only on request:** a larger Gemini model in the cloud checks the
  email again. Before anything is sent, a privacy filter on the device replaces email addresses
  (domain kept), phone and other long numbers, IBANs and full links (host kept). At privacy level
  "High" it also removes the names of people, found by Gemini Nano on the device; "Standard"
  (the default) keeps names, so the cloud sees whether an email was written for you or for
  everyone. The panel shows exactly what will be sent; only "Send to the cloud" sends it.
  Details: [`docs/ai-check.md`](docs/ai-check.md#deep-check-in-the-cloud).
- **Hybrid AI with Firebase AI Logic:** Gemini Nano on the device for every email, Gemini in the
  cloud only for the deep check (see
  [How Firebase AI Logic is used](#how-firebase-ai-logic-is-used)). The panel loads the on-device
  model when it opens, shows its state in the top bar ("On-device AI ready"), and says in every
  result where the check ran.
- **Tuned on a test set:** 53 emails in six languages, kept outside the repo: 23 phishing (from
  a public phishing corpus, a phishing simulation, and made-up ones) and 30 real ones (28 from
  the developer's mailbox, 2 made up). PhishLocal found 22 of the 23 phishing emails and raised
  2 false alarms on the 30 real ones, with a median AI time of 4.5 s per email on the
  developer's machine. PhishLocal was tuned on the same set, so these numbers are optimistic for
  new emails.
  Details: [`docs/test-results.md`](docs/test-results.md).
- **Settings without a new release:** Firebase Remote Config sets the cloud model (from an
  allow-list), the time limits and extra guidance for the AI, all checked on arrival and with
  defaults in the code. The prompt's security rules stay in the code. Details:
  [`docs/ai-check.md`](docs/ai-check.md#settings-from-remote-config).

## Privacy

- Gmail emails are read only while the side panel is open, and processed in the browser. The
  headers come from Gmail itself (the same page as ⋮ → Show original), with your normal login;
  no other server is involved.
- The rule checks run locally, without network access. The AI check of real emails runs only
  on the device (Gemini Nano).
- No email is stored: everything is gone when the side panel closes.
- Email content is shown only as text, never rendered as HTML, so pasted emails can't load
  tracking pixels or run scripts.
- The cloud deep check runs only when you ask for it and agree to the data shown: personal data
  is removed on the device first (addresses, numbers, IBANs, link paths; at privacy level "High"
  also names), raw headers are never sent, and you see what was removed and, under "Show what
  will be sent", exactly the email data that goes (besides PhishLocal's own instructions, which
  hold no personal data). Each email needs its own consent.
- To reach the cloud, the deep check needs an access token. After your click on "Send to the
  cloud", PhishLocal signs in anonymously with Firebase Authentication (an ID without name or
  email, kept in this browser profile) and asks PhishLocal's token server for a token that lasts
  30 minutes. That request carries the anonymous ID, never email content. The server counts the
  tokens per day: 10 per ID, 20 per IP address and 500 for all users together. It stores the IP
  address only as a keyed hash (HMAC with a random key for the day), never the address itself.
- Besides loading "Show original" from Gmail, the only request PhishLocal makes on its own: when
  the side panel opens, it asks Firebase Remote Config (Google) for its settings, at most every
  12 h after a successful answer (a failed one is tried again at the next opening).
  It holds a Firebase installation ID that stays the same for this browser profile, an
  installation token, the app ID, the SDK version, API key and project ID, and the browser
  language; when the
  installation is created or its token renewed (about weekly), also the SDK versions and the days
  the extension was used (Firebase's heartbeat header). Google also sees your IP address. Never
  email content.
- Permissions: the side panel, and Gmail only (`https://mail.google.com/*`). The `scripting`
  permission is used once after an install or update, to start PhishLocal's Gmail script in
  Gmail tabs that were already open, so you don't have to reload Gmail.

## Known limits

- **Model load time is Chrome's.** The first load of Gemini Nano after a Chrome restart took
  minutes on the developer's machine (14 s after a PC restart). The panel shows the rule checks
  meanwhile and the AI verdict when it arrives; the cause is outside the extension
  ([`docs/model-load-debugging.md`](docs/model-load-debugging.md)). While the side panel is open
  and Chrome is in front, PhishLocal keeps the model loaded. While Chrome's window is in the
  background, Chrome can pause the panel and unload the model; the next check then waits for it
  to load again, and the model status at the top may still say "ready" until then.
- **Automatic reading in Gmail on the web only.** Other mail apps work by pasting the email or its
  raw source. Reading Gmail depends on its page layout and its "Show original" page, neither of
  them a documented API; if Gmail changes them, pasting still works.
- **Chrome on a computer only** (no mobile), on hardware that runs Gemini Nano. Without Gemini
  Nano, the rule checks and the cloud deep check still work.
- **Languages:** Chrome supports Gemini Nano's answers in English, German, French and Spanish
  (and Japanese); Italian and Portuguese answers are experimental, and the panel says so. The German
  texts were checked by a native speaker; French, Spanish, Italian and Portuguese not yet.
- **Not a guarantee:** one phishing email of the test set was still missed, and a check can end
  without an AI answer (2 of 53 in the last test run). Then the panel shows the rules' verdict or
  "Not checked by AI", never "safe".

## Setup

**You need:**

- Node.js 26 (see [`.nvmrc`](.nvmrc); 24.15 or newer also works);
- Chrome 139 or newer on hardware that supports Gemini Nano;
- a Firebase project with AI Logic and the Gemini Developer API enabled.

1. **Install:**

   ```sh
   npm ci
   npm ci --prefix functions
   ```

2. **Configure Firebase:** copy [`.env.example`](.env.example) to `.env.local` and fill in the
   `VITE_FIREBASE_*` values of your Firebase web app. `.env.local` is git-ignored.
3. **For the cloud path (deep check), once per Firebase project:** set up the token server
   ([`functions/`](functions/)). A browser extension has no App Check attestation of its own
   (reCAPTCHA would load remote scripts), so a small Cloud Function signs the App Check tokens.
   1. Firebase console: switch the project to the **Blaze** plan (Cloud Functions need it). A new
      billing account may stay closed until a first prepayment (25 CHF on 22 Nov 2026; Cloud
      Billing support said so, the reopen button stayed disabled until then).
      Then cap the cost where it arises: Google Cloud console > Billing > Budgets & limits >
      create a budget with **enforced spending cap** for the service **Gemini API** (a cap covers
      one project and one service). The token server's limits count tokens, and a token allows
      any number of requests for its 30 minutes, so they slow abuse down but are no budget.
   2. With billing linked, the Gemini Developer API leaves the free tier and needs **prepaid
      credits**, separate from the Cloud Billing prepayment: AI Studio > Billing
      (`aistudio.google.com/billing?billing=<billing account ID>`) > buy credits, auto-reload off.
      Without them, cloud requests fail with "Your prepayment credits are depleted" (HTTP 429).
      New credits took a few minutes to apply.
   3. **Authentication** > Get started > Sign-in method: enable **Anonymous**.
   4. **Firestore Database** > Create database: production mode, location `europe-west6`
      (Zurich). It holds only the daily counters (they are never deleted; a TTL policy on
      `tokenLimits` can clear old days).
   5. Run `npm run firebase:login` once, then `npm run deploy:functions`. The script reads the
      project and app ID from `.env.local` and deploys the function and the Firestore rules. If
      it ends with "could not set up cleanup policy", run
      `npx firebase-tools@15.35.0 functions:artifacts:setpolicy --location europe-west6 --force`.
   6. Google Cloud console > IAM (tick "Include Google-provided role grants"): give the **Default
      compute service account** (`<project number>-compute@developer.gserviceaccount.com`) the
      role **Service Account Token Creator**, and enable the **IAM Service Account Credentials
      API**. The function signs the tokens with this account; without it, the function log says
      "Permission 'iam.serviceAccounts.signBlob' denied". The account exists after the first
      deploy, and the role took about a minute to apply.

   **Debug tokens (development and judging):** with `VITE_APPCHECK_DEBUG_TOKEN` (from App Check >
   Apps > Manage debug tokens) in `.env.local`, `npm run dev` skips the token server. It is a
   secret; release builds leave it out. `npm run build:judges` writes a build to `dist-judges/`
   with a second, separate debug token (`VITE_APPCHECK_JUDGES_TOKEN` in `.env.judges.local`),
   revoked after judging. That token passes App Check for the whole Firebase project, so share
   the judges build only privately (Devpost links and uploaded files are public).

4. **Gemini Nano:** if the model is not on the device yet, the side panel shows a banner "Set up
   on-device AI" with a "Download now" button (about 4 GB, once). Chrome 157 needs no flag for
   this; older versions may need `chrome://flags/#prompt-api-for-gemini-nano` set to "Enabled
   Multilingual".
5. **Build:** `npm run dev` (development build that rebuilds on changes) or `npm run build`
   (release build). Both write to `dist/`.
6. **Load the extension:** open `chrome://extensions`, turn on developer mode, click "Load
   unpacked" and choose `dist/`.

**Model load is slow?** On the dev machine, loads after a Chrome restart sometimes took minutes
while Chrome sat idle; a PC restart helped. See
[`docs/model-load-debugging.md`](docs/model-load-debugging.md).

## Development

```sh
npm run check   # format check, lint, type check, build, tests (the same as CI)
npm run format  # fix formatting
```

`npm run check` must pass before every commit. The tests include structure tests that fail if
the extension:

- loads remote code;
- asks for more permissions than allowed;
- turns strings into HTML;
- contains an API key or the App Check debug token;
- contains invisible characters.

**Monkey tests** (`tests/monkey/`) throw random, hostile input at the parsers, the rules and the
AI answer reader. They also play random event orders against the AI check and the whole side
panel: clicks, typing, pastes, Gmail messages and disconnects, with a model that answers, fails,
hangs or ignores its stop signal. After every step they check the panel's promises, for example:

- the verdict is never below the rules;
- a result is never shown for another email;
- only one model run at a time;
- email content never becomes markup;
- nothing keeps running at the end.

CI runs a fixed seed. For more and new cases (PowerShell):

```powershell
$env:MONKEY_SEED='random'; $env:MONKEY_RUNS='100'; npx vitest run tests/monkey
```

A failure names its seed and case; set `MONKEY_SEED` and `MONKEY_CASE` to replay it.

**Batch check** (dev builds only, for the prompt tuning): with `npm run dev` loaded in Chrome,
open `chrome-extension://<extension id>/src/dev/batch/index.html`, pick a folder of raw emails
(`.eml`) and press Start. Each email goes through the same steps as a pasted one in the panel,
with the on-device model; "Save results.csv" downloads the verdicts, times and reasons. Nothing
is sent anywhere, and release builds do not contain the page.

**Releasing** (PowerShell; `X.Y.Z` stands for the new version):

1. On a branch from `main` (`chore/vX.Y.Z`): `npm version X.Y.Z --no-git-tag-version` (sets
   `package.json` and `package-lock.json`), then set the same `"version"` in `manifest.json` and
   in the README's status line. Pull request, CI, merge.
2. On the updated `main`, build and test the release build. `npm run check` builds `dist/` and
   runs the tests on it (no debug token, no remote code), so a dev build left in `dist/` by
   `npm run dev` cannot slip into the zip:

   ```powershell
   git switch main; git pull; npm run check
   ```

3. Zip the contents of `dist/` with Windows' `tar.exe`, **not** `Compress-Archive`: Windows
   PowerShell 5.1's `Compress-Archive` stores the paths with backslashes (`assets\…`), which some
   unzip tools on macOS and Linux turn into file names instead of folders (the 0.1.1 zip had
   this). Then check that no entry has a backslash:

   ```powershell
   Push-Location dist; tar.exe -a -c -f ..\phishlocal-X.Y.Z.zip *; Pop-Location
   Add-Type -AssemblyName System.IO.Compression.FileSystem
   $zip = [IO.Compression.ZipFile]::OpenRead("$PWD\phishlocal-X.Y.Z.zip")
   @($zip.Entries | Where-Object FullName -match '\\').Count   # must be 0
   $zip.Dispose()
   ```

4. Create the release as a draft. `--target` needs the full commit hash (a short one fails with
   HTTP 422):

   ```powershell
   gh release create vX.Y.Z phishlocal-X.Y.Z.zip --draft --target (git rev-parse HEAD) --title "PhishLocal X.Y.Z" --notes-file notes.md
   ```

   `notes.md` (written outside the repo, or deleted afterwards) says what is new since the last
   release and which commit was built, like the earlier releases.

5. Download the zip from the draft, unzip it, load it in Chrome ("Load unpacked") and check the
   panel. Then publish the draft on GitHub: only then is the tag created and the release becomes
   "latest", which the judges' instructions link to.

| Path                                      | Contents                               |
| ----------------------------------------- | -------------------------------------- |
| `manifest.json`                           | Extension manifest                     |
| `src/sidepanel/`                          | Side panel UI                          |
| `src/content/`                            | Gmail content script                   |
| `src/paste/`                              | Pasted-email parsing and samples       |
| `src/ai/`, `src/ai.ts`                    | AI check (prompt, verdict, model)      |
| `src/raw/`                                | Raw email and header parsing           |
| `src/rules/`                              | Rule checks                            |
| `src/privacy/`                            | Privacy filter for the deep check      |
| `src/i18n/`                               | Panel texts in six languages           |
| `src/welcome/`                            | Welcome page after the install         |
| `src/dev/batch/`                          | Batch check (dev builds only)          |
| `src/firebase.ts`                         | Firebase, App Check and Auth           |
| `src/remote-config.ts`, `src/settings.ts` | Remote Config and its checked settings |
| `src/token-server.ts`                     | Token server client                    |
| `functions/`                              | Token server (Cloud Function)          |
| `tests/`                                  | Vitest tests                           |
| `docs/`                                   | Documentation                          |

## How it was built

Built during the hackathon: the first commit is from 14 Nov 2026, and the git history shows every
step since. Written with Claude Code as an AI coding assistant: after the first setup commit,
each task started with a short plan, then small commits on a feature branch, a pull request with
a review, and a merge commit. Runtime dependencies: the Firebase JS SDK, parse5 (HTML),
postal-mime (raw emails) and tldts (Public Suffix List). How the project was built, and why:
[`JOURNEY.md`](JOURNEY.md). Plan:
[`TIMETABLE.md`](TIMETABLE.md).

## License

[Apache-2.0](LICENSE)
