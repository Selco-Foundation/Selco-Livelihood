-- Every RMS rule met by a device in a livelihood run, whether or not it raised a ticket, with its outcome:
-- TICKET_CREATED, SKIPPED_PAUSED, SKIPPED_OPEN_TICKET, SKIPPED_RAISED_THIS_RUN, UNMATCHED_DEVICE, NO_SUB_ASSET
-- or FAILED. Tickets themselves are audited in rms_livelihood_ticket.
CREATE TABLE IF NOT EXISTS rms_livelihood_alert (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(255),
    center_id VARCHAR(255),
    facility_id VARCHAR(255),
    asset_id VARCHAR(255),
    sub_asset_type VARCHAR(32) NOT NULL,
    issue_sub_type VARCHAR(64) NOT NULL,
    trigger_values TEXT,
    last_sync_time VARCHAR(64),
    evaluated_at TIMESTAMP NOT NULL,
    outcome VARCHAR(32) NOT NULL,
    ticket_id VARCHAR(64),
    detail VARCHAR(1000),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rms_livelihood_alert_evaluated ON rms_livelihood_alert (evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_rms_livelihood_alert_facility ON rms_livelihood_alert (facility_id, evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_rms_livelihood_alert_center ON rms_livelihood_alert (center_id, evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_rms_livelihood_alert_outcome ON rms_livelihood_alert (outcome);
