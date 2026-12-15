-- HRIS > Redeployment (settings + bulk upload). Run once on the HRMS database (new_hrms); the module and reasons go to the CRM schema.

-- 1. Columns the bulk redeployment sheet needs on the request table
ALTER TABLE new_hrms.employee_redeployment_requests
  MODIFY COLUMN location_id INT UNSIGNED NULL,
  ADD COLUMN proposed_office_id INT UNSIGNED NULL COMMENT 'New location (branch, m_offices)' AFTER location_id,
  ADD COLUMN proposed_organization_id INT UNSIGNED NULL COMMENT 'New company (inter-subsidiary only)' AFTER proposed_office_id,
  ADD COLUMN contract_type VARCHAR(20) NULL AFTER proposed_gross_salary,
  ADD COLUMN contract_end_date DATE NULL AFTER contract_type,
  ADD COLUMN cost_center VARCHAR(100) NULL AFTER contract_end_date,
  ADD COLUMN retain_confirmation TINYINT NULL AFTER cost_center,
  ADD COLUMN countersigning_id INT UNSIGNED NULL AFTER proposed_supervisor_id,
  ADD COLUMN approval_required TINYINT NOT NULL DEFAULT 1 AFTER status,
  ADD COLUMN notify_employee TINYINT NOT NULL DEFAULT 0 AFTER approval_required,
  ADD COLUMN letter_template VARCHAR(150) NULL AFTER notify_employee,
  ADD COLUMN bulk_upload_id INT UNSIGNED NULL AFTER letter_template;

-- 2. Module that owns the redeployment settings (hr_module_settings.module_id)
INSERT INTO crm_ke_hrms.m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'HRIS Redeployment', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.hris.redeployment'
WHERE NOT EXISTS (SELECT 1 FROM crm_ke_hrms.m_module WHERE code = 'hrms.hris.redeployment');

-- 3. Reasons for redeployment (the bulk sheet matches them by name)
INSERT INTO crm_ke_hrms.m_redeployment_reason (name, requires_description, is_active, created_by)
SELECT r.name, r.requires_description, 1, 260 FROM (
  SELECT 'Career advancement' name, 0 requires_description UNION ALL
  SELECT 'Change of department', 0 UNION ALL
  SELECT 'Change of job role', 0 UNION ALL
  SELECT 'Relocation', 0 UNION ALL
  SELECT 'Organisational restructuring', 0 UNION ALL
  SELECT 'Other', 1
) r WHERE NOT EXISTS (SELECT 1 FROM crm_ke_hrms.m_redeployment_reason x WHERE x.name = r.name);
