const tts = require('./tts');
const sarvam = require('./sarvam');
const xml = require('../plivoXml');

const SARVAM_LANGUAGES = new Set(['en', 'hi', 'kn', 'mr', 'or', 'as']);

// Builds Plivo XML for a sequence of "pieces" (each { key, text }), always synthesized
// via TTS (Sarvam for its 5 languages, ElevenLabs otherwise) for one consistent voice
// throughout the call, no pre-recorded clips, so real recordings can't clash with TTS.
async function phraseXml(pieces, language, baseUrl, options = {}) {
    // Sequential, not Promise.all: ElevenLabs' free tier caps concurrent requests at 2,
    // and firing every piece in parallel blew past that. Cached pieces resolve
    // instantly anyway (no API call), so this only costs time the first time a given
    // phrase is spoken.
    const parts = [];
    for (const { text, language: pieceLanguage, translatable, pauseBefore } of pieces) {
        const lang = pieceLanguage || language;
        const spokenText = translatable ? await sarvam.translate(text, lang) : text;
        if (pauseBefore) parts.push(xml.wait(pauseBefore));
        if (SARVAM_LANGUAGES.has(lang)) {
            parts.push(await sarvam.speakXml(spokenText, lang, baseUrl, options));
        } else {
            parts.push(await tts.speakXml(spokenText, lang, baseUrl));
        }
    }
    return parts.join('');
}

module.exports = { phraseXml };
