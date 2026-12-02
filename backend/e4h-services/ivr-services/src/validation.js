function isValidIndianMobile(value) {
    return /^\d{10}$/.test(String(value || ''));
}

function isUsableRecordingDuration(seconds) {
    return Number.isFinite(seconds) && seconds >= 1;
}

function isMeaningfulTranscript(value) {
    const words = String(value || '').match(/[\p{L}\p{M}\p{N}]+/gu) || [];
    return words.length >= 3 && words.join('').length >= 8;
}

function buildPlivoRecordingUrl(baseValue, authIdValue, recordingIdValue) {
    const base = new URL(baseValue);
    const isPlivoMediaHost = base.hostname === 'media.plivo.com'
        || /^[a-z0-9-]+\.media\.plivo\.com$/i.test(base.hostname);
    if (base.protocol !== 'https:' || base.username || base.password || base.port || !isPlivoMediaHost) {
        throw new Error('PLIVO_MEDIA_BASE_URL must be an HTTPS Plivo media host');
    }

    const authId = String(authIdValue || '');
    const recordingId = String(recordingIdValue || '');
    if (!/^[a-z0-9]+$/i.test(authId) || !/^[a-z0-9-]+$/i.test(recordingId)) {
        throw new Error('Plivo account or recording ID is invalid');
    }

    return new URL(
        `/v1/Account/${encodeURIComponent(authId)}/Recording/${encodeURIComponent(recordingId)}.mp3`,
        base.origin
    ).toString();
}

function safeLogMessage(error) {
    return String(error?.message || error || '')
        .replace(/[\r\n\u2028\u2029]+/g, ' ')
        .slice(0, 500);
}

module.exports = {
    isValidIndianMobile,
    isUsableRecordingDuration,
    isMeaningfulTranscript,
    buildPlivoRecordingUrl,
    safeLogMessage,
};
