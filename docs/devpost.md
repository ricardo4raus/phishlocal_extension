# PhishLocal: Devpost draft

One block per Devpost field. Copy the text between the lines. Lines starting with "NOTE" are for
Ricardo only. Do not paste them.

---

## Project name

PhishLocal: Private & Offline Phishing Check with AI

## Elevator pitch (max 200 characters)

Check for phishing locally on your machine and keep emails private from the cloud: Gemini Nano judges every email in Chrome and explains each red flag. Check in the cloud only on demand.

NOTE: 186 characters.

## Built with

typescript, chrome-extension, gemini-nano, chrome-prompt-api, firebase-ai-logic, gemini, firebase-app-check, firebase-authentication, cloud-functions, cloud-firestore, firebase-remote-config, vite, vitest, html, css

## Try it out links

- https://github.com/ricardo4raus/phishlocal_extension
- https://github.com/ricardo4raus/phishlocal_extension/releases/latest

## Video demo link

https://youtu.be/i5VHoGCjkoI

---

## About the project (Markdown)

## Inspiration

Phishing is a very common threat in IT security. Many phishing checkers send your entire email and its content to a server. That can be very useful for running deeper checks, but does not keep your confidential emails private on your device.

Since Chrome now ships Gemini Nano to run on the client device, and Firebase AI Logic can run a prompt on the device first and use the cloud only when needed, new possibilities open. Run a local check, which stays on the device for maximum privacy and also in case of a bad internet connection. Then combine that new on-device solution with the server-side check solution and add support for multiple different languages. And there you have my idea. The name PhishLocal comes from that: a phishing checker that primarily runs locally.

## Picture this

You open an email from your bank: your account is locked, confirm your identity within 24 hours.
The name looks right, the text sounds official. While you read it, PhishLocal has already checked
it: the link says lumorabank.example but goes to lumora-bank-verify.example, the sender is not
confirmed, and the email puts you under time pressure. The panel turns red and tells you in plain
words what is wrong and what to do. Your email never left your computer for that.

## Who it is for

People who are not IT experts and cannot judge a link or a sender address by themselves. And people
who handle confidential emails, like lawyers, doctors or companies, who should never paste them
into an online checker. PhishLocal works for both, in six languages.

## What it does

PhishLocal is a Chrome extension with a side panel.

- **Checks every email automatically in Gmail.** While the panel is open, each email you open is
  read in the browser: sender, subject, text, every link with its real target, and the sender
  checks (SPF, DKIM, DMARC, Reply-To) from Gmail's own "Show original" page. Close the panel and
  nothing is read.
- **Works with any other mail app too**: paste an email or its raw source into the panel. Five made-up sample
  emails let you try it without having any phishing available at hand, including a forged sender and an email that
  tries to manipulate the AI into calling it "safe".
- **Rule checks without AI, in milliseconds**: Link text that names another domain than the real
  target, lookalike domains (`lumora-bank-verify.example`), a sender name that claims another brand, forged
  senders, invisible characters and lookalike letters, and pressure phrases in six languages.
