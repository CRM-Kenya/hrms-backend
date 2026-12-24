-- Performance cycles and company / department objectives belong to an organization.
-- organization_id empty = shared by every organization (the records made before this).
-- Run once, BEFORE restarting the HRMS backend (the models read the new column).

ALTER TABLE hr_pf_cycles
  ADD COLUMN organization_id INT UNSIGNED NULL AFTER employee_id,
  ADD KEY ix_hr_pf_cycles_org (organization_id);

ALTER TABLE hr_pf_objectives
  ADD COLUMN organization_id INT UNSIGNED NULL AFTER employee_id,
  ADD KEY ix_hr_pf_objectives_org (organization_id);
