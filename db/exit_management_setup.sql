-- Exit Management. Run once. All statements are additive and safe to re-run.

-- Exit benefits (General and Other exit benefits)
CREATE TABLE IF NOT EXISTS new_hrms.hr_exit_benefits (
  id int unsigned NOT NULL AUTO_INCREMENT,
  category enum('general','other') NOT NULL DEFAULT 'general',
  benefit_type varchar(50) DEFAULT NULL COMMENT 'Other benefits only',
  title varchar(120) NOT NULL,
  description varchar(250) DEFAULT NULL,
  basis enum('percent_basic','percent_gross','fixed_amount','days_of_basic') NOT NULL,
  value decimal(15,2) NOT NULL,
  combine_mode enum('combine','override') NOT NULL DEFAULT 'combine',
  is_active tinyint NOT NULL DEFAULT '1',
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by int unsigned DEFAULT NULL,
  updated_at timestamp NULL DEFAULT NULL,
  updated_by int unsigned DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- "Admin" recipients / assignees are HRMS admin roles (m_hrms_roles)
ALTER TABLE new_hrms.hr_audience_targets MODIFY target_type
  enum('all','employee','department','designation','job_role','paygrade','employee_group','office','location','line_manager','hod','self','admin_role') NOT NULL;

-- Exit modes missing from the master. NOTE: m_separation_master is shared with the CRM employee screens
INSERT INTO crm_ke_hrms.m_separation_master (name, is_active)
SELECT v.name, 1 FROM (
  SELECT 'Voluntary resignation' AS name UNION ALL SELECT 'Counselled resignation' UNION ALL
  SELECT 'Dismissal' UNION ALL SELECT 'Demise' UNION ALL SELECT 'End of contract'
) v
WHERE NOT EXISTS (SELECT 1 FROM crm_ke_hrms.m_separation_master m WHERE m.name = v.name);
