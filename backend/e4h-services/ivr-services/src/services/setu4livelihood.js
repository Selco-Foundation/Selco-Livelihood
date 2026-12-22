const BASE_URL = process.env.SETU_BASE_URL;
const TENANT_ID = process.env.SETU_TENANT_ID;

let cachedToken = null;
let tokenExpiresAt = 0;

function authHeader() {
    const credentials = Buffer.from(`${process.env.SETU_CLIENT_ID}:`).toString('base64');
    return `Basic ${credentials}`;
}

async function login() {
    const body = new URLSearchParams({
        username: process.env.SETU_USERNAME,
        password: process.env.SETU_PASSWORD,
        grant_type: 'password',
        scope: 'read',
        tenantId: TENANT_ID,
        userType: 'EMPLOYEE',
    });

    const res = await fetch(`${BASE_URL}/user/oauth/token`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: authHeader(),
        },
        body,
    });

    if (!res.ok) throw new Error(`Setu4Livelihood login failed: ${res.status}`);

    const data = await res.json();
    cachedToken = data.access_token;
    tokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
    return cachedToken;
}

async function getToken() {
    if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;
    return login();
}

async function post(path, payload, userInfo, apiId = 'Rainmaker') {
    const token = await getToken();
    const res = await fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            RequestInfo: {
                apiId,
                authToken: token,
                ...(userInfo ? { userInfo } : {}),
            },
            ...payload,
        }),
    });

    if (!res.ok) {
        const errorBody = await res.text().catch(() => '');
        const error = new Error(`Setu4Livelihood request failed: ${path} ${res.status}: ${errorBody}`);
        error.status = res.status;
        try {
            error.body = JSON.parse(errorBody);
        } catch {
            error.body = null;
        }
        throw error;
    }
    return res.json();
}

async function uploadIvrRecording(audio, filename) {
    const token = await getToken();
    const body = new FormData();
    body.append('file', new Blob([audio], { type: 'audio/mpeg' }), filename);
    body.append('tenantId', TENANT_ID);
    body.append('module', 'ivr');

    const res = await fetch(`${BASE_URL}/filestore/v1/files`, {
        method: 'POST',
        headers: { 'auth-token': token },
        body,
    });
    if (!res.ok) throw new Error(`Filestore upload failed: ${res.status}: ${await res.text().catch(() => '')}`);

    const data = await res.json();
    const fileStoreId = data.files?.[0]?.fileStoreId;
    if (!fileStoreId) throw new Error('Filestore upload returned no fileStoreId');
    return fileStoreId;
}

function filestoreUrlFromResponse(data, fileStoreId) {
    const directUrl = data && data[fileStoreId];
    if (directUrl) return directUrl;

    return data?.fileStoreIds?.find((file) => file.id === fileStoreId)?.url || null;
}

async function getIvrAudioUrl(fileStoreId) {
    const token = await getToken();
    const params = new URLSearchParams({
        tenantId: TENANT_ID,
        fileStoreId,
    });
    const res = await fetch(`${BASE_URL}/filestore/v1/files/actualurl?${params.toString()}`, {
        headers: { 'auth-token': token },
    });
    if (!res.ok) throw new Error(`Filestore URL lookup failed: ${res.status}: ${await res.text().catch(() => '')}`);

    const url = filestoreUrlFromResponse(await res.json(), fileStoreId);
    if (!url) throw new Error('Filestore URL lookup returned no playable URL');
    return url;
}

function buildUnregisteredRequest(row, fileStoreId) {
    const phoneNumber = String(row.phone_number || '').replace(/\D/g, '').slice(-10);
    const enteredPhoneNumber = String(row.entered_phone_number || '').replace(/\D/g, '').slice(-10) || null;
    return {
        tenantId: TENANT_ID,
        callId: row.call_id,
        phoneNumber,
        enteredPhoneNumber,
        knowsSelco: row.knows_selco,
        language: row.language,
        pincode: row.pincode,
        state: row.state,
        district: row.district,
        postalResponse: row.postal_response,
        recordingFileStoreId: fileStoreId,
        status: 'PROCESSING',
    };
}

