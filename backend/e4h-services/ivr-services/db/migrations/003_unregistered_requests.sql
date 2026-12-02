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

CREATE INDEX idx_unregistered_requests_district_status
    ON unregistered_requests(state, district, status);
