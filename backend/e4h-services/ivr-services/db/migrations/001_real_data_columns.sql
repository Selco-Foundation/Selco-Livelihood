ALTER TABLE call_sessions
    ADD COLUMN facility_id VARCHAR(50),
    ADD COLUMN asset_type VARCHAR(50),
    ADD COLUMN asset_name VARCHAR(255),
    ADD COLUMN issue_code VARCHAR(50),
    ADD COLUMN issue_name VARCHAR(255);

ALTER TABLE tickets
    ALTER COLUMN asset_id DROP NOT NULL,
    ALTER COLUMN issue_type_id DROP NOT NULL,
    ADD COLUMN facility_id VARCHAR(50),
    ADD COLUMN asset_type VARCHAR(50),
    ADD COLUMN asset_name VARCHAR(255),
    ADD COLUMN issue_code VARCHAR(50),
    ADD COLUMN issue_name VARCHAR(255);