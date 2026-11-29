# Rosogolla 007 🍮

A Bengali voice companion prototype for elders on insulin. Built for the **India Runs on Voice** hackathon (Healthcare access).

> Prototype only. Not a medical device. It never advises doses or diagnoses. In an emergency, call **108**.

## The problem
Elders on insulin often can't remember whether they already took today's dose. A missed dose raises sugar. A double dose can drop it dangerously. Most diabetes apps need small English text, menus and typing, which is hard for an unwell or shaky 70-year-old. Their children usually live in other cities.

## What it does
Speak in Bengali (including Bengali-English mixed speech). The app replies aloud and on screen.

| Say | What happens |
|---|---|
| "সকালে ১০ ইউনিট নিলাম" | Reads the dose back, saves it after "হ্যাঁ" |
| "ইনসুলিন নিলাম কি?" | Answers from today's log |
| A second dose in the same slot | Asks to confirm, then flags it (never blocks) |
| "সুগার ১৮২" or "সুগার একশো বিরাশি" | Logs the reading |
| "লুচি আলুর দম খেলাম" | Logs the meal, no judgement |
| "আমাকে বাঁচাও", "ঘামছি", "বুকে ব্যথা" | Red screen, tap-to-call 108, mock family alert |

Also: Family tab (weekly Bengali summary), Doctor tab (one-page English summary), retry prompts for noisy or unclear speech, tap-button fallback after two misses, and demo buttons and a text box for testing without speaking Bengali.

## Run it (one command)
Needs Docker. No keys, no `.env`, no accounts.

```
docker compose up --build
```
Then open **http://localhost:8080** in Chrome. (`localhost` counts as a secure page, so the microphone works.)

Without Docker: serve the `public` folder with any static server and open it in Chrome.

## Tests
```
node tests/parser.test.js
```
Covers number words (including "একশো বিরাশি" = 182), Bengali and Roman phrases, the distress-first rule, and ambiguous input.

## Project layout
- `public/js/parser.js`: turns speech into an intent (pure functions, tested)
- `public/js/store.js`: the dose / sugar / meal log, kept in this browser's localStorage
- `public/js/app.js`: screens, speech in and out, the confirm-before-save flow
- `Dockerfile`, `docker-compose.yml`: serve the app with nginx

## Dependencies
Chrome's built-in speech recognition (it may send audio to the browser vendor to transcribe) and the device's Bengali text-to-speech. If either is missing, the app shows a message and the demo buttons still work. No API keys are used.

## Known limits
- Built by a non-developer with AI tools, so bugs are likely.
- Bengali recognition and voice output vary by device and browser.
- Number-word spellings come from written Bengali and may differ from what speech recognition returns; digits are the most reliable.
- Matching is keyword-based, not true accent modelling.
- Digests are rule-based, not AI-generated.
- Data stays in browser storage only; "Reset demo data" restores the fictional seed.

## Data and privacy
All data is fictional mock data. No real patient data, and no data from any employer, is used or stored anywhere.

## Roadmap
Test with real Bengali speakers, widen number and accent handling, engineer review, then an 8-week pilot with about 25 families through one or two Kolkata diabetes clinics.

## License
MIT. See `LICENSE`.
