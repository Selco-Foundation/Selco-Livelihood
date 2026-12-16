-- Asset type IDs from Setu can be longer than 50 characters (82 of 197 asset types in PROD),
-- which made the IVR fail when saving the caller's selected asset.
-- VARCHAR -> TEXT is binary compatible in Postgres: no table rewrite, existing values unchanged.
ALTER TABLE call_sessions ALTER COLUMN asset_type TYPE TEXT;
ALTER TABLE tickets ALTER COLUMN asset_type TYPE TEXT;
