// Plivo calls the Record action as soon as the caller stops speaking, but the file can take a few
// seconds to appear on media.plivo.com; until then it answers 403 or 404. Retry those briefly.
// The caller is still on the line, so the total wait stays around 6 seconds.
const RETRYABLE_STATUSES = new Set([403, 404]);
const DEFAULT_DELAYS_MS = [1000, 2000, 3000];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function downloadRecording(url, options, { fetchFn = fetch, delaysMs = DEFAULT_DELAYS_MS, sleep = wait } = {}) {
    for (let attempt = 0; ; attempt += 1) {
        const response = await fetchFn(url, options);
        if (response.ok) return Buffer.from(await response.arrayBuffer());
        if (!RETRYABLE_STATUSES.has(response.status) || attempt >= delaysMs.length) {
            throw new Error(`Recording download failed (${response.status}) after ${attempt + 1} attempt(s)`);
        }
        await sleep(delaysMs[attempt]);
    }
}

// The download URL is rebuilt from .env (never fetched from the webhook body). When it points somewhere
// other than Plivo's RecordUrl, a 403 is a configuration problem, not timing; say which part differs.
function recordingUrlMismatch(builtUrl, recordUrl) {
    let built;
    let received;
    try {
        built = new URL(builtUrl);
        received = new URL(recordUrl);
    } catch {
        return null;
    }
    if (built.hostname !== received.hostname) {
        return `host differs: PLIVO_MEDIA_BASE_URL gives ${built.hostname}, Plivo sent ${received.hostname}`;
    }
    const account = (u) => (u.pathname.match(/\/Account\/([^/]+)\//) || [])[1];
    if (account(built) !== account(received)) {
        return 'account differs: PLIVO_AUTH_ID is not the account that owns this recording (subaccount?)';
    }
    if (built.pathname !== received.pathname) {
        return 'recording path differs from Plivo RecordUrl';
    }
    return null;
}

module.exports = { downloadRecording, recordingUrlMismatch };
