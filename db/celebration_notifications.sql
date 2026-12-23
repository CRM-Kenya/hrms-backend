-- B311 birthday and work-anniversary notifications (HRMS workspace).
-- Safe to run again: the module and each template are only added when missing.
USE crm_ke_hrms;

INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Workspace', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.workspace'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.workspace');

INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Happy birthday #Name! Everyone at the firm wishes you a wonderful day.', (SELECT id FROM m_module WHERE code = 'hrms.workspace'), 'review', 1, 'Happy birthday', 'employee.birthday'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'employee.birthday');
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Today is the birthday of #Name.', (SELECT id FROM m_module WHERE code = 'hrms.workspace'), 'review', 1, 'Birthday in your team', 'employee.birthday.team'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'employee.birthday.team');
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Happy work anniversary #Name! Thank you for #Years with the firm.', (SELECT id FROM m_module WHERE code = 'hrms.workspace'), 'review', 1, 'Happy work anniversary', 'employee.anniversary'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'employee.anniversary');
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT '#Name completes #Years with the firm today.', (SELECT id FROM m_module WHERE code = 'hrms.workspace'), 'review', 1, 'Work anniversary in your team', 'employee.anniversary.team'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'employee.anniversary.team');
SELECT id, event_key, header_message FROM notification_templates WHERE event_key LIKE 'employee.birthday%' OR event_key LIKE 'employee.anniversary%';
