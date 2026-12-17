-- Disciplinary Management (HRMS > Disciplinary Management and Self Service > Workplace Concerns).
-- Creates new hr_dc_* tables in the HRMS database and seeds starting offences / sanction types. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_dc_offence_categories (
  id INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_offences (
  id INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(500) NOT NULL,
  `category_ids` JSON NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_sanction_types (
  id INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(500) NULL,
  `affected_modules` JSON NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_admins (
  id INT NOT NULL AUTO_INCREMENT,
  `employee_id` INT NOT NULL,
  `role` VARCHAR(60) NOT NULL DEFAULT 'Disciplinary',
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ux_dc_admin (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_settings (
  id INT NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(80) NOT NULL,
  `setting_value` JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ux_dc_setting (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_letter_templates (
  id INT NOT NULL AUTO_INCREMENT,
  `letter_type` VARCHAR(20) NOT NULL,
  `code` VARCHAR(20) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `content` TEXT NOT NULL,
  `respond_hours` INT NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_cases (
  id INT NOT NULL AUTO_INCREMENT,
  `case_no` VARCHAR(60) NOT NULL,
  `case_type` VARCHAR(20) NOT NULL DEFAULT 'case',
  `origin` VARCHAR(20) NULL,
  `offence_id` INT NULL,
  `title` VARCHAR(500) NOT NULL,
  `description` TEXT NOT NULL,
  `incident_date` DATE NOT NULL,
  `incident_time` VARCHAR(8) NULL,
  `severity` TINYINT NOT NULL DEFAULT 1,
  `status` VARCHAR(20) NOT NULL DEFAULT 'open',
  `reported_by` INT NOT NULL,
  `is_anonymous` TINYINT NOT NULL DEFAULT 0,
  `send_to` JSON NULL,
  `attachments` JSON NULL,
  `closed_at` DATETIME NULL,
  `feedback` VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_case_type (case_type, status),
  UNIQUE KEY ux_dc_case_no (case_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_case_employees (
  id INT NOT NULL AUTO_INCREMENT,
  `case_id` INT NOT NULL,
  `employee_id` INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ux_dc_case_emp (case_id, employee_id),
  KEY ix_dc_case_emp (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_case_notes (
  id INT NOT NULL AUTO_INCREMENT,
  `case_id` INT NOT NULL,
  `kind` VARCHAR(10) NOT NULL DEFAULT 'comment',
  `audience` VARCHAR(20) NOT NULL DEFAULT 'admins',
  `body` TEXT NOT NULL,
  `attachments` JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_note_case (case_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_meetings (
  id INT NOT NULL AUTO_INCREMENT,
  `case_id` INT NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `meeting_at` DATETIME NOT NULL,
  `venue` VARCHAR(150) NULL,
  `is_held` TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_meet_case (case_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_queries (
  id INT NOT NULL AUTO_INCREMENT,
  `reference` VARCHAR(60) NOT NULL,
  `employee_id` INT NOT NULL,
  `case_id` INT NULL,
  `title` VARCHAR(250) NOT NULL,
  `content` TEXT NOT NULL,
  `respond_hours` INT NOT NULL,
  `due_at` DATETIME NOT NULL,
  `personal_email` TINYINT NOT NULL DEFAULT 0,
  `attachments` JSON NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'sent',
  `response` TEXT NULL,
  `response_attachments` JSON NULL,
  `responded_at` DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_query_emp (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_sanctions (
  id INT NOT NULL AUTO_INCREMENT,
  `case_id` INT NOT NULL,
  `employee_id` INT NOT NULL,
  `sanction_type_id` INT NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NULL,
  `note` VARCHAR(500) NULL,
  `affected_module` VARCHAR(60) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_sanction_emp (employee_id),
  KEY ix_dc_sanction_case (case_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_dc_appeals (
  id INT NOT NULL AUTO_INCREMENT,
  `sanction_id` INT NOT NULL,
  `employee_id` INT NOT NULL,
  `reason` TEXT NOT NULL,
  `attachments` JSON NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
  `decision_note` VARCHAR(1000) NULL,
  `decided_by` INT NULL,
  `decided_at` DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_dc_appeal_emp (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO hr_dc_offence_categories (name) SELECT 'Misconduct' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_offence_categories WHERE name = 'Misconduct');
INSERT INTO hr_dc_offence_categories (name) SELECT 'Poor performance' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_offence_categories WHERE name = 'Poor performance');

INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Lending to or borrowing from clients', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Lending to or borrowing from clients');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Fighting at place of work or after working hours where it is culpable and detrimental to the good name of the firm', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Fighting at place of work or after working hours where it is culpable and detrimental to the good name of the firm');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Abuse of firm''s assets/property', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Abuse of firm''s assets/property');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Failure to maintain appropriate confidentiality and/or committing breach of secrecy', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Failure to maintain appropriate confidentiality and/or committing breach of secrecy');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Use of unauthorized flash disks resulting in corruption of data', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Use of unauthorized flash disks resulting in corruption of data');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Conduct or behaviour likely to bring the firm''s name in disrepute', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Conduct or behaviour likely to bring the firm''s name in disrepute');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Failure to report irregularities or malpractices to higher authorities', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Failure to report irregularities or malpractices to higher authorities');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Negligence of duty not involving loss/risk to the firm', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Negligence of duty not involving loss/risk to the firm');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Disorderly behaviour resulting into disruption of work', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Disorderly behaviour resulting into disruption of work');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Absent from duty or reporting late after leave without lawful cause (not exceeding 3 consecutive days)', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Absent from duty or reporting late after leave without lawful cause (not exceeding 3 consecutive days)');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Failure to follow the firm''s dress code or appearing on duty untidy', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Failure to follow the firm''s dress code or appearing on duty untidy');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Leaving work before time without a satisfactory explanation', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Misconduct' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Leaving work before time without a satisfactory explanation');
INSERT INTO hr_dc_offences (name, category_ids) SELECT 'Poor Performance', JSON_ARRAY(id) FROM hr_dc_offence_categories WHERE name = 'Poor performance' AND NOT EXISTS (SELECT 1 FROM hr_dc_offences WHERE name = 'Poor Performance');

INSERT INTO hr_dc_sanction_types (name, affected_modules) SELECT 'Verbal Warning', JSON_ARRAY() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_sanction_types WHERE name = 'Verbal Warning');
INSERT INTO hr_dc_sanction_types (name, affected_modules) SELECT 'First Warning', JSON_ARRAY() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_sanction_types WHERE name = 'First Warning');
INSERT INTO hr_dc_sanction_types (name, affected_modules) SELECT 'Second Warning', JSON_ARRAY() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_sanction_types WHERE name = 'Second Warning');
INSERT INTO hr_dc_sanction_types (name, affected_modules) SELECT 'Termination', JSON_ARRAY() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_sanction_types WHERE name = 'Termination');
INSERT INTO hr_dc_sanction_types (name, affected_modules) SELECT 'Summary Dismissal', JSON_ARRAY() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_dc_sanction_types WHERE name = 'Summary Dismissal');
