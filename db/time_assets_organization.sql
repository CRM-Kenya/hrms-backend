-- Shifts, asset categories and assets belong to an organization.
-- organization_id empty = shared by every organization (the records made before this).
-- Run once, BEFORE restarting the HRMS backend (the models read the new column).

ALTER TABLE hr_shifts
  ADD COLUMN organization_id INT UNSIGNED NULL AFTER id,
  ADD KEY ix_hr_shifts_org (organization_id);

-- a category name and an asset tag only have to be unique inside one organization
ALTER TABLE hr_asset_categories
  ADD COLUMN organization_id INT UNSIGNED NULL AFTER id,
  DROP INDEX uq_hr_asset_categories_name,
  ADD UNIQUE KEY uq_hr_asset_categories_org_name (organization_id, name);

ALTER TABLE hr_assets
  ADD COLUMN organization_id INT UNSIGNED NULL AFTER id,
  DROP INDEX uq_hr_assets_tag,
  ADD UNIQUE KEY uq_hr_assets_org_tag (organization_id, asset_tag),
  ADD KEY ix_hr_assets_org (organization_id);
