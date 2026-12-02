# Setu4Livelihood IVR

Node.js IVR backend for Plivo calls. A registered caller selects a language, asset, and issue. The backend reads user, facility, asset, and issue data from Setu4Livelihood and currently creates tickets in the local PostgreSQL database.

## Stack

- Node.js and Express
- PostgreSQL
- Plivo for calls, IVR XML, and SMS attempts
- Setu4Livelihood APIs for user, facility, asset, and issue data
- Sarvam AI for translation and text-to-speech
- ElevenLabs as the fallback TTS provider

## Setup

1. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

   The database is initialized with `db/schema.sql` and `db/seed.sql` on the first start.

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env` from `.env.example` and add the required database, Plivo, Setu, Sarvam, and TTS settings.

4. Start the backend:

   ```bash
   npm run dev
   ```

5. Expose the server through a public HTTPS URL, such as an ngrok tunnel, and set that URL as `BASE_URL`.

6. Configure the Plivo number:

   ```text
   Answer URL: {BASE_URL}/ivr/answer
   Hangup/status URL: {BASE_URL}/ivr/status
   ```

## IVR flow

```text
Call
→ verify caller
→ find facility
→ fetch assets
→ select language
→ select asset
→ fetch issues for the asset
→ select issue
→ check for an open duplicate ticket
→ create a local ticket
→ speak the ticket number
```

Setu4Livelihood is currently read through its APIs. The ticket-creation API will replace the local ticket insert when write access and the final API details are available.

## Main files

```text
src/index.js                         Express app entry point
src/routes/ivr.js                    IVR routes and call flow
src/services/setu4livelihood.js      Setu4Livelihood API calls
src/services/speech.js                TTS provider selection
src/services/sarvam.js                Sarvam translation and TTS
src/services/tts.js                   ElevenLabs TTS fallback
src/services/sms.js                   Ticket SMS attempt and logging
src/plivoXml.js                       Plivo XML helpers
src/prompts.js                        IVR prompt text
src/db.js                             PostgreSQL connection
db/schema.sql                         Local database schema
db/migrations/                        Database migrations
```

## Local test data

`db/seed.sql` is used only to create local test users, assets, and issue types. Replace its phone numbers with test values before using it. It is not the source of Setu4Livelihood production data.

## Current limitations

- Ticket creation is local until Setu write access is available.
- SMS through the Plivo India account may fail; failures are logged.
- The IVR uses keypad input. Speech recognition is not implemented.
- Some translated prompt text needs language review before production use.
