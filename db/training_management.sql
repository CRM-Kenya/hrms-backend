-- B301 Training Management (preliminary design from CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK.xlsx): 5 tables in new_hrms
-- and the permission modules in crm_ke_hrms. Safe to run again.

USE new_hrms;

-- the annual training calendar: one planned training event (HRMS is organization-wise: NULL = shared by every organization)
CREATE TABLE IF NOT EXISTS `training_programs` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `organization_id` int unsigned DEFAULT NULL,
  `code` varchar(20) DEFAULT NULL COMMENT 'Reference',
  `title` varchar(200) NOT NULL COMMENT 'Training title',
  `description` text COMMENT 'Description / objectives',
  `category` varchar(50) DEFAULT NULL COMMENT 'Training category (m_hr_lookup code)',
  `provider` varchar(200) DEFAULT NULL COMMENT 'Trainer / provider',
  `delivery_mode` enum('in_person','online','hybrid') DEFAULT NULL,
  `venue` varchar(200) DEFAULT NULL COMMENT 'Venue or link',
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `cpd_hours` decimal(6,2) DEFAULT NULL COMMENT 'CPD hours awarded on completion',
  `capacity` smallint DEFAULT NULL COMMENT 'Maximum participants',
  `calendar_year` smallint DEFAULT NULL,
  `feedback_survey_id` int unsigned DEFAULT NULL COMMENT 'Training feedback form (reuses Surveys)',
  `feedback_administration_id` int unsigned DEFAULT NULL COMMENT 'Survey administration sent to the participants who attended',
  `certificate_template_id` int DEFAULT NULL COMMENT 'Training certificate template',
  `status` enum('planned','open','in_progress','completed','cancelled') NOT NULL DEFAULT 'planned',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_training_programs_year_status` (`calendar_year`,`status`),
  KEY `ix_training_programs_start` (`start_date`),
  KEY `ix_training_programs_organization` (`organization_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- an employee asks for a training (a planned programme, or a new need), routed through the approval engine
CREATE TABLE IF NOT EXISTS `training_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee the training is for',
  `requested_by` int unsigned NOT NULL,
  `training_program_id` int unsigned DEFAULT NULL COMMENT 'NULL = a training that is not in the calendar',
  `requested_title` varchar(200) DEFAULT NULL,
  `justification` text,
  `estimated_cost` decimal(15,2) DEFAULT NULL,
  `status` enum('pending','approved','declined','cancelled') NOT NULL DEFAULT 'pending',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_training_requests_employee_status` (`employee_id`,`status`),
  KEY `ix_training_requests_program` (`training_program_id`),
  CONSTRAINT `FK_training_program_id_training_requests` FOREIGN KEY (`training_program_id`) REFERENCES `training_programs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- employees nominated to / attending a programme, with attendance, CPD hours and the certificate
CREATE TABLE IF NOT EXISTS `training_participants` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `training_program_id` int unsigned NOT NULL,
  `employee_id` int unsigned NOT NULL,
  `training_request_id` int unsigned DEFAULT NULL COMMENT 'Request that led to the nomination',
  `status` enum('nominated','enrolled','attended','completed','absent','withdrawn') NOT NULL DEFAULT 'nominated',
  `cpd_hours_awarded` decimal(6,2) DEFAULT NULL,
  `certificate_letter_id` int unsigned DEFAULT NULL COMMENT 'hr_generated_letters.id',
  `feedback_response_id` int unsigned DEFAULT NULL COMMENT 'survey_responses.id',
  `reminder_sent_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_training_participants_program_employee` (`training_program_id`,`employee_id`),
  KEY `ix_training_participants_employee` (`employee_id`),
  CONSTRAINT `FK_training_program_id_training_participants` FOREIGN KEY (`training_program_id`) REFERENCES `training_programs` (`id`),
  CONSTRAINT `FK_training_request_id_training_participants` FOREIGN KEY (`training_request_id`) REFERENCES `training_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- CPD hours allocated to and earned by an employee in a year
CREATE TABLE IF NOT EXISTS `employee_cpd_allocations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `year` smallint NOT NULL,
  `required_hours` decimal(6,2) NOT NULL DEFAULT '0.00',
  `earned_hours` decimal(6,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_employee_cpd_allocations_employee_year` (`employee_id`,`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- training needs analysis, optionally linked to a performance appraisal
CREATE TABLE IF NOT EXISTS `training_needs` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `appraisal_id` int unsigned DEFAULT NULL COMMENT 'Appraisal that identified the need',
  `need_title` varchar(200) NOT NULL,
  `description` text,
  `priority` enum('low','medium','high') NOT NULL DEFAULT 'medium',
  `training_program_id` int unsigned DEFAULT NULL COMMENT 'Programme that addresses the need',
  `status` enum('open','planned','closed') NOT NULL DEFAULT 'open',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_training_needs_employee` (`employee_id`),
  KEY `ix_training_needs_appraisal` (`appraisal_id`),
  CONSTRAINT `FK_training_program_id_training_needs` FOREIGN KEY (`training_program_id`) REFERENCES `training_programs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- the permission modules (a module of the training request also owns its approval workflows)
USE crm_ke_hrms;
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Training Management', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.training'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.training');
SET @training := (SELECT id FROM m_module WHERE code = 'hrms.training');
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Training Requests', 'HRMS', NULL, 'hrms', @training, 1, 'hrms.training.request'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.training.request');
SELECT id, name, code, parent_id FROM m_module WHERE code LIKE 'hrms.training%' ORDER BY code;
