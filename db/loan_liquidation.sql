-- B201 Loan Management: early settlement (liquidation) of a booked loan. Run on the remote RDS (new_hrms and crm_ke_hrms).
USE new_hrms;

-- 1. installments that were settled early by one lump sum get the status 'liquidated'
ALTER TABLE hr_loan_repayments MODIFY COLUMN status ENUM('due','paid','liquidated') NOT NULL DEFAULT 'due';

-- 2. what was settled, when and by whom
SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'new_hrms' AND table_name = 'hr_loan_requests' AND column_name = 'liquidated_at');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_loan_requests ADD COLUMN liquidated_at DATETIME NULL AFTER outstanding_balance, ADD COLUMN liquidation_amount DECIMAL(15,2) NULL AFTER liquidated_at, ADD COLUMN liquidated_by INT NULL AFTER liquidation_amount', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. crm_ke_hrms: notification to the employee when the loan is settled early
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Your loan #Code is settled early. #Amount is deducted in #Month and the loan then closes', (SELECT id FROM m_module WHERE code = 'hrms.loans.request'), 'review', 1, 'Loan settled early', 'loan.liquidated'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'loan.liquidated');
