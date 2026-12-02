function escapeXml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

const TTS_LANGUAGE = {
    kn: 'en-IN',
    hi: 'hi-IN',
    en: 'en-IN',
};

function speak(text, language = 'en') {
    return `<Speak language="${TTS_LANGUAGE[language] || 'en-IN'}">${escapeXml(text)}</Speak>`;
}

function getDigits({ actionUrl, numDigits = 1, timeout = 10 }, innerXml) {
    return `<GetDigits action="${escapeXml(actionUrl)}" method="POST" numDigits="${numDigits}" timeout="${timeout}" retries="1">${innerXml}</GetDigits>`;
}

function redirect(url) {
    return `<Redirect method="POST">${escapeXml(url)}</Redirect>`;
}

function play(url) {
    return `<Play>${escapeXml(url)}</Play>`;
}

function record({ actionUrl, maxLength = 25, timeout = 3, finishOnKey = 'none' }) {
    return `<Record action="${escapeXml(actionUrl)}" method="POST" fileFormat="mp3" maxLength="${Number(maxLength)}" timeout="${Number(timeout)}" finishOnKey="${escapeXml(finishOnKey)}" playBeep="true" redirect="true"/>`;
}

function hangup() {
    return '<Hangup/>';
}

function wait(length = 1) {
    return `<Wait length="${Number(length)}"/>`;
}

function response(innerXml) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response>${innerXml}</Response>`;
}

module.exports = { speak, play, record, getDigits, redirect, wait, hangup, response };
