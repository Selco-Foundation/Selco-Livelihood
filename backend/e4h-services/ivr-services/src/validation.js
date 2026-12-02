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

function isAllowedPlivoRecordingUrl(value) {
    try {
        const url = new URL(value);
        const isPlivoMediaHost = url.hostname === 'media.plivo.com'
            || /^[a-z0-9-]+\.media\.plivo\.com$/i.test(url.hostname);
        return url.protocol === 'https:'
            && !url.username
            && !url.password
            && (!url.port || url.port === '443')
            && isPlivoMediaHost
            && /^\/v1\/Account\/[^/]+\/Recording\/[^/]+$/i.test(url.pathname);
    } catch {
        return false;
    }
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
    isAllowedPlivoRecordingUrl,
    safeLogMessage,
};
