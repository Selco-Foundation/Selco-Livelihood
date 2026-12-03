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

   The database is initialized with `db/schema.sql` and `db/seed.sql` on the first start. Deployed environments use the Flyway migrations instead; see [Database migrations](#database-migrations).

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
db/migration/main/                    Flyway migrations (source of truth for deployed databases)
db/Dockerfile, db/migrate.sh          Migration image (selcohub/ivr-services-db-lh)
db/schema.sql                         Local docker-compose schema only
db/migrations/                        Old migrations, kept for reference; do not add new files here
```

## Database migrations

Deployed databases are migrated by the `ivr-services-db` image, which runs Flyway with `-baselineOnMigrate=true -outOfOrder=true`. The GitHub workflow builds and pushes it together with the app image.

To change the schema:

1. Add a new file to `db/migration/main/` named `V<yyyyMMddHHmmss>__<short_description>.sql`, for example `V20261215103000__add_call_sessions_end_reason.sql`. Use the current time so versions stay unique across branches.
2. Never edit or rename a migration after it has been merged. Flyway stores a checksum for each applied file, and a changed file makes every later deployment fail. Fix mistakes with a new migration.
3. Write each migration so it can be applied on its own. Because `outOfOrder=true` is set, a migration from an older branch can run after newer ones. Don't rely on another migration having run immediately before it.
4. Prefer idempotent SQL (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`) so a partly migrated database can be repaired by running the image again.
5. Keep migrations backward compatible with the running app. The migration runs before the new app version starts, so add columns as nullable or with a default, and remove columns only in a later release once no code uses them.
6. Don't put test or seed data in migrations. `db/seed.sql` is for local use only.
7. Until local setup moves to Flyway, apply the same change to `db/schema.sql` so `docker compose` creates a matching database.

To test a migration locally against the compose database:

```bash
docker build -t ivr-services-db ./db
docker run --rm --network host \
  -e DB_URL=jdbc:postgresql://localhost:15432/setu_ivr \
  -e SCHEMA_TABLE=ivr_services_schema \
  -e FLYWAY_USER=setu -e FLYWAY_PASSWORD=setu_password \
  -e FLYWAY_LOCATIONS=filesystem:/flyway/sql \
  ivr-services-db
```

Run it twice: the second run should report that the schema is up to date.

## Local test data

`db/seed.sql` is used only to create local test users, assets, and issue types. Replace its phone numbers with test values before using it. It is not the source of Setu4Livelihood production data.

## Current limitations

- Ticket creation is local until Setu write access is available.
- SMS through the Plivo India account may fail; failures are logged.
- The IVR uses keypad input. Speech recognition is not implemented.
- Some translated prompt text needs language review before production use.
