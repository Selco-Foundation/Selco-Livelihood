# Setu4Livelihood IVR Backend, API Documentation

## 1. Document covers

This document explains how the IVR backend works. Plivo does not contain any of the decision making logic. Plivo only connects the phone call, plays audio, and detects which key the caller pressed. Every decision, such as checking if a number is registered, which menu to play next, and whether to create a ticket, happens inside our own backend server.

Plivo talks to our backend using webhooks. Plivo sends an HTTP request to one of our endpoints every time it needs to know what to do next, and our backend responds in XML format, which tells Plivo what to say and what to listen for.

## 2. End to end workflow

1. A registered user calls the Plivo number.
2. Plivo receives the call and sends a request to our `/ivr/answer` endpoint with the caller's phone number and a unique call ID.
3. Our backend checks the `users` table in the database for that phone number.
   - If not found, we reply with an audio message saying the number is not registered, then the call ends.
   - If found, we continue.
4. We check if this user already has a saved language preference from a previous call.
   - If yes, we play a short "welcome back" message asking them to press 1 to continue in that language or press 2 to change it.
   - If no, we play the full language selection menu.
5. Once the caller picks a language (or confirms their saved one), we save that choice and fetch the list of assets registered to that user from the `assets` table. We read that list back as a menu.
6. The caller picks an asset. We then fetch the list of issue types from the `issue_types` table and read that back as a menu.
7. The caller picks an issue. At this point we check the `tickets` table to see if an open ticket already exists for this exact user, asset, and issue combination.
   - If one exists, we read back the existing ticket number and its status, then the call ends. No new ticket is created.
   - If one does not exist, we create a new ticket, read back the new ticket number, and try to send a confirmation SMS. The call then ends.
8. Separately, Plivo also calls `/ivr/status` whenever a call ends, no matter how it ended. We use this to mark any call that was left unfinished as abandoned, so we always know the final outcome of every call.

Every step of this flow is tracked in a table called `call_sessions`, using the call ID Plivo gives us at the start.

## 3. Code structure

| File | What it does |
|---|---|
| `src/index.js` | Starts the server, loads the environment file, connects the routes, and serves the audio folders. |
| `src/routes/ivr.js` | The main logic. Every endpoint Plivo calls is defined here, including the full call flow, the signature check described in section 6, and the duplicate ticket check. |
| `src/plivoXml.js` | Small helper functions that build the XML replies Plivo expects, such as "play this audio" or "collect one key press." |
| `src/services/speech.js` | Decides, for any sentence that needs to be spoken, whether to use a pre recorded audio file or generate one automatically. |
| `src/services/audio.js` | Looks for a pre recorded audio file matching a given phrase and language. |
| `src/services/tts.js` | Talks to the ElevenLabs AI voice service to generate audio, and saves the result to disk so it is not generated again. |
| `src/services/sms.js` | Sends the confirmation Audio SMS through Plivo, and logs whether it succeeded or failed. |
| `src/prompts.js` | Holds all the spoken text, in every language, broken into small reusable pieces. |
| `src/db.js` | The single connection to the PostgreSQL database. |
| `db/schema.sql` | The definition of the six database tables. |

## 4. Endpoints

All of these are called by Plivo. They all receive data as form fields in the request body.

| Method | Path | Purpose | Handled in |
|---|---|---|---|
| POST | /ivr/answer | Checks if the number is registered and starts the language step. | `src/routes/ivr.js`, the `/answer` route |
| POST | /ivr/language | Handles the caller's language selection and moves to the asset menu. | `src/routes/ivr.js`, the `/language` route |
| POST | /ivr/language-confirm | Handles the "welcome back" choice, either continue in saved language or go to the full language menu. | `src/routes/ivr.js`, the `/language-confirm` route |
| POST | /ivr/asset | Handles the caller's asset selection and moves to the issue menu. | `src/routes/ivr.js`, the `/asset` route |
| POST | /ivr/issue | Handles the caller's issue selection, checks for duplicate tickets, creates a new ticket if needed, and triggers the SMS. | `src/routes/ivr.js`, the `/issue` route |
| POST | /ivr/status | Called by Plivo when the call ends. Used to mark abandoned calls. | `src/routes/ivr.js`, the `/status` route |
| GET | /audio/:language/:file | Plays pre recorded audio clips | `src/index.js`, the `/audio` static folder |
| GET | /audio-cache/:file | Plays audio clips that were generated automatically and saved for reuse. | `src/index.js`, the `/audio-cache` static folder |

The asset menu and the issue menu are built by the same shared function, `presentAssetMenu`, in `src/routes/ivr.js`, since both the "/language" route and the "/language-confirm" route need to do the exact same thing once a language is settled, either freshly chosen or confirmed from a saved preference.

## 5. Req & Res structure

Plivo sends to `/ivr/language` after a caller presses a key:

```
CallUUID=abc123
Digits=2
From=916361782350
```

Backend replies with:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <GetDigits action="https://our-server-url/ivr/asset" method="POST" numDigits="1" timeout="10" retries="1">
        <Play>https://our-server-url/audio/kannada/select_asset.mp3</Play>
        <Play>https://our-server-url/audio-cache/some-generated-clip.mp3</Play>
    </GetDigits>
</Response>
```


## 6. Database

The backend currently uses its own PostgreSQL database with six tables: `users`, `assets`, `issue_types`, `tickets`, `call_sessions`, and `sms_logs`.
