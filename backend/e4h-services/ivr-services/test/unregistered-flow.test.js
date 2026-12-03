const test = require('node:test');
const assert = require('node:assert/strict');
const xml = require('../src/plivoXml');
const sarvam = require('../src/services/sarvam');
const { locationFromPostalResponse } = require('../src/services/location');
const { downloadRecording, recordingUrlMismatch } = require('../src/services/recordingDownload');
const {
    isValidIndianMobile,
    isUsableRecordingDuration,
    isMeaningfulTranscript,
    buildPlivoRecordingUrl,
    safeLogMessage,
} = require('../src/validation');
const {
    assetSelectionPieces,
    existingUnregisteredPieces,
    incompleteConcernPieces,
    pincodePieces,
    recordingTooShortPieces,
    selcoKnowledgePieces,
} = require('../src/prompts');
const {
    employeeMatchesPhone,
    buildUnregisteredRequest,
    isRemoteUnregisteredRequestCreated,
} = require('../src/services/setu4livelihood');

test('extracts state and district from a successful Postal PIN response', () => {
    const location = locationFromPostalResponse([{
        Status: 'Success',
        PostOffice: [{ Country: 'India', State: 'Kerala', District: 'Kottayam' }],
    }]);

    assert.deepEqual(location, {
        country: 'India',
        state: 'Kerala',
        district: 'Kottayam',
    });
});

test('rejects a Postal PIN response without a post office', () => {
    assert.equal(locationFromPostalResponse([{ Status: 'Error', PostOffice: null }]), null);
});

test('builds a 25-second MP3 recording with beep enabled', () => {
    assert.equal(
        xml.record({ actionUrl: 'https://example.com/ivr/recording?x=1&y=2' }),
        '<Record action="https://example.com/ivr/recording?x=1&amp;y=2" method="POST" fileFormat="mp3" maxLength="25" timeout="3" finishOnKey="none" playBeep="true" redirect="true"/>'
    );
});

test('accepts only 10-digit mobile numbers', () => {
    assert.equal(isValidIndianMobile('9876543210'), true);
    assert.equal(isValidIndianMobile('5876543210'), true);
    assert.equal(isValidIndianMobile('98765432101'), false);
});

test('rejects recordings shorter than one second', () => {
    assert.equal(isUsableRecordingDuration(1), true);
    assert.equal(isUsableRecordingDuration(0), false);
    assert.equal(isUsableRecordingDuration(Number.NaN), false);
});

test('builds recording URLs only for trusted Plivo media hosts', () => {
    assert.equal(
        buildPlivoRecordingUrl('https://aps1.media.plivo.com', 'MA123', 'recording-123'),
        'https://aps1.media.plivo.com/v1/Account/MA123/Recording/recording-123.mp3'
    );
    assert.throws(() => buildPlivoRecordingUrl('http://aps1.media.plivo.com', 'MA123', 'recording-123'));
    assert.throws(() => buildPlivoRecordingUrl('https://127.0.0.1', 'MA123', 'recording-123'));
    assert.throws(() => buildPlivoRecordingUrl('https://media.plivo.com.evil.example', 'MA123', 'recording-123'));
    assert.throws(() => buildPlivoRecordingUrl('https://media.plivo.com', 'MA123', '../admin'));
});

