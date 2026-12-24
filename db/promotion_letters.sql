-- B304 Promotion letters and notification.
-- Run once on the HRMS database server. Only crm_ke_hrms is touched (employee_promotions lives there). Safe to run again.
--
-- employee_promotions.letter_id pointed to crm_ke_hrms.hr_generated_letters, an empty old copy; the real letters are in
-- new_hrms.hr_generated_letters, so the foreign key would refuse every letter. It is dropped, as the other keys across the two databases
-- (see dropped_foreign_keys.sql). letter_template_id keeps its key: an HRMS letter template is a row of templates.
USE crm_ke_hrms;

SET @fk := (SELECT COUNT(*) FROM information_schema.table_constraints
            WHERE constraint_schema = 'crm_ke_hrms' AND table_name = 'employee_promotions'
              AND constraint_name = 'FK_letter_id_employee_promotions_hr_generated_letters' AND constraint_type = 'FOREIGN KEY');
SET @sql := IF(@fk > 0, 'ALTER TABLE employee_promotions DROP FOREIGN KEY FK_letter_id_employee_promotions_hr_generated_letters', 'SELECT ''foreign key already dropped'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- the notification to the employee when the promotion or salary review takes effect
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Your #Type takes effect on #Date', (SELECT id FROM m_module WHERE code = 'hrms.promotions'), 'review', 1, 'Promotion update', 'promotion.effected'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'promotion.effected');
SELECT id, event_key, header_message FROM notification_templates WHERE event_key = 'promotion.effected';
