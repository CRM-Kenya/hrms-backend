-- One-off migration: move the 10 HRMS tables from the CRM database to the HRMS database.
-- Run once on every environment, BEFORE deploying the new hrms-backend / crm-api.
-- Find & replace CRM_DB_NAME (= env CRM_DB_NAME) and HRMS_DB_NAME (= env DB_NAME of hrms-backend) before running.
-- The CRM tables are left untouched (rename them at the end, see the commented RENAME statements) so the move can be rolled back.
-- Structures are the live CRM ones (SHOW CREATE TABLE, without foreign keys), so INSERT ... SELECT * is safe.
-- Ids are copied unchanged, so every foreign key / reference stays valid.

USE `HRMS_DB_NAME`;
SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE IF NOT EXISTS `approval_workflows` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL COMMENT 'Workflow name (e.g. Annual Leave, Profile Update, Probation Confirmation)',
  `show_approval_comment` tinyint NOT NULL DEFAULT (1) COMMENT 'Comment Settings: show approval comment box',
  `approval_comment_required` tinyint NOT NULL DEFAULT (0) COMMENT 'Comment Settings: approval comment is mandatory',
  `show_decline_comment` tinyint NOT NULL DEFAULT (1) COMMENT 'Comment Settings: show decline comment box',
  `decline_comment_required` tinyint NOT NULL DEFAULT (1) COMMENT 'Comment Settings: decline comment is mandatory',
  `reminder_enabled` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Reminder Settings: remind approvers of pending requests',
  `reminder_frequency` enum('daily','weekly') DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Reminder frequency (only "Daily" visible on screen; other values pending clarification)',
  `reminder_time` time DEFAULT NULL COMMENT 'Time of day the reminder is sent (e.g. 09:00)',
  `auto_reroute_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Enable auto re-route when an approver is unavailable',
  `escalation_enabled` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Escalate when the approver does not act (HRMS.xlsx: "Escalation Rules & Automatic Reassignment") - rule detail PENDING CONFIRMATION',
  `escalate_after_reminders` smallint DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Number of reminders before escalating to the next level - PENDING CONFIRMATION',
  `maker_checker_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Prevents the requester/creator from approving their own request',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_approval_workflows_name` (`name`),
  KEY `FK_created_by_approval_workflows_employees` (`created_by`),
  KEY `FK_updated_by_approval_workflows_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`approval_workflows` SELECT * FROM `CRM_DB_NAME`.`approval_workflows`;

CREATE TABLE IF NOT EXISTS `hr_policies` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'System generated policy code',
  `policy_type` enum('leave','exit','confirmation','expense','overtime','service','loan','promotion') NOT NULL COMMENT 'Module the policy belongs to',
  `title` varchar(120) NOT NULL COMMENT 'Policy title / name',
  `description` varchar(500) DEFAULT NULL COMMENT 'Policy description',
  `employee_category` enum('confirmed','unconfirmed','both') NOT NULL DEFAULT (_utf8mb4'both') COMMENT 'Who the policy covers / target employees',
  `approval_workflow_id` int unsigned DEFAULT NULL COMMENT 'Approval workflow applied to requests raised under this policy',
  `is_visible_to_all` tinyint NOT NULL DEFAULT (0) COMMENT 'Visibility: policy visible to all employees',
  `require_proof` tinyint NOT NULL DEFAULT (0) COMMENT 'Proof / file upload required when applying',
  `is_splittable` tinyint NOT NULL DEFAULT (0) COMMENT 'Policy condition: Splittable',
  `is_accrued` tinyint NOT NULL DEFAULT (0) COMMENT 'Policy condition: Accrued',
  `is_prorated` tinyint NOT NULL DEFAULT (0) COMMENT 'Policy condition: Prorated',
  `apply_all_paygrades` tinyint NOT NULL DEFAULT (0) COMMENT '1 = applies to all paygrades / pay groups (no pivot rows needed)',
  `apply_all_departments` tinyint NOT NULL DEFAULT (1) COMMENT '1 = applies to all departments (no pivot rows needed)',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policies_policy_type_title` (`policy_type`,`title`),
  UNIQUE KEY `UQ_hr_policies_code` (`code`),
  KEY `FK_created_by_hr_policies_employees` (`created_by`),
  KEY `FK_updated_by_hr_policies_employees` (`updated_by`),
  KEY `IDX_hr_policies_policy_type` (`policy_type`),
  KEY `IDX_hr_policies_approval_workflow_id` (`approval_workflow_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`hr_policies` SELECT * FROM `CRM_DB_NAME`.`hr_policies`;

CREATE TABLE IF NOT EXISTS `hr_bulk_upload_logs` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `module_id` int unsigned NOT NULL COMMENT 'Module',
  `upload_type` varchar(50) NOT NULL COMMENT 'e.g. leave_policy, leave_history, additional_leave_days, exit_history, applicants, confirmation_details',
  `organization_id` int unsigned DEFAULT NULL COMMENT 'Company selected for the upload',
  `file_name` varchar(255) NOT NULL COMMENT 'Uploaded file name',
  `file_path` text COMMENT 'Stored file path',
  `total_rows` int NOT NULL DEFAULT (0) COMMENT 'Rows in file',
  `success_rows` int NOT NULL DEFAULT (0) COMMENT 'Rows imported',
  `failed_rows` int NOT NULL DEFAULT (0) COMMENT 'Rows rejected',
  `error_file_path` text COMMENT 'Path of the validation error report',
  `status` enum('uploaded','validated','processed','failed') NOT NULL DEFAULT (_utf8mb4'uploaded') COMMENT 'Upload status',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_organization_id_hr_bulk_upload_logs_organization` (`organization_id`),
  KEY `FK_created_by_hr_bulk_upload_logs_employees` (`created_by`),
  KEY `IDX_hr_bulk_upload_logs_module_id_upload_type` (`module_id`,`upload_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`hr_bulk_upload_logs` SELECT * FROM `CRM_DB_NAME`.`hr_bulk_upload_logs`;

CREATE TABLE IF NOT EXISTS `hr_generated_letters` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(30) DEFAULT NULL COMMENT 'Reference number',
  `template_id` int NOT NULL COMMENT 'Template used',
  `letter_type` enum('certificate_of_service','offer_letter','confirmation_letter','promotion_letter','loan_offer_letter','other','appointment_letter','salary_review_letter','training_certificate') NOT NULL COMMENT 'Kind of letter',
  `employee_id` int unsigned DEFAULT NULL COMMENT 'Recipient employee',
  `applicant_id` int unsigned DEFAULT NULL COMMENT 'Recipient applicant (offer letters)',
  `entity_type` varchar(50) DEFAULT NULL COMMENT 'Source business table (exit_requests, employee_confirmations, employee_promotions, emp_loans ...)',
  `entity_id` int unsigned DEFAULT NULL COMMENT 'Source record id',
  `content` longtext COMMENT 'Rendered letter body with placeholders resolved',
  `file_path` text COMMENT 'Generated PDF path',
  `status` enum('draft','pending_approval','approved','sent','accepted','rejected','expired','cancelled') NOT NULL DEFAULT (_utf8mb4'draft') COMMENT 'Letter lifecycle status',
  `delivery_mode` enum('email','manual') DEFAULT NULL COMMENT 'Sent via mail or handed over manually',
  `sent_at` datetime DEFAULT NULL COMMENT 'Time sent',
  `expires_on` date DEFAULT NULL COMMENT 'Offer expiry date',
  `responded_at` datetime DEFAULT NULL COMMENT 'Acceptance / rejection time',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_template_id_hr_generated_letters_templates` (`template_id`),
  KEY `FK_created_by_hr_generated_letters_employees` (`created_by`),
  KEY `FK_updated_by_hr_generated_letters_employees` (`updated_by`),
  KEY `IDX_hr_generated_letters_employee_id` (`employee_id`),
  KEY `IDX_hr_generated_letters_applicant_id` (`applicant_id`),
  KEY `IDX_hr_generated_letters_entity_type_entity_id` (`entity_type`,`entity_id`),
  KEY `IDX_hr_generated_letters_letter_type_status` (`letter_type`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`hr_generated_letters` SELECT * FROM `CRM_DB_NAME`.`hr_generated_letters`;

CREATE TABLE IF NOT EXISTS `m_leave_status` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`m_leave_status` SELECT * FROM `CRM_DB_NAME`.`m_leave_status`;

CREATE TABLE IF NOT EXISTS `m_leave_request_type` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`m_leave_request_type` SELECT * FROM `CRM_DB_NAME`.`m_leave_request_type`;


CREATE TABLE IF NOT EXISTS `m_hr_lookup` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `lookup_type` varchar(50) NOT NULL COMMENT 'List identifier, e.g. identity_type, degree, grade, group_type, clearance_type, contract_type, region',
  `code` varchar(50) NOT NULL COMMENT 'Stable value stored in business tables',
  `name` varchar(150) NOT NULL COMMENT 'Display label',
  `sort_order` smallint NOT NULL DEFAULT (0) COMMENT 'Display order',
  `is_system` tinyint NOT NULL DEFAULT (0) COMMENT '1 = seeded value that cannot be deleted',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_m_hr_lookup_lookup_type_code` (`lookup_type`,`code`),
  KEY `FK_created_by_m_hr_lookup_employees` (`created_by`),
  KEY `FK_updated_by_m_hr_lookup_employees` (`updated_by`),
  KEY `IDX_m_hr_lookup_lookup_type` (`lookup_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`m_hr_lookup` SELECT * FROM `CRM_DB_NAME`.`m_hr_lookup`;

CREATE TABLE IF NOT EXISTS `assign_hr_attachment` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `entity_type` varchar(50) NOT NULL COMMENT 'Business table name',
  `entity_id` int unsigned NOT NULL COMMENT 'Record id',
  `path` text NOT NULL COMMENT 'Stored file path',
  `file_name` varchar(255) DEFAULT NULL COMMENT 'Original file name',
  `attachment_purpose` varchar(50) DEFAULT NULL COMMENT 'e.g. resignation_letter, proof, signed_copy',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_assign_hr_attachment_employees` (`created_by`),
  KEY `IDX_assign_hr_attachment_entity_type_entity_id` (`entity_type`,`entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`assign_hr_attachment` SELECT * FROM `CRM_DB_NAME`.`assign_hr_attachment`;

CREATE TABLE IF NOT EXISTS `permission_rules` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `module_id` int unsigned DEFAULT NULL,
  `action` enum('can_view','can_create','can_update','can_delete','can_approve','can_verify','can_export') NOT NULL,
  `visibility_scope` enum('SELF','HIERARCHY','SERVICE_LINE','ALL') DEFAULT NULL,
  `permission_priority` int unsigned NOT NULL DEFAULT '0',
  `condition_logic` enum('AND','OR') NOT NULL DEFAULT 'OR',
  `description` varchar(500) DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `updated_by` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_pr_module_action` (`module_id`,`action`,`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`permission_rules` SELECT * FROM `CRM_DB_NAME`.`permission_rules`;

CREATE TABLE IF NOT EXISTS `permission_rule_access` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `rule_id` int unsigned NOT NULL,
  `field_name` varchar(150) NOT NULL,
  `operator` varchar(50) NOT NULL,
  `comparison_value` varchar(255) DEFAULT NULL,
  `sort_order` int unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `fk_pra_rule` (`rule_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO `HRMS_DB_NAME`.`permission_rule_access` SELECT * FROM `CRM_DB_NAME`.`permission_rule_access`;

-- After checking the row counts, retire the CRM copies:
-- RENAME TABLE `CRM_DB_NAME`.`approval_workflows` TO `CRM_DB_NAME`.`approval_workflows_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`hr_policies` TO `CRM_DB_NAME`.`hr_policies_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`hr_bulk_upload_logs` TO `CRM_DB_NAME`.`hr_bulk_upload_logs_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`hr_generated_letters` TO `CRM_DB_NAME`.`hr_generated_letters_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`m_leave_status` TO `CRM_DB_NAME`.`m_leave_status_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`m_leave_request_type` TO `CRM_DB_NAME`.`m_leave_request_type_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`m_hr_lookup` TO `CRM_DB_NAME`.`m_hr_lookup_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`assign_hr_attachment` TO `CRM_DB_NAME`.`assign_hr_attachment_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`permission_rules` TO `CRM_DB_NAME`.`permission_rules_moved_bak`;
-- RENAME TABLE `CRM_DB_NAME`.`permission_rule_access` TO `CRM_DB_NAME`.`permission_rule_access_moved_bak`;

SET FOREIGN_KEY_CHECKS=1;
