-- Livelihood: RMS devices are matched to end user sites (facilities) by the end user's mobile number,
-- which the RMS vendor sends in get_center_details. match_status records why a device has no facility.
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS mobile_number VARCHAR(32);
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS facility_id VARCHAR(255);
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS match_status VARCHAR(32);
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS matched_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_mapping_facility_id ON center_id_to_hfr_id_mapping(facility_id);
CREATE INDEX IF NOT EXISTS idx_mapping_match_status ON center_id_to_hfr_id_mapping(match_status);
