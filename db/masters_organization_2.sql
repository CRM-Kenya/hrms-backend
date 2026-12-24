-- Masters by organization (part 2): contract types, exit reasons and work days each belong to one organization
-- (organization_id = employees.emp_doc_sponsor_id). A record without an organization (made before this change) stays
-- visible to every organization. The unique keys on the title / name / target are replaced by plain keys: the API checks
-- that a title, a name or a target is free inside its organization. Safe to run again.
-- Job roles and departments are CRM masters (crm_ke_hrms) with no screen in the HRMS: they are not changed here.
USE new_hrms;

DROP PROCEDURE IF EXISTS add_org_column;
DROP PROCEDURE IF EXISTS drop_key;
DELIMITER //
CREATE PROCEDURE add_org_column(IN db VARCHAR(64), IN tbl VARCHAR(64), IN after_col VARCHAR(64))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = db AND table_name = tbl AND column_name = 'organization_id') = 0 THEN
    SET @sql = CONCAT('ALTER TABLE `', db, '`.`', tbl, '` ADD COLUMN organization_id INT UNSIGNED NULL AFTER `', after_col, '`, ADD KEY ix_', tbl, '_org (organization_id)');
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END //
CREATE PROCEDURE drop_key(IN db VARCHAR(64), IN tbl VARCHAR(64), IN key_name VARCHAR(64))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = db AND table_name = tbl AND index_name = key_name) > 0 THEN
    SET @sql = CONCAT('ALTER TABLE `', db, '`.`', tbl, '` DROP INDEX `', key_name, '`');
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;

CALL add_org_column('new_hrms', 'hr_contract_types', 'id');
CALL add_org_column('new_hrms', 'm_exit_reason', 'id');
CALL add_org_column('new_hrms', 'hr_work_days', 'id');

CALL drop_key('new_hrms', 'hr_contract_types', 'UQ_hr_contract_types_title');
CALL drop_key('new_hrms', 'm_exit_reason', 'UQ_m_exit_reason_name');
CALL drop_key('new_hrms', 'hr_work_days', 'UQ_hr_work_days_target');
-- keys the lookups still use (the dropped unique keys served them)
ALTER TABLE hr_contract_types ADD KEY ix_hr_contract_types_title (title);
ALTER TABLE m_exit_reason ADD KEY ix_m_exit_reason_name (name);
ALTER TABLE hr_work_days ADD KEY ix_hr_work_days_target (target_type, target_id);

DROP PROCEDURE IF EXISTS add_org_column;
DROP PROCEDURE IF EXISTS drop_key;
