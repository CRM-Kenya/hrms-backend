-- B306 Whistleblowing: confidential reports, the case timeline and the designated case handlers.
-- Run once on the HRMS database server. Touches new_hrms (3 tables) and crm_ke_hrms (module + 2 notification templates). Safe to run again.
--
-- Anonymity: a report made anonymously never stores who made it (reporter_id and created_by stay empty). The reporter follows the
-- case with a tracking code that is shown once; only its SHA-256 is stored.
-- Access: only employees listed in hr_whistleblowing_handlers can read or work on reports; being an HRMS admin is not enough.
USE new_hrms;

CREATE TABLE IF NOT EXISTS `hr_whistleblowing_handlers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `organization_id` int unsigned DEFAULT NULL COMMENT 'The organization whose reports the handler works on; empty = every organization',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_hr_wb_handlers_employee` (`employee_id`),
  KEY `ix_hr_wb_handlers_organization` (`organization_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `hr_whistleblowing_reports` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'WB000001',
  `organization_id` int unsigned DEFAULT NULL COMMENT 'Organization of the reporter at the time (not the identity)',
  `category` enum('fraud','corruption','harassment','safety','misconduct','data_misuse','other') NOT NULL DEFAULT 'other',
  `subject` varchar(200) NOT NULL,
  `description` text NOT NULL,
  `incident_date` date DEFAULT NULL,
  `persons_involved` varchar(500) DEFAULT NULL,
  `is_anonymous` tinyint NOT NULL DEFAULT '0',
  `reporter_id` int unsigned DEFAULT NULL COMMENT 'Empty for an anonymous report',
  `tracking_hash` char(64) NOT NULL COMMENT 'SHA-256 of the tracking code the reporter keeps',
  `status` enum('received','under_review','investigation','resolved','closed','dismissed') NOT NULL DEFAULT 'received',
  `priority` enum('low','medium','high') NOT NULL DEFAULT 'medium',
  `assigned_to` int unsigned DEFAULT NULL COMMENT 'Designated handler working on it',
  `resolution` text,
  `closed_at` datetime DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL COMMENT 'Empty for an anonymous report',
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_wb_reports_code` (`code`),
  UNIQUE KEY `UQ_hr_wb_reports_tracking` (`tracking_hash`),
  KEY `ix_hr_wb_reports_status` (`status`),
  KEY `ix_hr_wb_reports_organization` (`organization_id`),
  KEY `ix_hr_wb_reports_reporter` (`reporter_id`),
  KEY `ix_hr_wb_reports_assigned` (`assigned_to`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `hr_whistleblowing_actions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `report_id` int unsigned NOT NULL,
  `action_type` enum('note','investigation','evidence','interview','decision','corrective_action','escalation') NOT NULL DEFAULT 'note',
  `details` text NOT NULL,
  `action_date` date DEFAULT NULL,
  `due_date` date DEFAULT NULL COMMENT 'Follow-up date of a corrective action',
  `status` enum('open','completed','cancelled') NOT NULL DEFAULT 'open',
  `visible_to_reporter` tinyint NOT NULL DEFAULT '0' COMMENT 'Shown to the reporter who follows the case with the tracking code',
  `performed_by` int unsigned NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_hr_wb_actions_report` (`report_id`),
  CONSTRAINT `FK_hr_wb_actions_report` FOREIGN KEY (`report_id`) REFERENCES `hr_whistleblowing_reports` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- the permission module and the notifications to the handlers (a report is not announced to anybody else)
USE crm_ke_hrms;
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'Whistleblowing', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.whistleblowing'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.whistleblowing');

INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'A new whistleblowing report #Code (#Category) was received', (SELECT id FROM m_module WHERE code = 'hrms.whistleblowing'), 'review', 1, 'New whistleblowing report', 'whistleblowing.report.received'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'whistleblowing.report.received');
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT 'Whistleblowing report #Code (#Category) was assigned to you', (SELECT id FROM m_module WHERE code = 'hrms.whistleblowing'), 'review', 1, 'Whistleblowing report assigned', 'whistleblowing.report.assigned'
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = 'whistleblowing.report.assigned');
SELECT id, event_key, header_message FROM notification_templates WHERE event_key LIKE 'whistleblowing.%';
