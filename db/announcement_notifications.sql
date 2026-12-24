-- Announcements (B204): in-app notification when an announcement is published. Run once on the CRM schema. Safe to run again.
USE crm_ke_hrms;

INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT '#Title: #Summary', NULL, 'create', 1, 'New announcement', 'announcement.published'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates WHERE event_key = 'announcement.published');
