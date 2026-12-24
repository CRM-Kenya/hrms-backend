-- B310 Report scheduling and distribution: what each schedule did on its last run, and the notification template. Safe to run again.
-- 1) new_hrms: last run of a schedule (so a run never repeats on the same day)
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

CALL add_col('hr_report_schedules', 'last_run_on', 'DATE NULL');
CALL add_col('hr_report_schedules', 'last_run_status', "VARCHAR(10) NULL");
CALL add_col('hr_report_schedules', 'last_run_message', 'VARCHAR(255) NULL');
CALL add_col('hr_report_schedules', 'run_count', 'INT UNSIGNED NOT NULL DEFAULT 0');
DROP PROCEDURE IF EXISTS add_col;

-- 2) crm_ke_hrms: the in-app / e-mail template
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, NULL, 'report', 1, t.header_message, t.event_key
FROM (
  SELECT 'report.schedule.delivered' event_key, 'Scheduled report ready' header_message,
         'The report "#ReportName" (schedule "#Schedule", #Rows rows) is attached to the e-mail sent to you.' template
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
