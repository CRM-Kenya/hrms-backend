-- B308 Company documents: reminders for review dates and for acknowledgements. Safe to run again.
-- 1) new_hrms: what was already reminded, so a run never repeats a reminder inside its gap
USE new_hrms;

DROP PROCEDURE IF EXISTS add_col;
DELIMITER //
CREATE PROCEDURE add_col(IN tbl VARCHAR(64), IN col VARCHAR(64), IN ddl VARCHAR(255))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'new_hrms' AND table_name = tbl AND column_name = col) = 0 THEN
    SET @sql = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', ddl);
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;

CALL add_col('hr_company_documents', 'review_reminded_on', 'DATE NULL');
CALL add_col('hr_company_documents', 'ack_reminded_on', 'DATE NULL');
CALL add_col('hr_company_documents', 'ack_reminder_count', 'TINYINT UNSIGNED NOT NULL DEFAULT 0');
DROP PROCEDURE IF EXISTS add_col;

-- 2) crm_ke_hrms: the two in-app / e-mail templates
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, NULL, 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'company.document.review_due' event_key, 'Document due for review' header_message,
         '"#Title" in the folder "#Folder" is due for review on #ReviewDate (#DaysText)' template UNION ALL
  SELECT 'company.document.acknowledge_reminder', 'Please acknowledge a document',
         'Please read and acknowledge "#Title" in the folder "#Folder"'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
