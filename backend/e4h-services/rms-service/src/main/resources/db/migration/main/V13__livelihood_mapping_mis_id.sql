-- Livelihood devices are matched to end user sites by MIS id: the RMS vendor sends it in HFRID (kept as received
-- in hfr_id), and mis_id is set only when a facility with that additionalDetails.misId exists. Mobile-number
-- matching (V10) is replaced.
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS mis_id VARCHAR(255);
ALTER TABLE center_id_to_hfr_id_mapping DROP COLUMN IF EXISTS mobile_number;

CREATE INDEX IF NOT EXISTS idx_mapping_mis_id ON center_id_to_hfr_id_mapping(mis_id);
