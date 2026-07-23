# UP CAPES Automation Team — Gmail Add-On with Gemini AI

A Gmail Add-on (built with Google Apps Script) that reads the currently open email thread and drafts a suggested reply using Google's Gemini API. Designed for the **UP CAPES IT Automation Team** to speed up responses to common student inquiries (CAPES Card issues, Job Fair questions, general support).

## How It Works

1. **Trigger** — When a user opens a Gmail message, `onGmailMessageOpen(e)` (or the homepage trigger `buildAddOn(e)`) fires and builds the add-on card.
2. **Thread extraction** — `extractThreadSummary(thread)` pulls every message in the thread (sender, date, subject, and up to 1500 characters of the body) into a single text summary.
3. **AI drafting** — `callGemini(threadSummary)` sends that summary, along with a system instruction describing UP CAPES's tone, scope, and common scenarios, to the Gemini API (`gemini-2.5-flash-lite`).
4. **Card rendering** — `renderCard(suggestion, e)` displays the AI-drafted reply in an editable text box inside the Gmail sidebar, with a **Re-analyze Thread** button to regenerate the suggestion.

## Features

- Drafts warm, professional replies addressed to the sender by first name when identifiable
- Trained (via system prompt) on UP CAPES's common scenarios:
  - **CAPES Card** — username corrections, wrong registration email, resending digital IDs, account lookups
  - **Job Fair** — eligibility (UP students/alumni only), registration, schedules
  - **General support** — form issues, email errors, confirmations, QR codes
- Never fabricates specific details (links, ID numbers, personal data) — uses `<insert specific detail here>` placeholders instead
- Recognizes already-resolved threads and drafts a polite closing message
- Editable draft — nothing is sent automatically; a human always reviews before sending
- Handles Gemini safety blocks, empty responses, and API errors gracefully with clear warning messages in the card UI

## Setup

### 1. Prerequisites
- A Google Workspace or Gmail account with access to [Google Apps Script](https://script.google.com)
- A [Gemini API key](https://ai.google.dev/) from Google AI Studio

### 2. Deploy the script
1. Create a new Apps Script project (or open an existing container-bound project).
2. Paste in the code from this repo.
3. Go to **Project Settings → Script Properties** and add:
   | Property | Value |
   |---|---|
   | `GEMINI_API_KEY` | your Gemini API key |
4. Add the Gmail Add-on manifest configuration (`appsscript.json`) with the required `gmail` add-on scopes and trigger functions:
   - Homepage trigger: `buildAddOn`
   - Contextual trigger (on message open): `onGmailMessageOpen`
5. Deploy as a **Gmail Add-on** (Deploy → Test deployments, or publish via Google Workspace Marketplace for org-wide use).

### 3. Required OAuth Scopes
Typical scopes needed in `appsscript.json`:
```json
"oauthScopes": [
  "https://www.googleapis.com/auth/gmail.addons.execute",
  "https://www.googleapis.com/auth/gmail.addons.current.message.readonly",
  "https://www.googleapis.com/auth/script.external_request"
]
```

## Usage

1. Open any email thread in Gmail.
2. Open the add-on from the side panel.
3. The card displays an AI-suggested reply based on the full thread.
4. Edit the draft as needed (fill in any `<insert specific detail here>` placeholders).
5. Copy the text into your reply and send manually.
6. Click **🔄 Re-analyze Thread** to regenerate the suggestion if needed.

## Utility Functions

- `listAvailableModels()` — logs all Gemini models available to your API key (useful for checking model names/versions)
- `testGeminiDirectly()` — grabs the first thread in the inbox and logs a test Gemini response, useful for debugging outside the card UI

## Notes & Limitations

- Each email body is capped at 1500 characters before being sent to Gemini to avoid exceeding token limits.
- The add-on **never sends emails automatically** — all replies are drafts for human review.
- If Gemini's safety filters block a response, the card will display a warning instead of a draft; use **Re-analyze** to retry.
- API errors and malformed responses are logged via `Logger.log` for debugging in the Apps Script execution log.

## Maintainers

UP CAPES IT Automation Team
