-- Profile extras live on the CRM employees table (database: CRM_DB_NAME), not in new_hrms.
ALTER TABLE employees
  ADD COLUMN facebook_url varchar(255) NULL,
  ADD COLUMN twitter_url varchar(255) NULL,
  ADD COLUMN linkedin_url varchar(255) NULL,
  ADD COLUMN instagram_url varchar(255) NULL,
  ADD COLUMN title varchar(20) NULL,
  ADD COLUMN employee_tags json NULL,
  ADD COLUMN corporate_health_benefits tinyint NOT NULL DEFAULT 0,
  ADD COLUMN pay_group varchar(100) NULL,
  ADD COLUMN send_login_details tinyint NOT NULL DEFAULT 0,
  ADD COLUMN remarks text NULL,
  ADD COLUMN partner_employee_id int unsigned NULL COMMENT 'Partner responsible for the employee (employees.id)';
