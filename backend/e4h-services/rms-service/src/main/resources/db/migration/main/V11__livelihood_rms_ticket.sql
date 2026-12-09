-- Every RMS ticket raised for a livelihood end user: the rule, the values that triggered it and when it was
-- evaluated (story #278 audit). ticket_open is cleared once im-services reports the ticket closed, so only one
-- RMS ticket is open per end user at a time (SPL-02).
CREATE TABLE IF NOT EXISTS rms_livelihood_ticket (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(255),
    facility_id VARCHAR(255) NOT NULL,
    center_id VARCHAR(255),
    asset_id VARCHAR(255),
    sub_asset_type VARCHAR(32) NOT NULL,
    issue_sub_type VARCHAR(64) NOT NULL,
    trigger_values TEXT,
    last_sync_time VARCHAR(64),
    evaluated_at TIMESTAMP NOT NULL,
    ticket_id VARCHAR(64) NOT NULL,
    ticket_open BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rms_livelihood_ticket_open ON rms_livelihood_ticket (facility_id, ticket_open);
CREATE INDEX IF NOT EXISTS idx_rms_livelihood_ticket_ticket_id ON rms_livelihood_ticket (ticket_id);
