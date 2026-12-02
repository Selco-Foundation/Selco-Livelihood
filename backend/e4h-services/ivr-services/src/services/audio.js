const fs = require('fs');
const path = require('path');

const AUDIO_DIR = path.join(__dirname, '..', '..', 'audio');
const EXTENSIONS = ['mp3', 'wav'];

const LANGUAGE_FOLDER = { kn: 'kannada', hi: 'hindi', en: 'english' };

function slugify(text) {
    return String(text)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function findClipFile(language, key) {
    const folder = LANGUAGE_FOLDER[language] || LANGUAGE_FOLDER.en;
    for (const ext of EXTENSIONS) {
        const filePath = path.join(AUDIO_DIR, folder, `${key}.${ext}`);
        if (fs.existsSync(filePath)) return { folder, filename: `${key}.${ext}` };
    }
    return null;
}

function clipExists(language, key) {
    return Boolean(findClipFile(language, key));
}

function clipUrl(baseUrl, language, key) {
    const found = findClipFile(language, key);
    if (!found) return null;
    return `${baseUrl}/audio/${found.folder}/${found.filename}`;
}

module.exports = { slugify, clipExists, clipUrl };
