-- B205 Onboarding and Confirmation: organization of applicants / onboarding templates / batches, the approval modules
-- of offer letters and confirmation requests, and the notifications of the confirmation decisions.
-- Safe to run again.

-- 1. organization_id (HRMS is organization-wise; old rows stay shared with every organization)
DROP PROCEDURE IF EXISTS crm_ke_hrms.onb_add_org_column;
DELIMITER //
CREATE PROCEDURE crm_ke_hrms.onb_add_org_column(IN p_schema VARCHAR(64), IN p_table VARCHAR(64))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = p_schema AND table_name = p_table AND column_name = 'organization_id') THEN
    SET @sql = CONCAT('ALTER TABLE `', p_schema, '`.`', p_table, '` ADD COLUMN organization_id INT UNSIGNED NULL AFTER id, ADD KEY ix_', p_table, '_organization (organization_id)');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;
CALL crm_ke_hrms.onb_add_org_column('crm_ke_hrms', 'onboarding_applicants');
CALL crm_ke_hrms.onb_add_org_column('new_hrms', 'onboarding_batches');
CALL crm_ke_hrms.onb_add_org_column('new_hrms', 'onboarding_templates');
DROP PROCEDURE IF EXISTS crm_ke_hrms.onb_add_org_column;

USE crm_ke_hrms;

-- 2. Modules that own the approval cycles (approval_requests.module_id)
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Onboarding Offer Letters', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.onboarding.offer_letter'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.onboarding.offer_letter');
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Confirmation Letters', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.onboarding.confirmation_letter'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.onboarding.confirmation_letter');
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Confirmation Requests', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.onboarding.confirmation'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.onboarding.confirmation');

-- 3. Notification templates (in-app, to the employee the confirmation is about)
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, (SELECT id FROM m_module WHERE code = 'hrms.onboarding.confirmation'), 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'confirmation.confirmed' event_key, 'Employment confirmed' header_message,
         'Congratulations, your employment has been confirmed from #Date' template UNION ALL
  SELECT 'confirmation.extended', 'Probation extended',
         'Your probation has been extended to #Date' UNION ALL
  SELECT 'confirmation.request.declined', 'Confirmation request declined',
         'The #RequestType request for your probation has been declined by #UserName'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
