-- B301 Training materials: slides, documents and recordings of a programme (a stored file in S3 or a link), seen but not edited by
-- the participants. Run on new_hrms. Safe to run again.
USE new_hrms;
CREATE TABLE IF NOT EXISTS `training_materials` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `training_program_id` int unsigned NOT NULL,
  `title` varchar(200) NOT NULL,
  `material_type` enum('presentation','document','recording','other') NOT NULL DEFAULT 'document',
  `file_path` text COMMENT 'S3 key of the uploaded file',
  `file_name` varchar(255) DEFAULT NULL,
  `file_size` int unsigned DEFAULT NULL,
  `link_url` varchar(500) DEFAULT NULL COMMENT 'A link instead of a file (a recording kept elsewhere)',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_training_materials_program` (`training_program_id`,`is_active`),
  CONSTRAINT `FK_training_program_id_training_materials` FOREIGN KEY (`training_program_id`) REFERENCES `training_programs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
SELECT table_name FROM information_schema.tables WHERE table_schema = 'new_hrms' AND table_name = 'training_materials';
