-- B301 Training certificates: module code for the approval workflow of a certificate (crm_ke_hrms).
-- Certificates reuse hr_letter_templates / hr_generated_letters (letter_type = 'training_certificate'), so no new table.
USE crm_ke_hrms;
SET @training := (SELECT id FROM m_module WHERE code = 'hrms.training');
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Training Certificates', 'HRMS', NULL, 'hrms', @training, 1, 'hrms.training.certificate'
WHERE @training IS NOT NULL AND NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.training.certificate');
SELECT id, name, code, parent_id FROM m_module WHERE code LIKE 'hrms.training%' ORDER BY code;
