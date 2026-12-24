-- Company documents by organization: a folder belongs to one organization (organization_id = employees.emp_doc_sponsor_id).
-- A folder without an organization (the ten folders made before this change) stays visible to every organization.
-- Safe to run again.
USE new_hrms;

SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'hr_company_folders' AND column_name = 'organization_id');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_company_folders ADD COLUMN organization_id INT UNSIGNED NULL AFTER description, ADD KEY ix_hr_company_folders_org (organization_id, is_active)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
