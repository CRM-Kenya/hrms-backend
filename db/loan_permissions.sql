-- B201 Loans (T0260): the permission codes (modules) of the Loans screens.
-- Run once on the HRMS database server. Only the schema crm_ke_hrms is touched. Safe to run again.
USE crm_ke_hrms;

-- parent: Loan Management (the Leave module hrms.leave and its children are built the same way)
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Loan Management', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.loans'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.loans');

SET @loans := (SELECT id FROM m_module WHERE code = 'hrms.loans');

-- children, one per group of screens
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT t.name, 'HRMS', NULL, 'hrms', @loans, 1, t.code
FROM (
  SELECT 'Loan Policies and Offer Settings' name, 'hrms.loans.policy' code UNION ALL
  SELECT 'Loan Repayments', 'hrms.loans.repayment' UNION ALL
  SELECT 'Loan Reports', 'hrms.loans.report'
) t
WHERE NOT EXISTS (SELECT 1 FROM m_module m WHERE m.code = t.code);

-- the module of the approval workflows of a loan request and a loan booking (hrms.loans.request, made by loan_apply.sql)
-- also belongs under the parent, so the permission matrix shows the four Loans modules together
UPDATE m_module SET parent_id = @loans WHERE code = 'hrms.loans.request' AND (parent_id IS NULL OR parent_id <> @loans);

SELECT id, name, code, parent_id FROM m_module WHERE code LIKE 'hrms.loans%' ORDER BY code;

-- ---------------------------------------------------------------------------------------------------------------
-- Seed: the Loans routes now check these codes (view / create / update / delete / approve). So nobody loses Loans on the
-- day it starts to be enforced, every current HRMS admin gets every action on the 5 Loans codes:
--   - employees assigned in System Control > HRMS admins (new_hrms.assign_admin_hrms_access),
--   - employees with view access on the HR module (id 90), and
--   - the job roles / designations with view access on the HR module.
-- An HRMS admin added later gets the Loans permissions in Settings > User Permissions. Safe to run again.
-- ---------------------------------------------------------------------------------------------------------------
INSERT INTO employee_module_access
  (emp_id, module_id, can_view, can_update, can_create, can_delete, can_approve, can_verify, can_export, created_by, updated_by, is_active, notes)
SELECT a.emp_id, m.id, 1, 1, 1, 1, 1, 1, 1, a.emp_id, a.emp_id, 1, 'Loans permissions, db/loan_permissions.sql'
FROM (
  SELECT DISTINCT employee_id AS emp_id FROM new_hrms.assign_admin_hrms_access
  UNION
  SELECT DISTINCT emp_id FROM employee_module_access WHERE module_id = 90 AND can_view = 1 AND is_active = 1 AND emp_id IS NOT NULL
) a
JOIN m_module m ON m.code IN ('hrms.loans', 'hrms.loans.policy', 'hrms.loans.request', 'hrms.loans.repayment', 'hrms.loans.report')
WHERE NOT EXISTS (SELECT 1 FROM employee_module_access x WHERE x.emp_id = a.emp_id AND x.module_id = m.id);

INSERT INTO designation_module_access
  (designation_id, job_role_id, module_id, can_view, can_update, can_create, can_delete, can_approve, can_verify, can_export)
SELECT d.designation_id, d.job_role_id, m.id, 1, 1, 1, 1, 1, 1, 1
FROM designation_module_access d
JOIN m_module m ON m.code IN ('hrms.loans', 'hrms.loans.policy', 'hrms.loans.request', 'hrms.loans.repayment', 'hrms.loans.report')
WHERE d.module_id = 90 AND d.can_view = 1
  AND NOT EXISTS (
    SELECT 1 FROM designation_module_access x
    WHERE x.module_id = m.id AND x.designation_id <=> d.designation_id AND x.job_role_id <=> d.job_role_id
  );

SELECT m.code, COUNT(DISTINCT e.emp_id) AS employees
FROM m_module m LEFT JOIN employee_module_access e ON e.module_id = m.id AND e.is_active = 1 AND e.can_view = 1
WHERE m.code LIKE 'hrms.loans%' GROUP BY m.code ORDER BY m.code;
