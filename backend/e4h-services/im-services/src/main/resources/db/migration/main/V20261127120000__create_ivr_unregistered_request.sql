-- One row per IVR call from a number that is not registered as a Livelihood end user.
-- Written by the IVR through /v2/ivr/unregistered/_create and _update; read by the admin "Unregistered Users" screen.
CREATE TABLE IF NOT EXISTS eg_im_ivr_unregistered_request (
    id                      VARCHAR(64)  NOT NULL,
    tenant_id               VARCHAR(64)  NOT NULL,
    call_id                 VARCHAR(128) NOT NULL,
    phone_number            VARCHAR(16)  NOT NULL,
    entered_phone_number    VARCHAR(16),
    knows_selco             BOOLEAN,
    language                VARCHAR(16),
    pincode                 VARCHAR(16),
    state                   VARCHAR(128),
    district                VARCHAR(128),
    postal_response         JSONB,
    recording_filestore_id  VARCHAR(128),
    transcript_original     TEXT,
    transcript_english      TEXT,
    status                  VARCHAR(32)  NOT NULL,
    failure_reason          TEXT,
    createdby              VARCHAR(64),
    createdtime             BIGINT,
    lastmodifiedby          VARCHAR(64),
    lastmodifiedtime        BIGINT,
    CONSTRAINT pk_eg_im_ivr_unregistered_request PRIMARY KEY (id),
    CONSTRAINT uk_eg_im_ivr_unregistered_request_call UNIQUE (call_id)
);

CREATE INDEX IF NOT EXISTS idx_eg_im_ivr_unreg_tenant_created
    ON eg_im_ivr_unregistered_request (tenant_id, createdtime DESC);

CREATE INDEX IF NOT EXISTS idx_eg_im_ivr_unreg_phone
    ON eg_im_ivr_unregistered_request (phone_number);
