-- Approval workflow routing rules (dynamic workflow per request). Run once on the HRMS database (new_hrms).
-- A request takes the workflow of the first matching active rule (lowest priority number); without a match the workflow of the leave policy is used.
CREATE TABLE IF NOT EXISTS new_hrms.approval_routing_rules (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  module_code VARCHAR(100) NOT NULL COMMENT 'm_module.code, e.g. hrms.leave.request',
  name VARCHAR(120) NOT NULL,
  priority INT NOT NULL DEFAULT 100 COMMENT 'lowest number is checked first',
  workflow_id INT UNSIGNED NOT NULL,
  -- conditions (empty = any)
  policy_id INT UNSIGNED NULL COMMENT 'leave policy',
  min_days DECIMAL(6,2) NULL,
  max_days DECIMAL(6,2) NULL,
  department_id INT UNSIGNED NULL,
  designation_id INT UNSIGNED NULL,
  paygrade_id INT UNSIGNED NULL,
  job_role_id INT UNSIGNED NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NULL, created_by INT UNSIGNED NULL,
  updated_at DATETIME NULL, updated_by INT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY idx_routing_module (module_code, is_active, priority)
);
