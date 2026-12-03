-- Setu4Livelihood IVR PoC schema

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(15) UNIQUE NOT NULL,
    language VARCHAR(10),
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE assets (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    asset_name VARCHAR(255) NOT NULL,
    location VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE issue_types (
    id SERIAL PRIMARY KEY,
    issue_name VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE tickets (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    asset_id INTEGER NOT NULL REFERENCES assets(id),
    issue_type_id INTEGER NOT NULL REFERENCES issue_types(id),
    setu_ticket_id VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'Open',
    source VARCHAR(20) NOT NULL DEFAULT 'IVR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE call_sessions (
    id SERIAL PRIMARY KEY,
    call_id VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(15),
    user_id INTEGER REFERENCES users(id),
    language VARCHAR(10),
    asset_id INTEGER REFERENCES assets(id),
    issue_type_id INTEGER REFERENCES issue_types(id),
    ticket_id INTEGER REFERENCES tickets(id),
    setu_ticket_id VARCHAR(100),
    setu_asset_id VARCHAR(100),
    boundary_code TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at TIMESTAMPTZ
);

CREATE TABLE sms_logs (
    id SERIAL PRIMARY KEY,
    call_id VARCHAR(100),
    phone_number VARCHAR(15),
    ticket_id INTEGER REFERENCES tickets(id),
    setu_ticket_id VARCHAR(100),
    status VARCHAR(20) NOT NULL,
    sent_at TIMESTAMPTZ,
    failure_reason TEXT
);

CREATE TABLE unregistered_requests (
    id SERIAL PRIMARY KEY,
    call_id VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(15) NOT NULL,
    entered_phone_number VARCHAR(15),
    knows_selco BOOLEAN,
    language VARCHAR(10) NOT NULL,
    pincode VARCHAR(6),
    country VARCHAR(100),
    state VARCHAR(100),
    district VARCHAR(100),
    postal_response JSONB,
    recording_id VARCHAR(100),
    recording_url TEXT,
    recording_path TEXT,
    recording_duration INTEGER,
    transcript_original TEXT,
    transcript_english TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'COLLECTING',
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_assets_user_id ON assets(user_id);
CREATE INDEX idx_tickets_lookup ON tickets(user_id, asset_id, issue_type_id, status);
CREATE INDEX idx_call_sessions_call_id ON call_sessions(call_id);
CREATE INDEX idx_unregistered_requests_district_status
    ON unregistered_requests(state, district, status);
