-- Performance: employee appraisals (self-appraisal sent to the direct supervisor, then completed by them).
-- Creates one new table in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_pf_appraisals (
  id INT NOT NULL AUTO_INCREMENT,
  `cycle_id` INT NULL,
  `employee_id` INT NULL,
  `status` VARCHAR(30) NULL,
  `data` JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_pf_appraisals_cycle_employee (cycle_id, employee_id),
  KEY ix_hr_pf_appraisals_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Peer and upward evaluations (one colleague evaluating another).
CREATE TABLE IF NOT EXISTS hr_pf_evaluations (
  id INT NOT NULL AUTO_INCREMENT,
  `cycle_id` INT NULL,
  `employee_id` INT NULL,
  `status` VARCHAR(30) NULL,
  `data` JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_pf_evaluations_cycle (cycle_id),
  KEY ix_hr_pf_evaluations_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
