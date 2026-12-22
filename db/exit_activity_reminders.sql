-- B206 Exit: notification templates of the clearance task reminders and escalations (in-app). Safe to run again.
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, (SELECT id FROM m_module WHERE code = 'hrms.exit.request'), 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'exit.activity.reminder' event_key, 'Exit task reminder' header_message,
         'Reminder: "#Activity" for #EmployeeName is due on #DueDate (assigned to #Assignee)' template UNION ALL
  SELECT 'exit.activity.escalation', 'Exit task escalated',
         'Escalation: "#Activity" for #EmployeeName was due on #DueDate and is still open (assigned to #Assignee)'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