- **An AI verdict on the device:** Gemini Nano rates the email safe, suspicious or dangerous, with its reasons and a piece of advice. The email never leaves the local browser.
- **Explains every red flag in plain words**, in English, German, French, Spanish, Italian or Portuguese, whatever language the email is in.
- **An optional deep check in the cloud.** Only on request, and only after a privacy filter on the
  device removed email addresses, phone and account numbers, IBANs and link paths (at level
  "High" also people's names, found by Gemini Nano). The panel shows exactly what will be sent.
  Only a click on "Send to the cloud" sends it.

## How it was built

**Hybrid AI with Firebase AI Logic.** Every prompt goes through the Firebase AI Logic SDK
(`firebase/ai`):

| Task                               | Where it runs              | How                                                              |
| ---------------------------------- | -------------------------- | ---------------------------------------------------------------- |
| AI check of every email            | Gemini Nano, on the device | `InferenceMode.ONLY_ON_DEVICE`, streamed, JSON schema constraint |
| Finding names (privacy level High) | Gemini Nano, on the device | `ONLY_ON_DEVICE`, JSON schema constraint                         |
| Deep check, with consent           | Gemini in the cloud        | Gemini Developer API, `systemInstruction`, JSON schema           |

**Why PhishLocal does not use the usual hybrid mode.** Firebase AI Logic offers
`PREFER_ON_DEVICE`: the prompt runs on the device when the model is there, and falls back to the
cloud automatically when it is not. For most apps that is the right choice. For email it is not,
because the fallback happens silently. If Gemini Nano is missing or still loading, a private email
would go to a server without the user ever noticing. That would break the one promise PhishLocal
makes.

So PhishLocal splits hybrid inference into two explicit steps. Every email is checked with
`ONLY_ON_DEVICE`, and the cloud check is a separate call through the same SDK that only the user
can start, after seeing exactly what will be sent. It is still hybrid AI, but the switch to the
cloud is the user's decision, not the SDK's.

**The rest of Firebase:**

- **App Check** protects the cloud calls. A browser extension has no attestation provider
  (reCAPTCHA would load remote code, which Manifest V3 forbids), so a `CustomProvider` gets its
  tokens from PhishLocal's own token server: a **Cloud Function** for **anonymous Firebase Auth** users,
  with daily limits per user, per IP address (stored only as a keyed hash) and for everyone in
  **Firestore**. It is asked only after the click on "Send to the cloud" and never sees email
  content.
- **Remote Config** sets the cloud model (from an allow-list), the time limits and extra guidance
  for the AI without a new release. The prompt's security rules stay in the code.

**Security by design:**

- **Prompt injection:** the email reaches the model only as escaped data between random markers,
  the answer must match a JSON schema, and the rule checks are the verdict's lower limit. An email
  that manipulates the AI into calling it "safe" still shows at least what the rules found.
- **No remote code and no HTML from emails:** everything, including the Firebase SDK, is bundled.
  Email content is shown only as text, and pasted HTML is parsed with parse5, which never loads a
  tracking pixel.

**Stack:** Chrome Manifest V3, TypeScript, Vite, plain HTML and CSS, no framework. Runtime
dependencies besides Firebase: parse5 (HTML), postal-mime (raw emails) and tldts (Public Suffix
List).

**Tested:** more than 1,200 automated tests, including tests on the build output (no remote code, no
secrets) and monkey tests that throw random hostile input at the parsers, the privacy filter and
the whole side panel. On a set of 53 real and phishing emails in six languages, PhishLocal found
22 of 23 phishing emails, with 2 false alarms on 30 real ones and a median AI time of 4.5 s.
PhishLocal was tuned on the same set, so these numbers are optimistic for new emails.

## Challenges I ran into

- **A model load that took minutes.** After a Chrome restart, the first check sometimes waited
  2 to 9 minutes while Chrome sat idle. Sampling CPU, GPU and memory ruled out every hardware
  theory, and a Chrome trace finally found it: not the weights (2.5 s), but GPU compute pipelines
  that the graphics driver compiles on the first run. The cause is outside the extension. So the
  panel shows the rule checks in the meantime, never a false "safe", and keeps the model loaded
  while it is open.
- **"On device only" was not a guarantee.** Without Chrome's Prompt API, the SDK quietly uses the
  cloud even in `ONLY_ON_DEVICE` mode. PhishLocal's own guard checks for it before every check, and a test
  through the SDK's browser build proves that no email reaches the network without consent.
- **App Check in a browser extension.** The usual providers are for websites and mobile apps. A
  small token server with anonymous sign-in and daily limits was the way to ship a public build
  that can still reach the cloud, with the cost capped.
- **False alarms vs. missed phishing.** Gemini Nano called most real bank and security emails
  "suspicious". A confirmed-sender exception fixed that, but the test set showed that it also hid
  5 phishing emails from attackers' own confirmed domains. Narrowing it to senders whose links
  stay with them kept the benefit without the misses.
- **A privacy filter that leaked.** Hand-written tests passed, but monkey tests at scale found two
  leaks in text that had been cut before the filter saw it (half an address, half an IBAN).

## Accomplishments that I'm proud of

- **A real product, not only a demo.** In about two weeks, I went from an idea to an extension
  that you can install from a release, open next to Gmail and use on your own emails.
- **It catches phishing.** In my test set it found 22 of 23 phishing emails, with only 2 false
  alarms on 30 real ones. One of the phishing emails was my own phishing simulation, with a
  `googIe` link that looks like the real thing.
- **Made for everyone, not only for IT people.** The panel explains each red flag in plain words,
  in six languages, without terms like SPF or DKIM. You should not need to work in IT security
  to understand why an email is dangerous.
- **My own logo.** I designed the smiling koi in the house myself.
- **Built the way a team would build it.** Every change had a plan, its own branch, a review and
  a pull request, and more than 1,200 automated tests check the code on every change.

## What I learned

- **Hybrid AI needs a privacy design, not only a fallback.** A silent cloud fallback is
  convenient, but for private data the switch to the cloud has to be your own decision.
- **Let a small model point, not write.** Gemini Nano only lists the names it sees. PhishLocal's code
  removes only strings that are really in the email. A prompt injection can make it miss a name,
  but never add anything to what leaves the device. And you see the data before it is sent.
- **Keep the AI's output inside hard limits.** Escaping alone does not stop prompt injection.
  What protects you is outside the model: rules as a lower limit, a strict JSON schema and
  no tools.
- **Measure before fixing.** Sampling Chrome every 5 seconds showed that a minutes-long wait was Chrome
  idling, not loading, and ruled out every hardware theory at once.

## What's next for PhishLocal: Private & Offline Phishing Check with AI

- **Chrome Web Store.** Today you load PhishLocal in developer mode. A store release would make
  it a one-click install for everyone.
- **More mail apps.** Gmail is checked automatically, other mail apps only by pasting. Outlook on
  the web would be next.
- **Attachments and QR codes.** PhishLocal checks the text, the links and the sender. It does not
  look into attachments or images yet, and phishing hides there more and more.
- **Native speakers for the translations.** The panel speaks six languages, but only the German
  texts have been checked by a native speaker yet.
- **A better interface.** I want to test the panel with people who are not IT experts and improve
  it from what I learn. For example, show the warning directly in the email in Gmail, not only in
  the side panel, so you see it even when the panel is closed.
- **Getting the AI loaded and ready faster.** Right now the first start of Gemini Nano after a
  Chrome restart can take a few minutes on some computers, and when Chrome runs in the background,
  it can unload the model again. That is annoying when you just want to check an email. I want to
  test this on other computers, share what I found with the Chrome team and keep the AI ready in
  the background, so the panel always tells you honestly when it is ready to check.

## Built during the hackathon

Everything was built during the submission period: the first commit is from 14 Nov 2026, and the
git history shows every step. There is no code from before the hackathon. I wrote PhishLocal with
Claude Code as an AI coding assistant: each task started with a short plan, then small commits on
a branch, a pull request with a review and a merge commit. The full story, with every challenge,
is in `JOURNEY.md` in the repo. The narration of the demo video is my own voice, generated with
ElevenLabs, because English is not my first language.

---

## Testing instructions (if the form has a separate field)

No Firebase project and no build needed.

1. Download `phishlocal-0.1.3.zip` from
   https://github.com/ricardo4raus/phishlocal_extension/releases/latest and unzip it.
2. Open `chrome://extensions`, turn on "Developer mode", click "Load unpacked" and choose the
   unzipped folder.
3. Click the PhishLocal icon in the toolbar to open the side panel. If it shows "Set up on-device
   AI", click "Download now" (Gemini Nano, about 4 GB, once).
4. Open an email in Gmail on the web, or open "Check another email" at the bottom of the panel and
   load one of the made-up samples.
5. Optional: "Deep check in the cloud…" shows what will be sent. Only "Send to the cloud" sends
   it.

Requirements (Chrome's, for Gemini Nano): Chrome 139 or newer on Windows 10/11, macOS 13+, Linux
or a Chromebook Plus, with a GPU with more than 4 GB of video memory or 16 GB of RAM, and 22 GB of
free disk space. The first model load after a Chrome restart can take a few minutes. The rule
checks show in the meantime. Full instructions: README, "Try it (for judges)".
