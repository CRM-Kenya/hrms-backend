-- B205 Induction pack: the activities of an onboarding template (new_hrms). Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS `onboarding_template_activities` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `template_id` int unsigned NOT NULL COMMENT 'Onboarding template',
  `activity_name` varchar(255) NOT NULL COMMENT 'Activity of the induction pack',
  `description` text COMMENT 'Description',
  `duration_days` int DEFAULT NULL COMMENT 'Days the activity takes',
  `sequence_no` int NOT NULL DEFAULT 1 COMMENT 'Order inside the template',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_onboarding_template_activities_template` (`template_id`,`sequence_no`),
  CONSTRAINT `FK_template_id_onboarding_template_activities_templates` FOREIGN KEY (`template_id`) REFERENCES `onboarding_templates` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
