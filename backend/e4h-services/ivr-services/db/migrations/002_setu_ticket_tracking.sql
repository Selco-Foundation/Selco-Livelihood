ALTER TABLE call_sessions
    ADD COLUMN setu_ticket_id VARCHAR(100),
    ADD COLUMN setu_asset_id VARCHAR(100),
    ADD COLUMN boundary_code TEXT;

ALTER TABLE tickets
    ADD COLUMN setu_ticket_id VARCHAR(100);

ALTER TABLE sms_logs
    ADD COLUMN setu_ticket_id VARCHAR(100);
