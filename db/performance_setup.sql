-- Performance (HRMS > Performance and Self Service > Performance).
-- Creates new hr_pf_* tables in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_pf_cycles (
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
  KEY ix_hr_pf_cycles_cycle (cycle_id),
  KEY ix_hr_pf_cycles_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_objectives (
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
  KEY ix_hr_pf_objectives_cycle (cycle_id),
  KEY ix_hr_pf_objectives_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_backlog (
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
  KEY ix_hr_pf_backlog_cycle (cycle_id),
  KEY ix_hr_pf_backlog_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_my_objectives (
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
  KEY ix_hr_pf_my_objectives_cycle (cycle_id),
  KEY ix_hr_pf_my_objectives_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_achievements (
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
  KEY ix_hr_pf_achievements_cycle (cycle_id),
  KEY ix_hr_pf_achievements_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_pips (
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
  KEY ix_hr_pf_pips_cycle (cycle_id),
  KEY ix_hr_pf_pips_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_reviews (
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
  KEY ix_hr_pf_reviews_cycle (cycle_id),
  KEY ix_hr_pf_reviews_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_scores (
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
  KEY ix_hr_pf_scores_cycle (cycle_id),
  KEY ix_hr_pf_scores_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_bulk_actions (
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
  KEY ix_hr_pf_bulk_actions_cycle (cycle_id),
  KEY ix_hr_pf_bulk_actions_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_pf_settings (
  id INT NOT NULL AUTO_INCREMENT,
  `skey` VARCHAR(60) NOT NULL,
  `svalue` JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_pf_settings_key (skey)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
