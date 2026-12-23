-- B301 Training requests: the notifications of a decision. Run on crm_ke_hrms (the module hrms.training.request comes from
-- training_management.sql). Safe to run again.
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, (SELECT id FROM m_module WHERE code = 'hrms.training.request'), 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'training.request.approved' event_key, 'Training request approved' header_message,
         'Your training request #Code (#Title) has been approved' template UNION ALL
  SELECT 'training.request.declined', 'Training request declined',
         'Your training request #Code (#Title) has been declined by #UserName'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
SELECT id, event_key, header_message FROM notification_templates WHERE event_key LIKE 'training.request.%';
