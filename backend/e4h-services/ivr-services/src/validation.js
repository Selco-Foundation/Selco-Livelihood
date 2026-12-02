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

module.exports = { isValidIndianMobile, isUsableRecordingDuration, isMeaningfulTranscript };