function fakeResponses(...statuses) {
    const calls = [];
    const fetchFn = async (url) => {
        calls.push(url);
        const status = statuses[calls.length - 1];
        return { ok: status === 200, status, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
    };
    return { fetchFn, calls };
}

const noWait = { delaysMs: [1, 1, 1], sleep: async () => {} };

test('retries a recording that Plivo is not serving yet', async () => {
    const { fetchFn, calls } = fakeResponses(403, 404, 200);

    const audio = await downloadRecording('https://media.plivo.com/r.mp3', {}, { fetchFn, ...noWait });

    assert.deepEqual([...audio], [1, 2, 3]);
    assert.equal(calls.length, 3);
});

test('gives up after the last retry with the final status', async () => {
    const { fetchFn, calls } = fakeResponses(403, 403, 403, 403);

    await assert.rejects(
        downloadRecording('https://media.plivo.com/r.mp3', {}, { fetchFn, ...noWait }),
        /Recording download failed \(403\) after 4 attempt\(s\)/
    );
    assert.equal(calls.length, 4);
});

test('does not retry a recording download error other than 403 or 404', async () => {
    const { fetchFn, calls } = fakeResponses(401);

    await assert.rejects(
        downloadRecording('https://media.plivo.com/r.mp3', {}, { fetchFn, ...noWait }),
        /\(401\) after 1 attempt/
    );
    assert.equal(calls.length, 1);
});

test('explains when the rebuilt recording URL differs from Plivo RecordUrl', () => {
    const built = 'https://media.plivo.com/v1/Account/MA123/Recording/rec-1.mp3';

    assert.equal(recordingUrlMismatch(built, built), null);
    assert.match(
        recordingUrlMismatch(built, 'https://aps1.media.plivo.com/v1/Account/MA123/Recording/rec-1.mp3'),
        /host differs/
    );
    assert.match(
        recordingUrlMismatch(built, 'https://media.plivo.com/v1/Account/SA999/Recording/rec-1.mp3'),
        /account differs/
    );
    assert.equal(recordingUrlMismatch(built, undefined), null);
});

test('removes line breaks from external log messages', () => {
    assert.equal(safeLogMessage(new Error('first\r\nforged')), 'first forged');
});

test('rejects silence hallucinations as meaningless transcripts', () => {
    assert.equal(isMeaningfulTranscript('Hoon.'), false);
    assert.equal(isMeaningfulTranscript('yes yes yes'), true);
    assert.equal(isMeaningfulTranscript('My inverter stopped working.'), true);
});

test('offers repeat on menus only when digit 9 is free', () => {
    const smallMenu = assetSelectionPieces([{ asset_name: 'Inverter' }], 'en');
    const nineOptionMenu = assetSelectionPieces(
        Array.from({ length: 9 }, (_, index) => ({ asset_name: `Asset ${index + 1}` })),
        'en'
    );

    assert.equal(smallMenu.at(-1).key, 'repeat_options');
    assert.equal(smallMenu.at(-1).pauseBefore, 1);
    assert.notEqual(nineOptionMenu.at(-1).key, 'repeat_options');
});

test('uses native fixed prompts instead of runtime translation', () => {
    for (const language of ['kn', 'as', 'hi', 'or', 'mr']) {
        assert.equal(selcoKnowledgePieces(language)[0].translatable, undefined);
        assert.equal(pincodePieces(language)[0].translatable, undefined);
        assert.notEqual(selcoKnowledgePieces(language)[0].text, selcoKnowledgePieces('en')[0].text);
    }
});

test('asks whether the caller is an existing or new Selco user', () => {
    assert.match(selcoKnowledgePieces('en')[0].text, /currently associated/i);
    assert.match(selcoKnowledgePieces('en')[0].text, /existing Selco user/i);
    assert.match(selcoKnowledgePieces('en')[0].text, /new user/i);
});

test('retries incomplete concerns in every supported language', () => {
    for (const language of ['en', 'kn', 'as', 'hi', 'or', 'mr']) {
        assert.ok(incompleteConcernPieces(language)[0].text);
    }
});

test('translates English-selected audio before checking concern completeness', async () => {
    const originalFetch = global.fetch;
    const modes = [];
    global.fetch = async (url, options) => {
        if (url.endsWith('/speech-to-text')) {
            modes.push(options.body.get('mode'));
            return {
                ok: true,
                json: async () => ({
                    transcript: modes.length === 1
                        ? 'Mera naam Caller hai. Solar pump kaam nahi kar raha.'
                        : 'My name is Caller. My solar pump is not working.',
                }),
            };
        }
        return {
            ok: true,
            json: async () => ({
                choices: [{ message: { content: '{"hasName":true,"hasAsset":true,"hasConcern":true}' } }],
            }),
        };
    };

    try {
        const result = await sarvam.transcribe(Buffer.from('audio'), 'en');
        assert.deepEqual(modes, ['transcribe', 'translate']);
        assert.equal(result.transcriptEnglish, 'My name is Caller. My solar pump is not working.');
    } finally {
        global.fetch = originalFetch;
    }
});

test('marks a name-only transcript as incomplete without throwing away its text', async () => {
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
        if (url.endsWith('/speech-to-text')) {
            return { ok: true, json: async () => ({ transcript: 'My name is Caller.' }) };
        }
        return {
            ok: true,
            json: async () => ({
                choices: [{ message: { content: '{"hasName":true,"hasAsset":false,"hasConcern":false}' } }],
            }),
        };
    };

    try {
        const result = await sarvam.transcribe(Buffer.from('audio'), 'en');
        assert.equal(result.incomplete, true);
        assert.equal(result.transcriptEnglish, 'My name is Caller.');
    } finally {
        global.fetch = originalFetch;
    }
});

test('uses the requested blank-audio goodbye', () => {
    assert.equal(
        recordingTooShortPieces('en')[0].text,
        'We did not receive a valid response. Please try again after some time. Thank you for calling Selco Foundation.'
    );
});

test('offers another query to a returning unregistered caller', () => {
    assert.match(existingUnregisteredPieces('en')[0].text, /press 1/i);
    assert.match(existingUnregisteredPieces('en')[0].text, /press 2/i);
});

test('ends each welcome language option cleanly', () => {
    const welcomePieces = require('../src/prompts').welcomeLanguagePieces();
    assert.equal(welcomePieces.slice(0, 6).every((piece) => /[.।]$/.test(piece.text)), true);
});

test('rejects an unrelated HRMS employee returned for a phone search', () => {
    const employee = { user: { mobileNumber: '9876543210', userName: '9876543210' } };
    assert.equal(employeeMatchesPhone(employee, '9876543210'), true);
    assert.equal(employeeMatchesPhone(employee, '9123456789'), false);
});

test('builds the Setu unregistered request with its filestore ID', () => {
    const request = buildUnregisteredRequest({
        call_id: 'call-1',
        phone_number: '919876543210',
        entered_phone_number: null,
        knows_selco: false,
        language: 'en',
        pincode: '686602',
        state: 'Kerala',
        district: 'Kottayam',
        postal_response: [{ Status: 'Success' }],
    }, 'file-1');

    assert.equal(request.callId, 'call-1');
    assert.equal(request.phoneNumber, '9876543210');
    assert.equal(request.recordingFileStoreId, 'file-1');
    assert.equal(request.status, 'PROCESSING');
    assert.deepEqual(request.postalResponse, [{ Status: 'Success' }]);
});

test('normalizes prefixed Plivo caller numbers for the Setu API', () => {
    const request = buildUnregisteredRequest({
        call_id: 'call-2',
        phone_number: '91227338689004',
        entered_phone_number: '9876543210',
    }, 'file-2');

    assert.equal(request.phoneNumber, '7338689004');
    assert.equal(request.enteredPhoneNumber, '9876543210');
});

test('reuses a processing Setu request during the recording retry', () => {
    assert.equal(isRemoteUnregisteredRequestCreated({ status: 'PROCESSING' }), true);
    assert.equal(isRemoteUnregisteredRequestCreated({ status: 'COLLECTING' }), false);
});
