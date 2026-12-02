const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const xml = require('../plivoXml');
const { safeLogMessage } = require('../validation');

const CACHE_DIR = path.join(__dirname, '..', '..', 'audio_cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const MODEL_ID = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';

function cacheFilename(text, language) {
    const hash = crypto.createHash('sha256').update(`${language}:${text}`).digest('hex');
    return `${hash}.mp3`;
}

async function synthesize(text, language) {
    const filename = cacheFilename(text, language);
    const filePath = path.join(CACHE_DIR, filename);

    if (!fs.existsSync(filePath)) {
        const voiceId = process.env.ELEVENLABS_VOICE_ID;
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
            method: 'POST',
            headers: {
                'xi-api-key': process.env.ELEVENLABS_API_KEY,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text, model_id: MODEL_ID }),
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            throw new Error(`ElevenLabs TTS failed (${response.status}): ${errText}`);
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        fs.writeFileSync(filePath, buffer);
    }

    return filename;
}

// Returns the Plivo XML element to speak `text` in `language`: a cached ElevenLabs
// clip served over <Play> when available, falling back to Plivo's own <Speak>
// (English-voice quality, but always works) if ElevenLabs isn't configured or fails.
async function speakXml(text, language, baseUrl) {
    try {
        const filename = await synthesize(text, language);
        return xml.play(`${baseUrl}/audio-cache/${filename}`);
    } catch (err) {
        console.error('TTS synthesis failed, falling back to Plivo Speak:', safeLogMessage(err));
        return xml.speak(text, language);
    }
}

module.exports = { speakXml };
