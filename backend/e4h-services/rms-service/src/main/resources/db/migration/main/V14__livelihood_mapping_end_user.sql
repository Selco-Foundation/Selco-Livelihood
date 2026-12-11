-- Livelihood: get_center_details now also sends end_user_id (the MIS id) and end_user_phone. A device is matched
-- by MIS id first and, when no facility has it, by the end user's phone (facility PoC phone). Both are kept as
-- received so validation can repeat the same match.
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS end_user_id VARCHAR(255);
ALTER TABLE center_id_to_hfr_id_mapping ADD COLUMN IF NOT EXISTS end_user_phone VARCHAR(32);
