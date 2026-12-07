-- Every change to a facility's RMS auto-ticket pause: who, when, old and new status.
CREATE TABLE IF NOT EXISTS rms_ticket_pause_history (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(255),
    facility_id VARCHAR(255) NOT NULL,
    facility_name VARCHAR(500),
    boundary_code VARCHAR(500),
    action VARCHAR(32) NOT NULL,
    old_status VARCHAR(16) NOT NULL,
    new_status VARCHAR(16) NOT NULL,
    old_paused_until TIMESTAMP,
    new_paused_until TIMESTAMP,
    reason VARCHAR(500),
    changed_by VARCHAR(255),
    changed_by_name VARCHAR(255),
    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rms_pause_history_facility
    ON rms_ticket_pause_history (facility_id, changed_at DESC);
