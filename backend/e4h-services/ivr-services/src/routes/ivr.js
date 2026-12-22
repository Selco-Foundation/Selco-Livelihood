const express = require('express');
const plivo = require('plivo');
const { pool } = require('../db');
const xml = require('../plivoXml');
const prompts = require('../prompts');
const speech = require('../services/speech');
const { sendTicketSms } = require('../services/sms');
const setu = require('../services/setu4livelihood');
const sarvam = require('../services/sarvam');
const location = require('../services/location');
const { contextPath } = require('../contextPath');
const {
    isValidIndianMobile,
    isUsableRecordingDuration,
    buildPlivoRecordingUrl,
    safeLogMessage,
} = require('../validation');

const router = express.Router();

const LANGUAGE_MAX_RETRIES = 2;
const DEFAULT_MAX_RETRIES = 1;
const LANGUAGE_MAP = { 1: 'en', 2: 'kn', 3: 'as', 4: 'hi', 5: 'or', 6: 'mr' };

function normalizePhone(raw) {
    return String(raw || '').replace(/^\+/, '');
}

// Setu4Livelihood stores Indian numbers without the country code, unlike Plivo's From.
function toLocalPhone(phone) {
    return phone.startsWith('91') && phone.length === 12 ? phone.slice(2) : phone;
}

