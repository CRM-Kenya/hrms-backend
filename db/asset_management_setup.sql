-- HRMS > Asset Management: categories, the asset register and who holds which asset.
-- Creates three new tables in the HRMS database. Safe to run again.
USE new_hrms;

CREATE TABLE IF NOT EXISTS hr_asset_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_asset_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_assets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  asset_tag VARCHAR(60) NOT NULL,
  name VARCHAR(150) NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  serial_number VARCHAR(100) NULL,
  purchase_date DATE NULL,
  purchase_cost DECIMAL(14,2) NULL,
  `condition` ENUM('new','good','fair','poor') NOT NULL DEFAULT 'good',
  status ENUM('available','issued','under_repair','retired') NOT NULL DEFAULT 'available',
  notes VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hr_assets_tag (asset_tag),
  KEY ix_hr_assets_category (category_id),
  KEY ix_hr_assets_status (status),
  CONSTRAINT fk_hr_assets_category FOREIGN KEY (category_id) REFERENCES hr_asset_categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_asset_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  asset_id INT UNSIGNED NOT NULL,
  employee_id INT UNSIGNED NOT NULL,
  issued_on DATE NOT NULL,
  expected_return_on DATE NULL,
  issue_condition ENUM('new','good','fair','poor') NOT NULL,
  issue_notes VARCHAR(500) NULL,
  returned_on DATE NULL,
  return_condition ENUM('new','good','fair','poor') NULL,
  return_notes VARCHAR(500) NULL,
  returned_to INT UNSIGNED NULL,
  status ENUM('issued','returned') NOT NULL DEFAULT 'issued',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (id),
  KEY ix_hr_asset_assignments_asset (asset_id, status),
  KEY ix_hr_asset_assignments_employee (employee_id, status),
  CONSTRAINT fk_hr_asset_assignments_asset FOREIGN KEY (asset_id) REFERENCES hr_assets (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
