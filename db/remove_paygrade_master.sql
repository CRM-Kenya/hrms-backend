-- Removes the pay grade master: a pay grade is the same thing as a pay group (m_designation).
-- One-time script. Every pay grade column and table was empty when it was written.
-- Deploy the matching code of hrms-backend, crm-api and crm-frontend together with it.
-- Note: run this after the older setup scripts (hrms_ddl.sql, approval_routing_setup.sql), which still create these columns.

-- ---------------------------------------------------------------- new_hrms
-- the per pay grade values of a policy now live on its pay group rows
ALTER TABLE new_hrms.hr_policy_designations
  ADD COLUMN amount DECIMAL(15,2) NULL,
  ADD COLUMN min_amount DECIMAL(15,2) NULL,
  ADD COLUMN max_amount DECIMAL(15,2) NULL,
  ADD COLUMN duration_days DECIMAL(6,2) NULL,
  ADD COLUMN rollover_days DECIMAL(6,2) NULL,
  ADD COLUMN rollover_expiry_date DATE NULL,
  ADD COLUMN handover_note_required TINYINT NOT NULL DEFAULT 0;

DROP TABLE new_hrms.hr_policy_paygrades;

ALTER TABLE new_hrms.employee_contracts DROP COLUMN paygrade_id;
ALTER TABLE new_hrms.employee_redeployment_requests DROP COLUMN proposed_paygrade_id;
ALTER TABLE new_hrms.approval_routing_rules DROP COLUMN paygrade_id;

-- ---------------------------------------------------------------- crm_ke_hrms
ALTER TABLE crm_ke_hrms.employees
  DROP FOREIGN KEY FK_paygrade_id_employees_m_paygrade,
  DROP COLUMN paygrade_id;

ALTER TABLE crm_ke_hrms.employees_history
  DROP FOREIGN KEY FK_paygrade_id_employees_history_m_paygrade,
  DROP COLUMN paygrade_id;

ALTER TABLE crm_ke_hrms.onboarding_applicants
  DROP FOREIGN KEY FK_paygrade_id_onboarding_applicants_m_paygrade,
  DROP COLUMN paygrade_id,
  ADD COLUMN designation_id INT UNSIGNED NULL,
  ADD CONSTRAINT FK_designation_id_onboarding_applicants_m_designation FOREIGN KEY (designation_id) REFERENCES crm_ke_hrms.m_designation (id);

ALTER TABLE crm_ke_hrms.employee_promotions
  DROP FOREIGN KEY FK_current_paygrade_id_employee_promotions_m_paygrade,
  DROP FOREIGN KEY FK_new_paygrade_id_employee_promotions_m_paygrade,
  DROP COLUMN current_paygrade_id,
  DROP COLUMN new_paygrade_id;

DROP TABLE crm_ke_hrms.m_paygrade;