function isRemoteUnregisteredRequestCreated(row) {
    return row.status === 'PROCESSING';
}

async function createUnregisteredRequest(request) {
    return post(
        '/im-services/v2/ivr/unregistered/_create',
        { UnregisteredRequest: request },
        null,
        'ivr'
    );
}

async function updateUnregisteredRequest(request) {
    return post(
        '/im-services/v2/ivr/unregistered/_update',
        { UnregisteredRequest: { tenantId: TENANT_ID, ...request } },
        null,
        'ivr'
    );
}

function employeeMatchesPhone(employee, phone) {
    const expected = String(phone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    const user = employee?.user || {};
    return [employee?.employeeCode, employee?.code, user.mobileNumber, user.userName]
        .some((value) => String(value || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') === expected);
}

// HRMS search: finds the real end user record by phone number.
async function findUserByPhone(phone) {
    const data = await post(`/egov-hrms/employees/_search?tenantId=${TENANT_ID}&codes=${phone}`, {});
    return (data.Employees || []).find((employee) => employeeMatchesPhone(employee, phone)) || null;
}

// Facility search: finds the end user's facility record by phone number.
async function findFacilityByPhone(phone) {
    const data = await post('/facility-service/v2/facility/_bulk-search', {
        Facility: { facilityPocPhones: [phone], tenantId: [TENANT_ID], limit: 1, offset: 0 },
    });
    return data.facilities && data.facilities[0];
}

// Asset search: lists the equipment registered under a facility.
async function findAssetsByFacility(facilityId) {
    const data = await post('/asset-registry/v1/asset/_search?limit=50&offset=0', {
        criteria: { tenantId: TENANT_ID, facilityID: facilityId, includeChildren: false, isOnmReady: true },
    });
    return data;
}

// Asset type labels are stored in MDMS. The asset registry's `name` field is the
// asset's own display name and is not guaranteed to be the asset type label.
async function findAssetTypeNames() {
    const data = await post('/egov-mdms-service/v1/_search', {
        MdmsCriteria: {
            tenantId: TENANT_ID,
            moduleDetails: [{
                moduleName: 'asset-registry',
                masterDetails: [{ name: 'AssetTypeSchema' }],
            }],
        },
    });

    const assetTypes = data.MdmsRes?.['asset-registry']?.AssetTypeSchema?.[0]?.AssetType || [];
    return Object.fromEntries(
        assetTypes
            .filter((assetType) => assetType && assetType.code && assetType.name)
            .map((assetType) => [assetType.code, assetType.name])
    );
}

// MDMS search: lists the valid issue options for a given asset type.
async function findIssueTypes(assetTypeID) {
    const data = await post('/egov-mdms-service/v1/_search', {
        MdmsCriteria: {
            tenantId: TENANT_ID,
            moduleDetails: [{ moduleName: 'Incident', masterDetails: [{ name: 'ServiceDefs' }] }],
        },
    });
    const serviceDefs = data.MdmsRes.Incident.ServiceDefs;
    return serviceDefs.filter((item) => item.menuPath === assetTypeID);
}

// im-services search: this phone number's tickets, optionally narrowed on the server to an
// issue type and statuses. 200 is im-services' max page size (im.search.max.limit).
async function findExistingTickets(phone, { incidentType, applicationStatuses } = {}) {
    const params = new URLSearchParams({
        tenantId: TENANT_ID,
        mobileNumber: phone,
        limit: '200',
        offset: '0',
    });
    if (incidentType) params.set('incidentType', incidentType);
    if (applicationStatuses && applicationStatuses.length) {
        params.set('applicationStatus', applicationStatuses.join(','));
    }
    const data = await post(`/im-services/v2/request/_search?${params.toString()}`, {});
    return data.IncidentWrappers || [];
}

// Active (unresolved) LivelihoodIncident states. RESOLVED, CLOSED_AFTER_RESOLUTION and
// CLOSED_AFTER_DECLINE are left out, so a resolved or closed issue can be raised again.
// Must match im-services LivelihoodCreateService.ACTIVE_DUPLICATE_STATUSES.
const ACTIVE_TICKET_STATUSES = new Set([
    'PENDING_FOR_RESOLUTION',
    'OUT_OF_SCOPE_PENDING_POC',
    'OUT_OF_SCOPE_PENDING_VENDOR',
    'OUT_OF_WARRANTY_PENDING_VENDOR',
]);

function isActiveTicketStatus(status) {
    return ACTIVE_TICKET_STATUSES.has(String(status || '').trim().toUpperCase());
}

// Duplicate rule: the same caller cannot raise another active ticket for the
// same exact asset and issue. A different issue on the same asset is allowed.
// The search is narrowed to the issue type and active statuses on the server (so the caller's
// older tickets can't push an active duplicate off the page); the asset and status are still
// re-checked here since the search can't filter on asset.
async function findOpenTicketByAssetAndIssue(phone, assetId, incidentType) {
    const tickets = await findExistingTickets(phone, {
        incidentType: String(incidentType || '').trim(),
        applicationStatuses: [...ACTIVE_TICKET_STATUSES],
    });
    const expectedAssetId = String(assetId || '').trim().toUpperCase();
    const expectedIncidentType = String(incidentType || '').trim().toUpperCase();

    return tickets.find((wrapper) => {
        const incident = wrapper.incident || {};
        const existingAssetId = String(incident.assetId || '').trim().toUpperCase();
        const existingIncidentType = String(incident.incidentType || '').trim().toUpperCase();
        return existingAssetId === expectedAssetId
            && existingIncidentType === expectedIncidentType
            && isActiveTicketStatus(incident.applicationStatus);
    }) || null;
}

// Creates the official incident in Setu4Livelihood.
async function createTicket({ userInfo, incident }) {
    const data = await post(
        `/im-services/v2/request/_create?tenantId=${TENANT_ID}`,
        {
            incident,
            workflow: { action: 'CREATE', verificationDocuments: [] },
        },
        userInfo
    );

    const created = data.IncidentWrappers && data.IncidentWrappers[0];
    if (!created || !created.incident || !created.incident.incidentId) {
        throw new Error('Setu ticket creation returned no incident ID');
    }

    return created.incident;
}

// im-services rejects an IVR duplicate with
//   { code: "IVR_DUPLICATE_TICKET",
//     message: "A ticket already exists for this asset with the same issue: <id>. Current status: <status>" }
// Returns { incidentId, applicationStatus } for that rejection, otherwise null.
function duplicateTicketFromError(err) {
    const errors = (err && err.body && err.body.Errors) || [];
    const duplicate = errors.find((e) => e && e.code === 'IVR_DUPLICATE_TICKET');
    if (!duplicate || !duplicate.message) return null;

    const match = /same issue:\s*([^\s.]+)\.\s*Current status:\s*([A-Z_]+)/i.exec(duplicate.message);
    if (!match) return null;
    return { incidentId: match[1], applicationStatus: match[2].toUpperCase() };
}

module.exports = {
    uploadIvrRecording,
    filestoreUrlFromResponse,
    getIvrAudioUrl,
    buildUnregisteredRequest,
    isRemoteUnregisteredRequestCreated,
    createUnregisteredRequest,
    updateUnregisteredRequest,
    employeeMatchesPhone,
    findUserByPhone,
    findFacilityByPhone,
    findAssetsByFacility,
    findAssetTypeNames,
    findIssueTypes,
    findExistingTickets,
    findOpenTicketByAssetAndIssue,
    createTicket,
    duplicateTicketFromError,
};
