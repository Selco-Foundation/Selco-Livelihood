-- Facilities are looked up by the end user's MIS id (additionalDetails.misId), e.g. to match RMS devices.
CREATE INDEX IF NOT EXISTS idx_facility_additional_details_mis_id ON facility ((additional_details->>'misId'));
