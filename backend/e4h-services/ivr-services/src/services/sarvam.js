const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const xml = require('../plivoXml');
const setu = require('./setu4livelihood');
const { isMeaningfulTranscript, safeLogMessage } = require('../validation');

const CACHE_DIR = path.join(__dirname, '..', '..', 'audio_cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const TRANSLATION_CACHE_PATH = path.join(CACHE_DIR, 'translations.json');
const translationCache = fs.existsSync(TRANSLATION_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(TRANSLATION_CACHE_PATH, 'utf8'))
    : {};

const LANGUAGE_CODE = {
    en: 'en-IN',
    hi: 'hi-IN',
    kn: 'kn-IN',
    mr: 'mr-IN',
    or: 'od-IN',
    as: 'as-IN',
};
const TRANSLATE_LANGUAGE_CODE = { ...LANGUAGE_CODE, as: 'as-IN' };
const TRANSLATE_MODEL = { as: 'sarvam-translate:v1' };

const SPEAKER = 'shubh';
const PACE = 0.93;

async function speechToText(audio, language, mode = 'transcribe') {
    const form = new FormData();
    form.append('file', new Blob([audio], { type: 'audio/mpeg' }), 'recording.mp3');
    form.append('model', 'saaras:v4');
    form.append('language_code', LANGUAGE_CODE[language] || 'unknown');
    form.append('mode', mode);

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        headers: { 'api-subscription-key': process.env.SARVAM_API_KEY },
        body: form,
    });

    if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`Sarvam STT failed (${response.status}): ${body}`);
    }

    const result = await response.json();
    if (!result.transcript?.trim()) throw new Error('Sarvam STT returned no transcript');
    return result.transcript.trim();
}

async function transcribe(audio, language) {
    const transcriptOriginal = await speechToText(audio, language, 'transcribe');
    if (!isMeaningfulTranscript(transcriptOriginal)) {
        throw new Error('Sarvam STT returned no meaningful transcript');
    }
    const transcriptEnglish = await speechToText(audio, language, 'translate');
    const assessment = await assessConcern(transcriptEnglish);
    const incomplete = Boolean(assessment && !assessment.hasAsset && !assessment.hasConcern);
    return { transcriptOriginal, transcriptEnglish, incomplete };
}

async function assessConcern(transcript) {
    try {
        const response = await fetch('https://api.sarvam.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'api-subscription-key': process.env.SARVAM_API_KEY,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'sarvam-105b',
                messages: [{
                    role: 'system',
                    content: 'For the caller transcript, mark separately whether they explicitly provided their name, an asset or equipment, and a concern, problem, or help request. Do not infer missing details.',
                }, {
                    role: 'user',
                    content: transcript,
                }],
                temperature: 0,
                max_tokens: 50,
                response_format: {
                    type: 'json_schema',
                    json_schema: {
                        name: 'concern_completeness',
                        strict: true,
                        schema: {
                            type: 'object',
                            properties: {
                                hasName: { type: 'boolean' },
                                hasAsset: { type: 'boolean' },
                                hasConcern: { type: 'boolean' },
                            },
                            required: ['hasName', 'hasAsset', 'hasConcern'],
                            additionalProperties: false,
                        },
                    },
                },
            }),
        });

        if (!response.ok) {
            throw new Error(`Sarvam concern check failed (${response.status}): ${await response.text().catch(() => '')}`);
        }
        const result = await response.json();
        return JSON.parse(result.choices?.[0]?.message?.content || '');
    } catch (err) {
        console.error('Sarvam concern check skipped:', safeLogMessage(err));
        return null;
    }
}

function cacheFilename(text, language) {
    const hash = crypto.createHash('sha256').update(`sarvam:${SPEAKER}:${PACE}:${language}:${text}`).digest('hex');
    return `${hash}.mp3`;
}

async function synthesize(text, language) {
    if (typeof text !== 'string' || !text.trim()) {
        throw new Error(`Cannot synthesize empty text for language ${language}`);
    }

    const filename = cacheFilename(text, language);
    const filePath = path.join(CACHE_DIR, filename);

    if (!fs.existsSync(filePath)) {
        const response = await fetch('https://api.sarvam.ai/text-to-speech', {
            method: 'POST',
            headers: {
                'api-subscription-key': process.env.SARVAM_API_KEY,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text,
                language_code: LANGUAGE_CODE[language],
                speaker: SPEAKER,
                pace: PACE,
                output_audio_codec: 'mp3',
            }),
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            throw new Error(`Sarvam TTS failed (${response.status}): ${errText}`);
        }

        const { audios } = await response.json();
        fs.writeFileSync(filePath, Buffer.from(audios[0], 'base64'));
    }

    return filename;
}

// Translates dynamic text (asset/issue names from Setu4Livelihood) into `language`,
// caching results to disk since the same name gets read out on every matching call.
async function translate(text, language) {
    if (language === 'en' || !TRANSLATE_LANGUAGE_CODE[language]) return text;

    const cacheKey = `${language}:${text}`;
    if (translationCache[cacheKey]) return translationCache[cacheKey];

    try {
        const response = await fetch('https://api.sarvam.ai/translate', {
            method: 'POST',
            headers: {
                'api-subscription-key': process.env.SARVAM_API_KEY,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                input: text,
                source_language_code: 'en-IN',
                target_language_code: TRANSLATE_LANGUAGE_CODE[language],
                model: TRANSLATE_MODEL[language] || 'mayura:v1',
            }),
        });

        if (!response.ok) {
            const body = await response.text().catch(() => '');
            throw new Error(`Sarvam translation failed (${response.status}): ${body}`);
        }

        const { translated_text: translated } = await response.json();
        if (typeof translated !== 'string' || !translated.trim()) {
            throw new Error('Sarvam translation returned no text');
        }

        translationCache[cacheKey] = translated;
        fs.writeFileSync(TRANSLATION_CACHE_PATH, JSON.stringify(translationCache));
        return translated;
    } catch (err) {
        console.error('Sarvam translation error:', safeLogMessage(err));
        throw err;
    }
}

// Returns the Plivo XML element to speak `text` in `language`: a cached Sarvam clip
// served over <Play>, falling back to Plivo's own <Speak> if Sarvam fails or the
// language isn't one of the ones Sarvam supports for us.
async function speakXml(text, language, baseUrl, options = {}) {
    if (!LANGUAGE_CODE[language]) return xml.speak(text, language);

    let filename;
    try {
        filename = await synthesize(text, language);

        if (options.storage === 'filestore') {
            const startedAt = Date.now();
            const audio = fs.readFileSync(path.join(CACHE_DIR, filename));
            const fileStoreId = await setu.uploadIvrRecording(audio, filename);
            const playableUrl = await setu.getIvrAudioUrl(fileStoreId);
            console.info('Sarvam confirmation audio uploaded to Filestore', {
                fileStoreId,
                elapsedMs: Date.now() - startedAt,
            });
            return xml.play(playableUrl);
        }

        return xml.play(`${baseUrl}/audio-cache/${filename}`);
    } catch (err) {
        if (options.storage === 'filestore' && filename) {
            console.error('Filestore audio preparation failed, using local cache fallback:', safeLogMessage(err));
            return xml.play(`${baseUrl}/audio-cache/${filename}`);
        }
        console.error('Sarvam TTS synthesis failed, falling back to Plivo Speak:', safeLogMessage(err));
        return xml.speak(text, language);
    }
}

module.exports = { speakXml, translate, transcribe };
