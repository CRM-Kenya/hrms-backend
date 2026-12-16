-- Promotions & Salary Reviews. Run once on the CRM database (crm_ke_hrms). No table is created: employee_promotions already exists there.
-- Module that owns the promotion approval workflow (hr_module_settings.module_id, approval_requests.module_id)
INSERT INTO crm_ke_hrms.m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Promotions and Salary Reviews', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.promotions'
WHERE NOT EXISTS (SELECT 1 FROM crm_ke_hrms.m_module WHERE code = 'hrms.promotions');
