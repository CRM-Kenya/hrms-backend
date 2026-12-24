-- Masters by organization: disciplinary offence categories, offences, sanction types and letter templates, exit certificate
-- (HR letter) templates, and employee document types each belong to one organization (organization_id = employees.emp_doc_sponsor_id).
-- A record without an organization (made before this change) stays visible to every organization. Safe to run again.
-- The document type master lives in the CRM schema (crm_ke_hrms); the CRM ignores the new column.
USE new_hrms;

DROP PROCEDURE IF EXISTS add_org_column;
DELIMITER //
CREATE PROCEDURE add_org_column(IN db VARCHAR(64), IN tbl VARCHAR(64), IN after_col VARCHAR(64))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = db AND table_name = tbl AND column_name = 'organization_id') = 0 THEN
    SET @sql = CONCAT('ALTER TABLE `', db, '`.`', tbl, '` ADD COLUMN organization_id INT UNSIGNED NULL AFTER `', after_col, '`, ADD KEY ix_', tbl, '_org (organization_id)');
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;

CALL add_org_column('new_hrms', 'hr_dc_offence_categories', 'id');
CALL add_org_column('new_hrms', 'hr_dc_offences', 'id');
CALL add_org_column('new_hrms', 'hr_dc_sanction_types', 'id');
CALL add_org_column('new_hrms', 'hr_dc_letter_templates', 'id');
CALL add_org_column('new_hrms', 'hr_letter_templates', 'id');
CALL add_org_column('crm_ke_hrms', 'm_employee_document_type', 'id');

DROP PROCEDURE IF EXISTS add_org_column;
