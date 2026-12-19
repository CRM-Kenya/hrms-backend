-- Self Service > Time Management: shifts, roster, attendance and time requests.
-- Creates four new tables in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_shifts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  grace_minutes SMALLINT NOT NULL DEFAULT 0 COMMENT 'minutes after the start time that still count as on time',
  location VARCHAR(150) NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_shift_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_id INT UNSIGNED NOT NULL,
  shift_id INT UNSIGNED NOT NULL,
  work_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_shift_assignments_employee_day (employee_id, work_date),
  KEY ix_hr_shift_assignments_shift (shift_id),
  CONSTRAINT fk_hr_shift_assignments_shift FOREIGN KEY (shift_id) REFERENCES hr_shifts (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_attendance (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_id INT UNSIGNED NOT NULL,
  work_date DATE NOT NULL,
  clock_in DATETIME NULL,
  clock_out DATETIME NULL,
  worked_minutes INT NOT NULL DEFAULT 0,
  status ENUM('on_time','late','absent') NOT NULL DEFAULT 'on_time',
  source ENUM('self','hr') NOT NULL DEFAULT 'self',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_attendance_employee_day (employee_id, work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_time_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_id INT UNSIGNED NOT NULL,
  approver_id INT UNSIGNED NOT NULL COMMENT 'direct supervisor when the request was sent',
  request_type ENUM('lateness','absence') NOT NULL,
  request_date DATE NOT NULL,
  expected_time TIME NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('pending','approved','declined','withdrawn') NOT NULL DEFAULT 'pending',
  decided_by INT UNSIGNED NULL,
  decided_at DATETIME NULL,
  decision_comment VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_time_requests_employee (employee_id, request_date),
  KEY ix_hr_time_requests_approver (approver_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
