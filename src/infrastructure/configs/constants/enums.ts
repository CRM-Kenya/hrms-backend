/**
 * TODO: 未使用
 * unused
 */
export enum Validation_MSG {
  REQUIRED = 'is required',
  TOKEN_EXP = 'Token used too late',
  TOKEN_INVALID = 'Invalid token signature',
}

/**
 * TODO: 未使用
 * unused
 */
export enum ROLE {
  USER = 'user',
  SUPER_ADMIN = 'super_admin',
}

export enum Salutation {
  DR = 'Dr',
  MSS = 'M/S',
  MAS = 'Mas',
  Miss = 'Miss',
  MR = 'Mr',
  MRS = 'Mrs',
  MS = 'Ms',
  SHAIKH = 'Shaikh',
  SHAIKHA = 'Shaikha',
}

export enum Contract_Type {
  Permanent = 'permanent',
  Temporary = 'temporary',
}

export enum Module_Name {
  CRM = 'crm',
  HRMS = 'hrms',
}

export enum Payment_Type {
  CASH = 'cash',
  BANK_TRANSFER = 'bank_transfer',
}

export enum Gender {
  Male = 'male',
  Female = 'female',
  Other = 'other',
}

export enum Religion {
  CHRISTIANITY = 'christianity',
  ISLAM = 'islam',
  HINDUISM = 'hinduism',
  BUDDHISM = 'buddhism',
  SECULAR_NONRELIGIOUS = 'secular/nonreligious/agnostic/atheist',
  OTHER = 'other',
}

export enum Blood_Group {
  B_POSITIVE = 'B+',
  A_POSITIVE = 'A+',
  O_POSITIVE = 'O+',
  B_NEGATIVE = 'B-',
  A_NEGATIVE = 'A-',
  O_NEGATIVE = 'O-',
  AB_POSITIVE = 'AB+',
  AB_NEGATIVE = 'AB-',
}

export enum Allowance {
  Allowance1 = 'allowance1',
  Allowance2 = 'allowance2',
  Allowance3 = 'allowance3',
}

export enum Client_Type {
  New = 'new',
  Existing = 'existing',
}

export enum Lead_Source {
  External = 'external',
  Internal = 'internal',
  Existing_Client = 'existing_client',
}

export enum GoNoGo_Tools_Probability {
  Yes = 'yes',
  No = 'no',
  Maybe = 'maybe'
}

export enum GoNoGo_Client_Type {
  DRC = 'drc',
  IRC = 'irc',
  ALL = 'all'
}

export enum CustomerRisk {
  High,
  Medium,
  Low
}

export enum Access_Type {
  can_create = 'can_create',
  can_update = 'can_update',
  can_delete = 'can_delete',
  can_view = 'can_view',
  can_approve = 'can_approve',
  can_verify = 'can_verify',
  can_lock = 'can_lock'
}

/**
 * Enterprise Authorization Platform (EAP) — action set enforced by `employee_module_access`
 * / `permission_rules`. Superset of `Access_Type` (adds `can_export`); kept as a separate
 * enum because `Access_Type`/`rule` are the legacy row-visibility tables and must not change.
 */
export enum PermissionAction {
  can_view = 'can_view',
  can_create = 'can_create',
  can_update = 'can_update',
  can_delete = 'can_delete',
  can_approve = 'can_approve',
  can_verify = 'can_verify',
  can_export = 'can_export',
}

/** Row-visibility scope for a resolved `employee_module_access` / `permission_rules` grant. */
export enum VisibilityScope {
  SELF = 'SELF',
  HIERARCHY = 'HIERARCHY',
  SERVICE_LINE = 'SERVICE_LINE',
  ALL = 'ALL',
}

/**
 * Primitive condition operators supported by the generic Rule Engine (`permission_rule_access.operator`).
 * `field_name` is either a real record column/nested-path (e.g. "lead_owner", "$salesLead.created_by$")
 * evaluated against the record, OR a "requester.*" pseudo-field (e.g. "requester.department_id",
 * "requester.employee_id") evaluated against the requesting employee's own attributes instead of the
 * record — this is what lets a rule express "anyone in department 11/13" without a record-column match.
 */
export enum RuleConditionOperator {
  CURRENT_EMPLOYEE = 'CURRENT_EMPLOYEE',
  CURRENT_EMPLOYEE_HIERARCHY = 'CURRENT_EMPLOYEE_HIERARCHY',
  EQUALS = 'EQUALS',
  IN = 'IN',
  EXISTS_TEAM_MEMBER = 'EXISTS_TEAM_MEMBER',
}

export enum PermissionEnforcementMode {
  SHADOW = 'SHADOW',
  ENFORCE = 'ENFORCE',
}
