# Email Funnel Pro

Chrome extension (Manifest V3) that automates Gmail organization:

- **Spam** — Scores messages heuristically and moves high-confidence spam to Trash
- **Deadlines** — Extracts due dates and applies labels (`Funnel/Urgent`, `Funnel/Overdue`, `Funnel/Deadline-YYYY-MM-DD`)
- **Important** — Stars and labels high-priority formal mail (`Funnel/Important`)
- **Informal** — Labels casual mail into `Funnel/Informal` for a separate Gmail section

## Project structure

```
gmail-funnel-extension/
├── manifest.json
├── background.js
├── email-handler.js
├── popup.html / popup.css / popup.js
├── lib/
│   ├── storage.js
│   └── gmail-api.js
├── classifier/
│   ├── spam-detector.js
│   ├── deadline-extractor.js
│   ├── importance-scoring.js
│   └── formality-detector.js
├── dashboard/
│   ├── index.html
│   ├── dashboard.css
│   └── dashboard.js
└── icons/
```

## Setup (required before use)

### 1. Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project (or select an existing one).
3. **APIs & Services → Library** → enable **Gmail API**.

### 2. OAuth Chrome extension client

1. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Application type: **Chrome extension**.
3. Load this extension in Chrome first (see below), then copy the **Extension ID** from `chrome://extensions`.
4. Paste the Extension ID into the OAuth client.
5. Copy the **Client ID** (ends with `.apps.googleusercontent.com`).

### 3. Configure manifest

Edit `manifest.json` and replace:

```json
"client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com"
```

with your real client ID.

### 4. Load in Chrome

1. Go to `chrome://extensions`.
2. Enable **Developer mode**.
3. **Load unpacked** → select the `gmail-funnel-extension` folder.
4. Click the extension icon → **Connect Gmail**.
5. Grant Gmail permissions when prompted.

## Usage

- **Popup** — Toggle automation, view stats, run funnel manually.
- **Dashboard** — Right-click extension → Options, or open from popup link.
- **Background** — Polls inbox every 2 minutes (configurable via `config.pollIntervalMinutes` in storage).

## Gmail labels

| Label | Purpose |
|-------|---------|
| `Funnel/Important` | High-priority formal mail (also starred) |
| `Funnel/Informal` | Casual / social tone |
| `Funnel/Urgent` | Deadline within 24 hours |
| `Funnel/Overdue` | Past due date |
| `Funnel/Deadline-YYYY-MM-DD` | Specific deadline date |

View sections in Gmail by clicking labels in the left sidebar.

## Privacy

- Processing runs locally in the extension; email text is not sent to third-party servers.
- OAuth tokens are managed by Chrome's `identity` API.
- Processed message IDs are stored locally to avoid re-processing.

## Development notes

- Classifiers use heuristics (no external AI API). You can swap in TensorFlow.js or an API later in `classifier/*.js`.
- Default inbox query: `in:inbox newer_than:7d` (see `email-handler.js`).
- Adjust spam sensitivity in popup toggles / `config.spamThreshold` (default `0.65`).

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `bad client id` | Client ID must match Chrome extension OAuth type and extension ID |
| `Not connected` | Click Connect Gmail; check Gmail API is enabled |
| No labels appear | Run funnel once; labels are created on first use |
| Too much spam deleted | Lower sensitivity by increasing `spamThreshold` in storage |

## License

MIT — use and modify freely.

