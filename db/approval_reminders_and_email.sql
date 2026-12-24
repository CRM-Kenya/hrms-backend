-- B104 approval reminder notification (crm_ke_hrms). Safe to run more than once.
INSERT INTO crm_ke_hrms.notification_templates (event_key, header_message, template, is_active, created_at)
SELECT 'approval.reminder', 'Approval reminder: #RequestType request',
       'A #RequestType request from #RequestedBy is still waiting for your approval. Please review it and approve or decline it.',
       1, NOW()
WHERE NOT EXISTS (SELECT 1 FROM crm_ke_hrms.notification_templates WHERE event_key = 'approval.reminder');
