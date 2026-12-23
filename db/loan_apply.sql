-- B201 Loan Management, employee side (Apply for loan). Safe to run again.
-- 1. new_hrms: guarantors chosen by the employee are kept on the loan request
USE new_hrms;
SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'new_hrms' AND table_name = 'hr_loan_requests' AND column_name = 'guarantor_ids');
SET @sql := IF(@has = 0, 'ALTER TABLE hr_loan_requests ADD COLUMN guarantor_ids JSON NULL AFTER reason', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. crm_ke_hrms: the module the approval workflow of a loan request belongs to, and the notifications to the employee
USE crm_ke_hrms;
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'HRMS Loan Requests', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.loans.request'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.loans.request');

INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, (SELECT id FROM m_module WHERE code = 'hrms.loans.request'), 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'loan.request.approved' event_key, 'Loan request approved' header_message,
         'Your loan request #Code for #Amount has been approved' template UNION ALL
  SELECT 'loan.request.declined', 'Loan request declined',
         'Your loan request #Code for #Amount has been declined by #UserName' UNION ALL
  SELECT 'loan.offer.sent', 'Loan offer received',
         'Your loan offer for request #Code is ready. Open My Loans to accept or decline it'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