// Public origin (scheme + host) that Plivo reaches us on, without the context path.
function publicOrigin(req) {
    return (process.env.BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

// Base for URLs we hand to Plivo (callbacks, audio); includes the context path.
function baseUrl(req) {
    return `${publicOrigin(req)}${contextPath}`;
}

function assetLabel(asset, assetTypeNames) {
    return assetTypeNames[asset.assetTypeID] || asset.assetTypeID || asset.name;
}

function verifyPlivoSignature(req, res, next) {
    const signature = req.get('X-Plivo-Signature-V3');
    const nonce = req.get('X-Plivo-Signature-V3-Nonce');

    if (!signature || !nonce) {
        console.error('Rejected request: missing Plivo signature headers');
        return res.sendStatus(403);
    }

    // originalUrl already contains the context path, so use the bare origin here.
    const url = `${publicOrigin(req)}${req.originalUrl}`;
    const isValid = plivo.validateV3Signature(
        'POST',
        url,
        nonce,
        process.env.PLIVO_AUTH_TOKEN,
        signature,
        req.body
    );

    if (!isValid) {
        console.error('Rejected request: invalid Plivo signature');
        return res.sendStatus(403);
    }

    return next();
}

router.use(verifyPlivoSignature);

async function markSession(callId, fields) {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setClause = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    await pool.query(
        `UPDATE call_sessions SET ${setClause} WHERE call_id = $1`,
        [callId, ...keys.map((k) => fields[k])]
    );
}

async function retryOrEnd({ req, res, retry, actionPath, innerPieces, language = 'en', noInput = false, onGiveUp, maxRetries = DEFAULT_MAX_RETRIES, numDigits = 1, errorPieces = null, giveUpPieces = null }) {
    if (retry >= maxRetries) {
        await onGiveUp();
        const byePieces = giveUpPieces || (errorPieces
            ? [...errorPieces, ...prompts.goodbyeNoInputPieces(language)]
            : prompts.goodbyeNoInputPieces(language));
        const byeXml = await speech.phraseXml(byePieces, language, baseUrl(req));
        return res.type('text/xml').send(xml.response(byeXml + xml.hangup()));
    }
    const actionUrl = `${baseUrl(req)}${actionPath}?retry=${retry + 1}`;
    const pieces = errorPieces
        ? [...errorPieces, ...innerPieces]
        : noInput
            ? prompts.noInputRetryPieces(language, innerPieces)
            : prompts.invalidRetryPieces(language, innerPieces);
    const speakEl = await speech.phraseXml(pieces, language, baseUrl(req));
    return res.type('text/xml').send(xml.response(
        xml.getDigits({ actionUrl, numDigits }, speakEl) + xml.redirect(actionUrl)
    ));
}

// Shared by explicit language selection and the "continue in saved language" path:
// persists the language, fetches the caller's real assets, and responds with the
// asset menu (or the no-assets message if the facility has none registered).
async function presentAssetMenu({ req, res, callId, facilityId, language }) {
    await markSession(callId, { language });

    const assets = await setu.findAssetsByFacility(facilityId);

    if (assets.length === 0) {
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.noAssetsPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }

    const assetTypeNames = await setu.findAssetTypeNames();
    const actionUrl = `${baseUrl(req)}/ivr/asset?retry=0`;
    const speakEl = await speech.phraseXml(
        prompts.assetSelectionPieces(
            assets.map((asset) => ({ asset_name: assetLabel(asset, assetTypeNames) })),
            language
        ),
        language,
        baseUrl(req)
    );
    return res.type('text/xml').send(xml.response(
        xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
    ));
}

async function findRegisteredCaller(phoneNumber) {
    const localPhone = toLocalPhone(normalizePhone(phoneNumber));
    const realUser = await setu.findUserByPhone(localPhone);
    if (!realUser) return null;

    const facility = await setu.findFacilityByPhone(localPhone);
    if (!facility) return null;
    return { realUser, facility };
}

async function findSavedRegisteredCaller(phoneNumber) {
    const { rows } = await pool.query(
        `SELECT u.id AS user_id, u.language, cs.facility_id
         FROM users u
         JOIN LATERAL (
             SELECT facility_id
             FROM call_sessions
             WHERE user_id = u.id AND facility_id IS NOT NULL
             ORDER BY started_at DESC
             LIMIT 1
         ) cs ON true
         WHERE u.phone_number = $1 AND u.language IS NOT NULL
         LIMIT 1`,
        [phoneNumber]
    );
    return rows[0] || null;
}

async function continueRegisteredFlow({ req, res, callId, phoneNumber, language, caller }) {
    const { rows } = await pool.query(
        `INSERT INTO users (name, phone_number, language, status) VALUES ($1, $2, $3, 'active')
         ON CONFLICT (phone_number) DO UPDATE SET name = EXCLUDED.name, language = EXCLUDED.language
         RETURNING id`,
        [caller.realUser.user.name, phoneNumber, language]
    );

    await markSession(callId, {
        phone_number: phoneNumber,
        user_id: rows[0].id,
        facility_id: caller.facility?.facility_id || null,
        language,
    });

    if (!caller.facility) {
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.noAssetsPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }

    return presentAssetMenu({ req, res, callId, facilityId: caller.facility.facility_id, language });
}

async function startUnregisteredFlow({ req, res, callId, language, knowsSelco, enteredPhoneNumber = null }) {
    const { rows } = await pool.query(
        'SELECT phone_number FROM call_sessions WHERE call_id = $1',
        [callId]
    );
    await pool.query(
        `INSERT INTO unregistered_requests
            (call_id, phone_number, entered_phone_number, knows_selco, language)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (call_id) DO UPDATE SET
            entered_phone_number = EXCLUDED.entered_phone_number,
            knows_selco = EXCLUDED.knows_selco,
            language = EXCLUDED.language,
            updated_at = now()`,
        [callId, rows[0].phone_number, enteredPhoneNumber, knowsSelco, language]
    );

    const actionUrl = `${baseUrl(req)}/ivr/unregistered/pincode?retry=0`;
    const speakEl = await speech.phraseXml(prompts.pincodePieces(language), language, baseUrl(req));
    return res.type('text/xml').send(xml.response(
        xml.getDigits({ actionUrl, numDigits: 6 }, speakEl) + xml.redirect(actionUrl)
    ));
}

async function findPreviousUnregisteredRequest(phoneNumber) {
    const localPhone = toLocalPhone(normalizePhone(phoneNumber));
    const { rows } = await pool.query(
        `SELECT * FROM unregistered_requests
         WHERE phone_number = ANY($1) AND status IN ('PROCESSING', 'COMPLETED')
         ORDER BY created_at DESC LIMIT 1`,
        [[normalizePhone(phoneNumber), localPhone]]
    );
    return rows[0] || null;
}

async function startRepeatedUnregisteredFlow({ req, res, callId, phoneNumber, language, previousRequest }) {
    await pool.query(
        `INSERT INTO unregistered_requests
            (call_id, phone_number, entered_phone_number, knows_selco, language,
             pincode, country, state, district, postal_response)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
            callId,
            phoneNumber,
            previousRequest.entered_phone_number,
            previousRequest.knows_selco,
            language,
            previousRequest.pincode,
            previousRequest.country,
            previousRequest.state,
            previousRequest.district,
            JSON.stringify(previousRequest.postal_response),
        ]
    );

    const actionUrl = `${baseUrl(req)}/ivr/unregistered/recording?retry=0`;
    const speakEl = await speech.phraseXml(
        prompts.recordConcernPieces(language),
        language,
        baseUrl(req)
    );
    return res.type('text/xml').send(xml.response(speakEl + xml.record({ actionUrl })));
}

async function retryRegisteredNumber({ req, res, callId, language, retry, reasonPieces }) {
    if (retry >= 1) {
        await markSession(callId, { status: 'ABANDONED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(
            [...reasonPieces, ...prompts.mobileVerificationFailedPieces(language)],
            language,
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }

    const actionUrl = `${baseUrl(req)}/ivr/unregistered/registered-number?retry=1`;
    const speakEl = await speech.phraseXml(
        [...reasonPieces, ...prompts.registeredNumberPieces(language)],
        language,
        baseUrl(req)
    );
    return res.type('text/xml').send(xml.response(
        xml.getDigits({ actionUrl, numDigits: 11, timeout: 10 }, speakEl) + xml.redirect(actionUrl)
    ));
}

async function fetchRecording(recordingId) {
    const recordingUrl = buildPlivoRecordingUrl(
        process.env.PLIVO_MEDIA_BASE_URL || 'https://media.plivo.com',
        process.env.PLIVO_AUTH_ID,
        recordingId
    );
    const credentials = Buffer.from(`${process.env.PLIVO_AUTH_ID}:${process.env.PLIVO_AUTH_TOKEN}`).toString('base64');
    const response = await fetch(recordingUrl, {
        redirect: 'error',
        headers: { Authorization: `Basic ${credentials}` },
    });
    if (!response.ok) throw new Error(`Recording download failed (${response.status})`);
    return Buffer.from(await response.arrayBuffer());
}

async function processRecording(callId, recordingUrl, recordingId, language) {
    let remoteCreated = false;
    try {
        const audio = await fetchRecording(recordingId);
        const safeId = String(recordingId || callId).replace(/[^a-zA-Z0-9_-]/g, '');
        const fileStoreId = await setu.uploadIvrRecording(audio, `${safeId}.mp3`);
        const { rows } = await pool.query(
            'SELECT * FROM unregistered_requests WHERE call_id = $1',
            [callId]
        );
        if (!rows[0]) throw new Error('Unregistered request was not found locally');

        remoteCreated = setu.isRemoteUnregisteredRequestCreated(rows[0]);
        if (remoteCreated) {
            await setu.updateUnregisteredRequest({
                callId,
                recordingFileStoreId: fileStoreId,
                status: 'PROCESSING',
            });
        } else {
            await setu.createUnregisteredRequest(setu.buildUnregisteredRequest(rows[0], fileStoreId));
        }
        remoteCreated = true;
        await pool.query(
            `UPDATE unregistered_requests SET status = 'PROCESSING', failure_reason = NULL, updated_at = now()
             WHERE call_id = $1`,
            [callId]
        );

        const transcripts = await sarvam.transcribe(audio, language);
        if (transcripts.incomplete) {
            await setu.updateUnregisteredRequest({
                callId,
                transcriptOriginal: transcripts.transcriptOriginal,
                transcriptEnglish: transcripts.transcriptEnglish,
                status: 'PROCESSING',
            });
            await pool.query(
                `UPDATE unregistered_requests SET
                    transcript_original = $2,
                    transcript_english = $3,
                    updated_at = now()
                 WHERE call_id = $1`,
                [callId, transcripts.transcriptOriginal, transcripts.transcriptEnglish]
            );
            return { ok: false, noInput: false, incomplete: true };
        }
        await setu.updateUnregisteredRequest({
            callId,
            transcriptOriginal: transcripts.transcriptOriginal,
            transcriptEnglish: transcripts.transcriptEnglish,
            status: 'COMPLETED',
        });

        await pool.query(
            `UPDATE unregistered_requests SET
                transcript_original = $2,
                transcript_english = $3,
                status = 'COMPLETED',
                updated_at = now()
             WHERE call_id = $1`,
            [callId, transcripts.transcriptOriginal, transcripts.transcriptEnglish]
        );
        console.log('Unregistered request processed', { callId });
        return { ok: true, noInput: false };
    } catch (err) {
        console.error('Unregistered request processing failed', { callId, error: safeLogMessage(err) });
        const noInput = err.message === 'Sarvam STT returned no transcript'
            || err.message === 'Sarvam STT returned no meaningful transcript';
        const retryable = noInput;
        if (remoteCreated && !retryable) {
            await setu.updateUnregisteredRequest({
                callId,
                status: 'FAILED',
                failureReason: err.message,
            }).catch((updateErr) => console.error('Unregistered failure update failed', {
                callId,
                error: safeLogMessage(updateErr),
            }));
        }
        if (!retryable) {
            await pool.query(
                `UPDATE unregistered_requests SET status = 'FAILED', failure_reason = $2, updated_at = now()
                 WHERE call_id = $1`,
                [callId, err.message]
            );
        }
        return {
            ok: false,
            noInput,
            incomplete: false,
        };
    }
}

async function retryRecordingOrEnd({
    req,
    res,
    callId,
    language,
    retry,
    retryPieces = null,
    failureReason = 'No valid concern was recorded',
}) {
    if (retry < DEFAULT_MAX_RETRIES) {
        await pool.query(
            `UPDATE unregistered_requests SET
                status = CASE WHEN status = 'PROCESSING' THEN status ELSE 'COLLECTING' END,
                failure_reason = NULL, updated_at = now()
             WHERE call_id = $1`,
            [callId]
        );
        const actionUrl = `${baseUrl(req)}/ivr/unregistered/recording?retry=${retry + 1}`;
        const pieces = retryPieces || prompts.noInputRetryPieces(language, prompts.recordConcernPieces(language));
        const speakEl = await speech.phraseXml(pieces, language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.record({ actionUrl })));
    }

    const { rows } = await pool.query(
        'SELECT status FROM unregistered_requests WHERE call_id = $1',
        [callId]
    );
    if (setu.isRemoteUnregisteredRequestCreated(rows[0] || {})) {
        await setu.updateUnregisteredRequest({
            callId,
            status: 'FAILED',
            failureReason,
        }).catch((err) => console.error('Unregistered failure update failed', {
            callId,
            error: safeLogMessage(err),
        }));
    }
    await pool.query(
        `UPDATE unregistered_requests SET status = 'FAILED', failure_reason = $2, updated_at = now()
         WHERE call_id = $1`,
        [callId, failureReason]
    );
    await markSession(callId, { status: 'FAILED', ended_at: new Date() });
    const speakEl = await speech.phraseXml(
        prompts.recordingTooShortPieces(language),
        language,
        baseUrl(req)
    );
    return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
}

// Step 1: Plivo Answer URL, incoming call entry point.
router.post('/answer', async (req, res) => {
    const callId = req.body.CallUUID;
    const phoneNumber = normalizePhone(req.body.From);

    try {
        await pool.query(
            `INSERT INTO call_sessions (call_id, phone_number, status)
             VALUES ($1, $2, 'IN_PROGRESS')
             ON CONFLICT (call_id) DO NOTHING`,
            [callId, phoneNumber]
        );

        const savedCaller = await findSavedRegisteredCaller(phoneNumber);
        if (savedCaller) {
            await markSession(callId, {
                user_id: savedCaller.user_id,
                facility_id: savedCaller.facility_id,
                language: savedCaller.language,
            });

            const actionUrl = `${baseUrl(req)}/ivr/language-confirm?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.welcomeBackPieces(savedCaller.language),
                savedCaller.language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        const actionUrl = `${baseUrl(req)}/ivr/language?retry=0`;
        const speakEl = await speech.phraseXml(prompts.welcomeLanguagePieces(), 'en', baseUrl(req));
        return res.type('text/xml').send(xml.response(
            xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
        ));
    } catch (err) {
        console.error('answer error', err);
        const speakEl = await speech.phraseXml(
            prompts.genericErrorPieces('en'),
            'en',
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

// Step 2: language selection
router.post('/language', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    const language = LANGUAGE_MAP[digits];

    if (digits === '9') {
        const actionUrl = `${baseUrl(req)}/ivr/language?retry=0`;
        const speakEl = await speech.phraseXml(prompts.welcomeLanguagePieces(), 'en', baseUrl(req));
        return res.type('text/xml').send(xml.response(
            xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
        ));
    }

    if (!language) {
        return retryOrEnd({
            req,
            res,
            retry,
            actionPath: '/ivr/language',
            innerPieces: prompts.welcomeLanguagePieces(),
            noInput: !digits,
            maxRetries: LANGUAGE_MAX_RETRIES,
            onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
        });
    }

    try {
        const { rows: sessionRows } = await pool.query(
            'SELECT phone_number FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        const phoneNumber = sessionRows[0].phone_number;
        await markSession(callId, { language });
        const caller = await findRegisteredCaller(phoneNumber);

        if (caller) {
            return await continueRegisteredFlow({ req, res, callId, phoneNumber, language, caller });
        }

        const previousRequest = await findPreviousUnregisteredRequest(phoneNumber);
        if (previousRequest) {
            const actionUrl = `${baseUrl(req)}/ivr/unregistered/existing?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.existingUnregisteredPieces(language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        const actionUrl = `${baseUrl(req)}/ivr/unregistered/selco?retry=0`;
        const speakEl = await speech.phraseXml(prompts.selcoKnowledgePieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(
            xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
        ));
    } catch (err) {
        console.error('language error', err);
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const errorLanguage = language || 'en';
        const speakEl = await speech.phraseXml(
            prompts.genericErrorPieces(errorLanguage),
            errorLanguage,
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

router.post('/unregistered/existing', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows } = await pool.query(
            'SELECT language, phone_number FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        language = rows[0].language || 'en';
        const phoneNumber = rows[0].phone_number;

        if (digits === '9') {
            const actionUrl = `${baseUrl(req)}/ivr/unregistered/existing?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.existingUnregisteredPieces(language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        if (digits === '1') {
            const previousRequest = await findPreviousUnregisteredRequest(phoneNumber);
            if (!previousRequest) throw new Error('Previous unregistered request was not found');
            return await startRepeatedUnregisteredFlow({
                req,
                res,
                callId,
                phoneNumber,
                language,
                previousRequest,
            });
        }

        if (digits === '2') {
            await markSession(callId, { status: 'COMPLETED', ended_at: new Date() });
            const speakEl = await speech.phraseXml(
                prompts.goodbyePieces(language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
        }

        return await retryOrEnd({
            req,
            res,
            retry,
            actionPath: '/ivr/unregistered/existing',
            innerPieces: prompts.existingUnregisteredPieces(language),
            language,
            noInput: !digits,
            onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
        });
    } catch (err) {
        console.error('Existing unregistered request error', { callId, error: safeLogMessage(err) });
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

router.post('/unregistered/selco', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows } = await pool.query(
            'SELECT language FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        language = rows[0].language || 'en';

        if (digits === '9') {
            const actionUrl = `${baseUrl(req)}/ivr/unregistered/selco?retry=0`;
            const speakEl = await speech.phraseXml(prompts.selcoKnowledgePieces(language), language, baseUrl(req));
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        if (digits === '1') {
            const actionUrl = `${baseUrl(req)}/ivr/unregistered/registered-number?retry=0`;
            const speakEl = await speech.phraseXml(prompts.registeredNumberPieces(language), language, baseUrl(req));
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl, numDigits: 11, timeout: 10 }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        if (digits === '2') {
            return startUnregisteredFlow({ req, res, callId, language, knowsSelco: false });
        }

        return retryOrEnd({
            req,
            res,
            retry,
            actionPath: '/ivr/unregistered/selco',
            innerPieces: prompts.selcoKnowledgePieces(language),
            language,
            noInput: !digits,
            onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
        });
    } catch (err) {
        console.error('SELCO selection error', { callId, error: safeLogMessage(err) });
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

router.post('/unregistered/registered-number', async (req, res) => {
    const callId = req.body.CallUUID;
    const enteredPhoneNumber = String(req.body.Digits || '').replace(/\D/g, '');
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows } = await pool.query(
            'SELECT language, phone_number FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        language = rows[0].language || 'en';
        console.log('Registered number submitted', {
            callId,
            digitCount: enteredPhoneNumber.length,
            retry,
        });
        if (!isValidIndianMobile(enteredPhoneNumber)) {
            return retryRegisteredNumber({
                req,
                res,
                callId,
                language,
                retry,
                reasonPieces: prompts.invalidMobileNumberPieces(language),
            });
        }

        if (toLocalPhone(normalizePhone(rows[0].phone_number)) === enteredPhoneNumber) {
            console.log('Entered number matches unregistered caller', { callId });
            return startUnregisteredFlow({
                req,
                res,
                callId,
                language,
                knowsSelco: true,
                enteredPhoneNumber,
            });
        }

        const caller = await findRegisteredCaller(enteredPhoneNumber);
        console.log('Registered number lookup completed', { callId, found: Boolean(caller) });

        if (caller) {
            return continueRegisteredFlow({
                req,
                res,
                callId,
                phoneNumber: enteredPhoneNumber,
                language,
                caller,
            });
        }

        return startUnregisteredFlow({
            req,
            res,
            callId,
            language,
            knowsSelco: true,
            enteredPhoneNumber,
        });
    } catch (err) {
        console.error('Registered number check error', { callId, error: safeLogMessage(err) });
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

router.post('/unregistered/pincode', async (req, res) => {
    const callId = req.body.CallUUID;
    const pincode = String(req.body.Digits || '');
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows } = await pool.query(
            'SELECT language FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        language = rows[0].language || 'en';
        console.log('PIN submitted', { callId, digitCount: pincode.length, retry });
        let foundLocation = null;

        if (/^\d{6}$/.test(pincode)) {
            try {
                foundLocation = await location.findByPincode(pincode);
            } catch (err) {
                console.log('PIN not found', { callId, retry, error: safeLogMessage(err) });
            }
        }

        if (!foundLocation) {
            const errorPieces = pincode
                ? /^\d{6}$/.test(pincode)
                    ? prompts.pincodeNotFoundPieces(language)
                    : prompts.invalidPincodePieces(language)
                : null;
            return retryOrEnd({
                req,
                res,
                retry,
                actionPath: '/ivr/unregistered/pincode',
                innerPieces: prompts.pincodePieces(language),
                language,
                noInput: !pincode,
                numDigits: 6,
                maxRetries: 2,
                errorPieces,
                giveUpPieces: errorPieces
                    ? [...errorPieces, ...prompts.mobileVerificationFailedPieces(language)]
                    : null,
                onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
            });
        }

        await pool.query(
            `UPDATE unregistered_requests SET
                pincode = $2, country = $3, state = $4, district = $5,
                postal_response = $6, updated_at = now()
             WHERE call_id = $1`,
            [callId, pincode, foundLocation.country, foundLocation.state, foundLocation.district, JSON.stringify(foundLocation.raw)]
        );

    const actionUrl = `${baseUrl(req)}/ivr/unregistered/recording?retry=0`;
        const [locationXml, concernXml] = await Promise.all([
            speech.phraseXml(
                prompts.locationFoundPieces(foundLocation.state, foundLocation.district, language),
                language,
                baseUrl(req)
            ),
            speech.phraseXml(prompts.recordConcernPieces(language), language, baseUrl(req)),
        ]);
        return res.type('text/xml').send(xml.response(
            locationXml + concernXml + xml.record({ actionUrl })
        ));
    } catch (err) {
        console.error('Unregistered PIN error', { callId, error: safeLogMessage(err) });
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

router.post('/unregistered/recording', async (req, res) => {
    const callId = req.body.CallUUID;
    const recordingUrl = req.body.RecordUrl;
    const recordingId = req.body.RecordingID;
    const recordingDuration = parseInt(req.body.RecordingDuration || '0', 10);
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows } = await pool.query(
            'SELECT language FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        language = rows[0].language || 'en';
        if (!recordingUrl) {
            return retryRecordingOrEnd({ req, res, callId, language, retry });
        }

        if (!isUsableRecordingDuration(recordingDuration)) {
            return retryRecordingOrEnd({ req, res, callId, language, retry });
        }

        await pool.query(
            `UPDATE unregistered_requests SET
                recording_id = $2, recording_url = $3, recording_duration = $4,
                updated_at = now()
             WHERE call_id = $1`,
            [callId, recordingId, recordingUrl, recordingDuration]
        );
        const processed = await processRecording(callId, recordingUrl, recordingId, language);

        if (processed.noInput) {
            return retryRecordingOrEnd({ req, res, callId, language, retry });
        }

        if (processed.incomplete) {
            return retryRecordingOrEnd({
                req,
                res,
                callId,
                language,
                retry,
                retryPieces: prompts.incompleteConcernPieces(language),
                failureReason: 'Caller asset and concern were missing',
            });
        }

        if (!processed.ok) {
            await markSession(callId, { status: 'FAILED', ended_at: new Date() });
            const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
            return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
        }

        await markSession(callId, { status: 'COMPLETED', ended_at: new Date() });

        const speakEl = await speech.phraseXml(
            prompts.callbackConfirmationPieces(language),
            language,
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    } catch (err) {
        console.error('Recording callback error', { callId, error: safeLogMessage(err) });
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

// Step 2b: returning caller confirms or changes their saved language preference.
router.post('/language-confirm', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    let savedLanguage = 'en';

    try {
        const { rows: sessionRows } = await pool.query(
            'SELECT cs.facility_id, u.language AS saved_language FROM call_sessions cs ' +
                'JOIN users u ON u.id = cs.user_id WHERE cs.call_id = $1',
            [callId]
        );
        const { facility_id: facilityId, saved_language: savedLanguageFromDb } = sessionRows[0];
        savedLanguage = savedLanguageFromDb || 'en';

        if (digits === '9') {
            const actionUrl = `${baseUrl(req)}/ivr/language-confirm?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.welcomeBackPieces(savedLanguage),
                savedLanguage,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        if (digits === '1') {
            return await presentAssetMenu({ req, res, callId, facilityId, language: savedLanguage });
        }

        if (digits === '2') {
            // Change language: same as a brand-new caller's full language menu.
            const actionUrl = `${baseUrl(req)}/ivr/language?retry=0`;
            const speakEl = await speech.phraseXml(prompts.welcomeLanguagePieces(), 'en', baseUrl(req));
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        return retryOrEnd({
            req,
            res,
            retry,
            actionPath: '/ivr/language-confirm',
            innerPieces: prompts.welcomeBackPieces(savedLanguage),
            language: savedLanguage,
            noInput: !digits,
            onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
        });
    } catch (err) {
        console.error('language-confirm error', err);
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(
            prompts.genericErrorPieces(savedLanguage),
            savedLanguage,
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

// Step 3: asset selection
router.post('/asset', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows: sessionRows } = await pool.query(
            'SELECT facility_id, language FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        ({ language } = sessionRows[0]);
        const facilityId = sessionRows[0].facility_id;

        const assets = await setu.findAssetsByFacility(facilityId);
        const assetTypeNames = await setu.findAssetTypeNames();
        const assetMenu = assets.map((asset) => ({ asset_name: assetLabel(asset, assetTypeNames) }));

        if (digits === '9' && assets.length < 9) {
            const actionUrl = `${baseUrl(req)}/ivr/asset?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.assetSelectionPieces(assetMenu, language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        const index = parseInt(digits, 10) - 1;
        const selected = assets[index];

        if (!selected) {
            return retryOrEnd({
                req,
                res,
                retry,
                actionPath: '/ivr/asset',
                innerPieces: prompts.assetSelectionPieces(assetMenu, language),
                language,
                noInput: !digits,
                onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
            });
        }

        await markSession(callId, {
            asset_type: selected.assetTypeID,
            asset_name: assetLabel(selected, assetTypeNames),
            setu_asset_id: selected.assetId,
            boundary_code: selected.boundaryCode,
        });

        const issueTypes = await setu.findIssueTypes(selected.assetTypeID);

        const actionUrl = `${baseUrl(req)}/ivr/issue?retry=0`;
        const speakEl = await speech.phraseXml(
            prompts.issueSelectionPieces(issueTypes.map((x) => ({ issue_name: x.name })), language),
            language,
            baseUrl(req)
        );
        return res.type('text/xml').send(xml.response(
            xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
        ));
    } catch (err) {
        console.error('asset error', err);
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.genericErrorPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

// Step 4: issue selection -> duplicate check -> ticket creation -> SMS
router.post('/issue', async (req, res) => {
    const callId = req.body.CallUUID;
    const digits = req.body.Digits;
    const retry = parseInt(req.query.retry || '0', 10);
    let language = 'en';

    try {
        const { rows: sessionRows } = await pool.query(
            'SELECT language, asset_type, setu_asset_id, boundary_code, facility_id, phone_number ' +
                'FROM call_sessions WHERE call_id = $1',
            [callId]
        );
        const {
            asset_type: assetType,
            setu_asset_id: setuAssetId,
            boundary_code: boundaryCode,
            facility_id: facilityId,
            phone_number: phoneNumber,
        } = sessionRows[0];
        ({ language } = sessionRows[0]);

        const issueTypes = await setu.findIssueTypes(assetType);

        if (digits === '9' && issueTypes.length < 9) {
            const actionUrl = `${baseUrl(req)}/ivr/issue?retry=0`;
            const speakEl = await speech.phraseXml(
                prompts.issueSelectionPieces(issueTypes.map((x) => ({ issue_name: x.name })), language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                xml.getDigits({ actionUrl }, speakEl) + xml.redirect(actionUrl)
            ));
        }

        const index = parseInt(digits, 10) - 1;
        const selectedIssue = issueTypes[index];

        if (!selectedIssue) {
            return retryOrEnd({
                req,
                res,
                retry,
                actionPath: '/ivr/issue',
                innerPieces: prompts.issueSelectionPieces(issueTypes.map((x) => ({ issue_name: x.name })), language),
                language,
                noInput: !digits,
                onGiveUp: () => markSession(callId, { status: 'ABANDONED', ended_at: new Date() }),
            });
        }

        await markSession(callId, { issue_code: selectedIssue.serviceCode, issue_name: selectedIssue.name });

        // Check Setu first because it is the source of truth for existing tickets.
        const existingSetuTicket = await setu.findOpenTicketByAssetAndIssue(
            toLocalPhone(normalizePhone(phoneNumber)),
            setuAssetId,
            selectedIssue.serviceCode
        );
        const announceExistingTicket = async ({ incidentId, applicationStatus }) => {
            await markSession(callId, {
                status: 'COMPLETED',
                ended_at: new Date(),
                setu_ticket_id: incidentId,
            });
            const speakEl = await speech.phraseXml(
                prompts.existingTicketPieces(incidentId, applicationStatus, language),
                language,
                baseUrl(req)
            );
            return res.type('text/xml').send(xml.response(
                speakEl + xml.wait(1) + xml.hangup()
            ));
        };

        if (existingSetuTicket) {
            return announceExistingTicket(existingSetuTicket.incident);
        }

        if (!setuAssetId || !boundaryCode) {
            throw new Error('Selected asset is missing its Setu asset ID or boundary code');
        }

        const employee = await setu.findUserByPhone(toLocalPhone(normalizePhone(phoneNumber)));
        const setuUser = employee && employee.user;
        if (!setuUser) throw new Error('Could not load the Setu reporter details');

        const reporter = {
            id: setuUser.id,
            uuid: setuUser.uuid,
            userName: setuUser.userName,
            name: setuUser.name,
            mobileNumber: setuUser.mobileNumber,
            emailId: setuUser.emailId || null,
            locale: setuUser.locale || null,
            type: setuUser.type,
            roles: setuUser.roles,
            active: setuUser.active,
            tenantId: setuUser.tenantId,
            permanentCity: setuUser.permanentCity || null,
        };

        let setuIncident;
        try {
            setuIncident = await setu.createTicket({
                userInfo: reporter,
                incident: {
                    tenantId: process.env.SETU_TENANT_ID,
                    facilityId,
                    assetId: setuAssetId,
                    incidentType: selectedIssue.serviceCode,
                    boundaryCode,
                    comments: '',
                    entryChannel: 'IVR_WHATSAPP',
                    reporter: {
                        uuid: reporter.uuid,
                        userName: reporter.userName,
                        name: reporter.name,
                        tenantId: reporter.tenantId,
                        type: reporter.type,
                    },
                },
            });
        } catch (createErr) {
            // Setu rejects a duplicate the pre-check above missed (e.g. two calls at once);
            // tell the caller about the existing ticket instead of "ticket failed".
            const duplicate = setu.duplicateTicketFromError(createErr);
            if (duplicate) {
                return announceExistingTicket(duplicate);
            }
            throw createErr;
        }
        const setuTicketId = setuIncident.incidentId;

        await markSession(callId, {
            setu_ticket_id: setuTicketId,
            status: 'COMPLETED',
            ended_at: new Date(),
        });

        // Fire SMS without blocking the voice response; outcome is logged either way.
        sendTicketSms({ callId, phoneNumber, setuTicketId }).catch(
            (err) => console.error('sms dispatch error', err)
        );

        const speakEl = await speech.phraseXml(
            prompts.ticketCreatedPieces(setuTicketId, language),
            language,
            baseUrl(req),
            { storage: 'filestore' }
        );
        return res.type('text/xml').send(xml.response(
            speakEl + xml.wait(1) + xml.hangup()
        ));
    } catch (err) {
        console.error('issue/ticket error', err);
        await markSession(callId, { status: 'FAILED', ended_at: new Date() });
        const speakEl = await speech.phraseXml(prompts.ticketFailedPieces(language), language, baseUrl(req));
        return res.type('text/xml').send(xml.response(speakEl + xml.hangup()));
    }
});

// Plivo call status / hangup webhook, catches calls the user abandoned mid-flow.
router.post('/status', async (req, res) => {
    const callId = req.body.CallUUID;
    try {
        await pool.query(
            `UPDATE call_sessions
             SET status = CASE WHEN status = 'IN_PROGRESS' THEN 'ABANDONED' ELSE status END,
                 ended_at = COALESCE(ended_at, now())
             WHERE call_id = $1`,
            [callId]
        );
    } catch (err) {
        console.error('status webhook error', err);
    }
    res.sendStatus(200);
});

module.exports = router;
