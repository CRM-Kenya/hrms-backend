-- HRMS > Reports and Analytics: saved reports, schedules, dashboards, settings and the audit trail.
-- Creates five new tables in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_report_definitions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  module_key VARCHAR(40) NOT NULL,
  object_key VARCHAR(60) NOT NULL,
  config JSON NOT NULL,
  owner_id INT NULL,
  shared_with JSON NULL,
  share_status ENUM('none','pending','approved','declined') NOT NULL DEFAULT 'none',
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_report_definitions_module (module_key, is_active),
  KEY ix_hr_report_definitions_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_report_schedules (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  report_ref VARCHAR(40) NOT NULL,
  report_name VARCHAR(150) NOT NULL,
  frequency ENUM('once','daily','weekly','monthly') NOT NULL DEFAULT 'once',
  start_date DATE NOT NULL,
  end_date DATE NULL,
  run_time VARCHAR(5) NOT NULL DEFAULT '09:00',
  share_report TINYINT NOT NULL DEFAULT 0,
  recipients JSON NULL,
  status ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_report_schedules_status (status, start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_report_dashboards (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  config JSON NOT NULL,
  owner_id INT NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_report_settings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(60) NOT NULL,
  setting_value JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_report_settings_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_report_audit (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(20) NOT NULL,
  target_id VARCHAR(40) NULL,
  target_name VARCHAR(150) NULL,
  detail VARCHAR(500) NULL,
  actor_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_report_audit_created (created_at),
  KEY ix_hr_report_audit_action (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
