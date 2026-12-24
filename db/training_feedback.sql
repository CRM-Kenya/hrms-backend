-- B301 Training feedback forms: a programme is linked to the survey (feedback form) sent to the participants who attended and to the
-- survey administration made for them. The form itself, the questions, the answering and the results are the Surveys module.
-- Run on new_hrms (the columns) and crm_ke_hrms (the notification). Safe to run again.
USE new_hrms;
-- `feedback_survey_id` is already in training_programs (training_management.sql); only the administration is new
SET @has := (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'new_hrms' AND table_name = 'training_programs' AND column_name = 'feedback_administration_id');
SET @sql := IF(@has = 0, 'ALTER TABLE training_programs ADD COLUMN `feedback_administration_id` int unsigned DEFAULT NULL COMMENT ''Survey administration sent to the participants'' AFTER `feedback_survey_id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Please give your feedback on the training #Title (#Code) before #Date', (SELECT id FROM m_module WHERE code = 'hrms.training'), 'review', 1, 'Training feedback requested', 'training.feedback.requested'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'training.feedback.requested');
SELECT id, event_key, header_message FROM notification_templates WHERE event_key = 'training.feedback.requested';
