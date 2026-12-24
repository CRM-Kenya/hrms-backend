-- Company documents (B308): who sees a folder, acknowledgement of a document and review dates. Run once on new_hrms.
-- Safe to run again. A folder made before this change stays visible to everyone.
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

CALL add_col('hr_company_folders', 'visibility', "ENUM('everyone','departments','employees') NOT NULL DEFAULT 'everyone'");
CALL add_col('hr_company_documents', 'requires_acknowledgement', 'TINYINT NOT NULL DEFAULT 0');
CALL add_col('hr_company_documents', 'review_date', 'DATE NULL');
DROP PROCEDURE IF EXISTS add_col;

-- the departments / employees a restricted folder is for
CREATE TABLE IF NOT EXISTS hr_company_folder_targets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  folder_id INT UNSIGNED NOT NULL,
  target_type ENUM('department','employee') NOT NULL,
  target_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_company_folder_target (folder_id, target_type, target_id),
  CONSTRAINT fk_hr_company_folder_targets_folder FOREIGN KEY (folder_id) REFERENCES hr_company_folders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- an employee confirms they have read a document
CREATE TABLE IF NOT EXISTS hr_company_document_acks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  document_id INT UNSIGNED NOT NULL,
  employee_id INT UNSIGNED NOT NULL,
  acknowledged_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_company_document_ack (document_id, employee_id),
  KEY ix_hr_company_document_acks_employee (employee_id),
  CONSTRAINT fk_hr_company_document_acks_document FOREIGN KEY (document_id) REFERENCES hr_company_documents (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
