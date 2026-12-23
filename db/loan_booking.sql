-- B201 Loan Management: booking a loan and its repayment schedule. Safe to run again.
-- 1. new_hrms: booking fields on the loan request, and the repayment schedule (one row per monthly deduction)
USE new_hrms;
SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'new_hrms' AND table_name = 'hr_loan_requests' AND column_name = 'booking_status');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_loan_requests ADD COLUMN booking_status ENUM(''none'',''pending'',''declined'') NOT NULL DEFAULT ''none'' AFTER offer_responded_at, ADD COLUMN booked_at DATETIME NULL AFTER booking_status, ADD COLUMN booked_by INT NULL AFTER booked_at', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS hr_loan_repayments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_request_id INT UNSIGNED NOT NULL,
  employee_id INT UNSIGNED NOT NULL,
  organization_id INT UNSIGNED NULL,
  installment_no SMALLINT UNSIGNED NOT NULL,
  due_month DATE NOT NULL COMMENT 'first day of the month the deduction is made',
  principal DECIMAL(15,2) NOT NULL DEFAULT 0,
  interest DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'principal + interest',
  balance_after DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'what is still owed after this installment',
  status ENUM('due','paid') NOT NULL DEFAULT 'due',
  paid_on DATE NULL,
  payroll_ref VARCHAR(50) NULL,
  created_by INT NULL,
  updated_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_loan_repayments_installment (loan_request_id, installment_no),
  KEY ix_hr_loan_repayments_month (due_month, status),
  KEY ix_hr_loan_repayments_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. crm_ke_hrms: notification to the employee when the loan is booked
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Your loan #Code for #Amount is booked. The first deduction is in #Month', (SELECT id FROM m_module WHERE code = 'hrms.loans.request'), 'review', 1, 'Loan booked', 'loan.booked'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'loan.booked');
