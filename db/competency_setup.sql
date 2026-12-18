-- Competency (HRMS > Competency and Self Service > Skills & Growth).
-- Creates new hr_cp_* tables in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_cp_categories (
  id INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(120) NOT NULL,
  `description` VARCHAR(1000) NOT NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_cp_categories_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_competencies (
  id INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `category_id` INT NOT NULL,
  `description` VARCHAR(1000) NULL,
  `weight` DECIMAL(5,2) NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_cp_competencies_name (name),
  KEY idx_hr_cp_competencies_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- one row (id = 1)
CREATE TABLE IF NOT EXISTS hr_cp_settings (
  id INT NOT NULL AUTO_INCREMENT,
  `weighted` TINYINT NOT NULL DEFAULT 0,
  `manager_share` INT NOT NULL DEFAULT 100,
  `decimals` INT NOT NULL DEFAULT 2,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO hr_cp_settings (id, weighted, manager_share, decimals)
SELECT 1, 0, 100, 2 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_cp_settings WHERE id = 1);

-- competencies expected from a department + job role
CREATE TABLE IF NOT EXISTS hr_cp_role_competencies (
  id INT NOT NULL AUTO_INCREMENT,
  `department_id` INT NOT NULL,
  `job_role_id` INT NOT NULL,
  `competency_id` INT NOT NULL,
  `proficiency_level` TINYINT NOT NULL,
  `severity` ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  `days_to_acquire` INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_cp_role_competency (department_id, job_role_id, competency_id),
  KEY idx_hr_cp_role_competency_competency (competency_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_role_uploads (
  id INT NOT NULL AUTO_INCREMENT,
  `department_id` INT NOT NULL,
  `job_role_id` INT NOT NULL,
  `file_name` VARCHAR(250) NOT NULL,
  `row_count` INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_review_requests (
  id INT NOT NULL AUTO_INCREMENT,
  `employee_id` INT NOT NULL,
  `note` VARCHAR(500) NULL,
  `status` ENUM('pending','reviewed','declined') NOT NULL DEFAULT 'pending',
  `decided_by` INT NULL,
  `decided_at` DATETIME NULL,
  `decision_note` VARCHAR(500) NULL,
  `assessment_id` INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY idx_hr_cp_review_requests_employee (employee_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_review_request_items (
  id INT NOT NULL AUTO_INCREMENT,
  `request_id` INT NOT NULL,
  `competency_id` INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY idx_hr_cp_review_request_items_request (request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_assessments (
  id INT NOT NULL AUTO_INCREMENT,
  `employee_id` INT NOT NULL,
  `due_date` DATE NOT NULL,
  `note` VARCHAR(500) NULL,
  `status` ENUM('pending','completed','cancelled') NOT NULL DEFAULT 'pending',
  `review_request_id` INT NULL,
  `final_score` DECIMAL(5,2) NULL,
  `completed_at` DATETIME NULL,
  `completed_by` INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY idx_hr_cp_assessments_employee (employee_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_assessment_items (
  id INT NOT NULL AUTO_INCREMENT,
  `assessment_id` INT NOT NULL,
  `competency_id` INT NOT NULL,
  `expected_level` TINYINT NULL,
  `weight` DECIMAL(5,2) NULL,
  `employee_rating` TINYINT NULL,
  `employee_comment` VARCHAR(1000) NULL,
  `manager_rating` TINYINT NULL,
  `manager_comment` VARCHAR(1000) NULL,
  `rated_by` INT NULL,
  `final_score` DECIMAL(5,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_cp_assessment_item (assessment_id, competency_id),
  KEY idx_hr_cp_assessment_items_competency (competency_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_bulk_actions (
  id INT NOT NULL AUTO_INCREMENT,
  `action` VARCHAR(200) NOT NULL,
  `records` INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_cp_saved_analyses (
  id INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(120) NOT NULL,
  `employee_ids` JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
