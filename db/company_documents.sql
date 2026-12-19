-- Self Service > Company > Documents: folders and the documents inside them.
-- Creates two new tables in the HRMS database and the ten folders Self Service showed before. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_company_folders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  description VARCHAR(255) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_company_folders_active (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_company_documents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  folder_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  path TEXT NOT NULL COMMENT 'S3 key',
  file_name VARCHAR(255) NULL,
  file_size INT UNSIGNED NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_company_documents_folder (folder_id, is_active),
  CONSTRAINT fk_hr_company_documents_folder FOREIGN KEY (folder_id) REFERENCES hr_company_folders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO hr_company_folders (name, description, sort_order)
SELECT f.name, f.description, f.sort_order FROM (
  SELECT 'P&C Manual' name, 'People & Culture policies and procedures' description, 1 sort_order UNION ALL
  SELECT 'Dressing for success', 'Dress code guide', 2 UNION ALL
  SELECT 'Dress-down Friday policy', NULL, 3 UNION ALL
  SELECT 'Staff welfare constitution', NULL, 4 UNION ALL
  SELECT 'GT Competency Framework', NULL, 5 UNION ALL
  SELECT 'Medical Insurance - Britam Provider Panel', NULL, 6 UNION ALL
  SELECT 'Grant Thornton Profile', NULL, 7 UNION ALL
  SELECT 'IT Policy', NULL, 8 UNION ALL
  SELECT 'Employee Allowance Policy', NULL, 9 UNION ALL
  SELECT 'Forms', 'HR forms to download and fill in', 10
) f WHERE NOT EXISTS (SELECT 1 FROM hr_company_folders x WHERE x.name = f.name);
