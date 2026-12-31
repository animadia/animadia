-- Add explicit IP work-format, rights-evidence, and DJKI recordation metadata.
-- These fields describe the archive's evidence state; they do not create or adjudicate legal rights.
ALTER TABLE ip_registry ADD COLUMN work_format TEXT;
ALTER TABLE ip_registry ADD COLUMN rights_holder_name TEXT;
ALTER TABLE ip_registry ADD COLUMN rights_status TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE ip_registry ADD COLUMN rights_evidence_url TEXT;
ALTER TABLE ip_registry ADD COLUMN rights_license_name TEXT;
ALTER TABLE ip_registry ADD COLUMN rights_notes TEXT;
ALTER TABLE ip_registry ADD COLUMN djki_recordation_status TEXT NOT NULL DEFAULT 'not_recorded';
ALTER TABLE ip_registry ADD COLUMN djki_recordation_number TEXT;
ALTER TABLE ip_registry ADD COLUMN djki_recordation_url TEXT;
