# Demo video script

**Published version:** https://youtu.be/i5VHoGCjkoI (2:17). It was edited from two screen
recordings (the panel with the samples, and a Gmail check with a made-up email) and follows the
narration below, one line per scene. The narration is the developer's own voice, cloned with
ElevenLabs. The plan further down was the starting point.

| Scene        | Narration                                                                                                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title        | Phishing is one of the most common threats in IT security. Many phishing checkers send your whole email to a server. That works, but your private emails leave your device. PhishLocal checks them right in your browser. |
| AI ready     | PhishLocal is a Chrome extension with a side panel. It uses Gemini Nano, the AI model built into Chrome, through Firebase AI Logic. Every email is checked on the device only, and nothing is sent anywhere.              |
| Gmail        | While the panel is open, every email you open in Gmail is checked automatically.                                                                                                                                          |
| Checking     | PhishLocal reads the sender, the text and every link, and it loads the sender checks from Gmail itself.                                                                                                                   |
| Safe         | This one is from a confirmed sender, so it looks safe.                                                                                                                                                                    |
| Paste        | Now a phishing email.                                                                                                                                                                                                     |
| Dangerous    | Gemini Nano calls it dangerous and explains why in plain words. The link says lumorabank dot example, but it really goes somewhere else.                                                                                  |
| Red flags    | Rule checks find the same thing in milliseconds, without any AI.                                                                                                                                                          |
| Deep check   | If you want a second opinion, you can ask for a deep check in the cloud.                                                                                                                                                  |
| What is sent | Before anything is sent, a privacy filter on the device removes email addresses, numbers and link paths. You can see exactly what will be sent.                                                                           |
| Send         | Only this click sends it to Gemini in the cloud, again through Firebase AI Logic.                                                                                                                                         |
| Cloud result | The cloud agrees: dangerous.                                                                                                                                                                                              |
| Languages    | PhishLocal speaks six languages: English, German, French, Spanish, Italian and Portuguese. The AI answers in your language, whatever language the email is in.                                                            |
| End          | PhishLocal. Your emails never leave your browser. The code is open source on GitHub.                                                                                                                                      |

## Plan

For the Devpost submission: at most 3 minutes, English, public on YouTube, PhishLocal running
in Chrome. This script runs about 2:45, so there is room for pauses. The voice-over has about
380 words, a calm pace of 140 words a minute.

## Before recording

1. **Restart the PC**, start Chrome once, then open the side panel and wait for "On-device AI
   ready". After a Chrome restart without a PC restart, the model load can take minutes.
2. **Use the release build** (0.1.3 from GitHub), not `npm run dev`. The dev build shows the
   developer tools, and its App Check SDK prints the debug token in the console.
3. **No DevTools** anywhere in the picture.
4. **No private data on screen.** Gmail shows your inbox, your name and your address. Use a test
   Gmail account, or keep Gmail out and use the samples only (scene 3 has both ways). Close tabs
   you don't want seen and turn on "Do not disturb" in Windows, so no notification pops up.
5. **Panel in English:** flag button at the top, then English. Your Chrome is in German, so
   "Automatic" would show German.
6. **Readable text:** make the side panel wide (about a third of the screen) and zoom the panel
   with Ctrl and + to 125 %. Record at 1920 × 1080.
7. **Recording:** Win + Alt + R (Xbox Game Bar) records the Chrome window only, without the
   taskbar. OBS works too. Record the voice separately if that is easier, and lay it over.
8. **Try one run** without recording: the cloud deep check needs the network and takes a few
   seconds.

## Script

| Time      | On screen                                                                                                                                                                       | Voice-over                                                                                                                                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00-0:15 | The thumbnail (`design/devpost-thumbnail.png`), or Chrome with the closed panel.                                                                                                | "Phishing is one of the most common threats in IT security. Many phishing checkers send your whole email to a server. That works, but your private emails leave your device. PhishLocal checks them right in your browser."                                                                               |
| 0:15-0:35 | Click the PhishLocal icon. The side panel opens. Point at the pill "On-device AI ready".                                                                                        | "PhishLocal is a Chrome extension with a side panel. It uses Gemini Nano, the AI model built into Chrome, through Firebase AI Logic. Every email is checked on the device only. Nothing is sent anywhere."                                                                                                |
| 0:35-1:00 | **With a test account:** open an email in Gmail. The panel checks it at once: sender, verdict, "Checked on this device". **Without Gmail:** load "Harmless: monthly statement". | "While the panel is open, every email you open in Gmail is checked automatically. PhishLocal reads the sender, the text and every link, and it loads the sender checks from Gmail itself. This one is from a confirmed sender, so it looks safe."                                                         |
| 1:00-1:30 | "Check another email", "Or load a made-up sample": "Phishing: bank account locked", Load. Show the red "Dangerous" band, the reasons, then scroll to the red flags and links.   | "Now a phishing email. Gemini Nano calls it dangerous and explains why in plain words. The link says lumorabank.example, but it really goes somewhere else. Rule checks in plain TypeScript find the same thing in milliseconds, without any AI."                                                         |
| 1:30-1:50 | Load "Phishing: tries to fool the AI check". Show "Dangerous" again.                                                                                                            | "This email has hidden text that tells the AI to call it safe. It doesn't work: the rule checks are the lower limit. The AI can make a verdict stricter, never weaker."                                                                                                                                   |
| 1:50-2:25 | Click "Deep check in the cloud…". Show the privacy levels, the list of what was removed, open "Show what will be sent". Click "Send to the cloud". Show the second result.      | "If you want a second opinion, you can ask for a deep check in the cloud. Before anything is sent, a privacy filter on the device removes email addresses, numbers and link paths. You see exactly what will be sent. Only this click sends it, to Gemini in the cloud, again through Firebase AI Logic." |
| 2:25-2:40 | Flag button, choose Deutsch. The panel reloads. Load "Phishing: Paket mit Zollgebühr (Deutsch)".                                                                                | "PhishLocal speaks six languages: English, German, French, Spanish, Italian and Portuguese. The AI answers in your language, whatever language the email is in."                                                                                                                                          |
| 2:40-2:50 | Back to the panel, or the thumbnail with the GitHub link.                                                                                                                       | "PhishLocal. Your emails never leave your browser. The code is open source on GitHub."                                                                                                                                                                                                                    |

## After recording

- Cut out long waits (a model load, the cloud answer) so the video stays under 3 minutes.
- Upload to YouTube as **public**, with English as the language. Add the GitHub link to the video
  description.
- Put the YouTube link into the Devpost form and into `docs/devpost.md` ("Video demo link").
