-- Policies and approval workflows by organization: each belongs to one organization (organization_id = employees.emp_doc_sponsor_id).
-- A policy or workflow without an organization (made before this change) stays visible to every organization.
-- Names and titles are unique inside an organization instead of in the whole system. Safe to run again.
USE new_hrms;

SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'hr_policies' AND column_name = 'organization_id');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_policies ADD COLUMN organization_id INT UNSIGNED NULL, ADD KEY ix_hr_policies_org (organization_id, policy_type)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'approval_workflows' AND column_name = 'organization_id');
SET @sql := IF(@has = 0, 'ALTER TABLE approval_workflows ADD COLUMN organization_id INT UNSIGNED NULL, ADD KEY ix_approval_workflows_org (organization_id)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'hr_policies' AND index_name = 'UQ_hr_policies_policy_type_title');
SET @sql := IF(@has > 0, 'ALTER TABLE hr_policies DROP INDEX UQ_hr_policies_policy_type_title', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @has := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'hr_policies' AND index_name = 'UQ_hr_policies_org_type_title');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_policies ADD UNIQUE KEY UQ_hr_policies_org_type_title (organization_id, policy_type, title)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'approval_workflows' AND index_name = 'UQ_approval_workflows_name');
SET @sql := IF(@has > 0, 'ALTER TABLE approval_workflows DROP INDEX UQ_approval_workflows_name', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @has := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'approval_workflows' AND index_name = 'UQ_approval_workflows_org_name');
SET @sql := IF(@has = 0, 'ALTER TABLE approval_workflows ADD UNIQUE KEY UQ_approval_workflows_org_name (organization_id, name)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
