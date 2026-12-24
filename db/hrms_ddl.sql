-- hrms-backend database schema (DDL only, no data)
-- Database: new_hrms  (HRMS-owned tables: 113)
-- Employee, customer, contact and shared master tables are NOT here: they live in the CRM database (CRM_DB_NAME)
-- and are read through reference models. Foreign keys to those tables are intentionally absent
-- (see db/dropped_foreign_keys.sql).

CREATE DATABASE IF NOT EXISTS `new_hrms` DEFAULT CHARACTER SET utf8mb4;
USE `new_hrms`;

SET FOREIGN_KEY_CHECKS=0;

DROP TABLE IF EXISTS `air_ticket_details`;
CREATE TABLE `air_ticket_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `leave_req_id` int unsigned NOT NULL,
  `ticket_by` enum('Company','Own') NOT NULL,
  `ticket_for` enum('Self','Family','Both') NOT NULL,
  `shortage_days` int DEFAULT NULL,
  `entitled_tickets` int DEFAULT NULL,
  `entitled_sectore` varchar(50) DEFAULT NULL,
  `airline_id` int unsigned DEFAULT NULL,
  `passage` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK__leave_req_id___air_ticket_details` (`leave_req_id`),
  KEY `FK__airline_id___air_ticket_details` (`airline_id`),
  KEY `FK__passage___air_ticket_details` (`passage`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `announcement`;
CREATE TABLE `announcement` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `summary` text NOT NULL,
  `content` longtext NOT NULL,
  `action` enum('none','external_link') NOT NULL DEFAULT 'none',
  `external_link` varchar(500) DEFAULT NULL,
  `audience_type` enum('all_staff','category') NOT NULL DEFAULT 'all_staff',
  `is_published` tinyint NOT NULL DEFAULT '1',
  `published_at` datetime DEFAULT NULL,
  `receive_email_notification` tinyint NOT NULL DEFAULT '1',
  `receive_in_app_notification` tinyint NOT NULL DEFAULT '1',
  `expiry_date` date DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_by` int unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_by` int unsigned DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_announcement_employees` (`created_by`),
  KEY `FK_updated_by_announcement_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `announcement_participants`;
CREATE TABLE `announcement_participants` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `announcement_id` int unsigned NOT NULL,
  `filter_type` enum('employee','department','location','region') NOT NULL,
  `reference_id` int unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_announcement_participants_announcement_filter_reference` (`announcement_id`,`filter_type`,`reference_id`),
  KEY `FK_created_by_announcement_participants_employees` (`created_by`),
  KEY `FK_updated_by_announcement_participants_employees` (`updated_by`),
  CONSTRAINT `FK_announcement_id_announcement_participants_announcement` FOREIGN KEY (`announcement_id`) REFERENCES `announcement` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `approval_delegations`;
CREATE TABLE `approval_delegations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `delegator_id` int unsigned NOT NULL COMMENT 'Approver who delegates',
  `delegate_id` int unsigned NOT NULL COMMENT 'Employee who approves on their behalf',
  `module_id` int unsigned DEFAULT NULL COMMENT 'Limit to one module (NULL = all modules)',
  `start_date` date NOT NULL COMMENT 'Delegation start',
  `end_date` date NOT NULL COMMENT 'Delegation end',
  `reason` varchar(255) DEFAULT NULL COMMENT 'Reason, e.g. on leave',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_module_id_approval_delegations_m_module` (`module_id`),
  KEY `FK_created_by_approval_delegations_employees` (`created_by`),
  KEY `FK_updated_by_approval_delegations_employees` (`updated_by`),
  KEY `IDX_approval_delegations_delegator_id_start_date_end_date` (`delegator_id`,`start_date`,`end_date`),
  KEY `IDX_approval_delegations_delegate_id` (`delegate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `approval_request_steps`;
CREATE TABLE `approval_request_steps` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `approval_request_id` int unsigned NOT NULL COMMENT 'Parent approval instance',
  `workflow_step_id` int unsigned DEFAULT NULL COMMENT 'Source workflow step',
  `step_order` smallint NOT NULL COMMENT 'Sequence',
  `step_label` varchar(150) DEFAULT NULL COMMENT 'Display label, e.g. "People Manager"',
  `approver_id` int unsigned DEFAULT NULL COMMENT 'Resolved approver (NULL while a role step is unclaimed)',
  `status` enum('pending','approved','declined','skipped','rerouted') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Step decision',
  `comment` text COMMENT 'Approval / decline comment',
  `acted_by` int unsigned DEFAULT NULL COMMENT 'Employee who took the decision',
  `acted_at` datetime DEFAULT NULL COMMENT 'Decision time',
  `rerouted_from_id` int unsigned DEFAULT NULL COMMENT 'Original approver before re-route',
  `rerouted_by` int unsigned DEFAULT NULL COMMENT 'Admin who re-routed',
  `is_optional` tinyint NOT NULL DEFAULT (0) COMMENT 'Copied from workflow step',
  `reminder_count` smallint NOT NULL DEFAULT (0) COMMENT 'Automatic reminders sent',
  `last_reminded_at` datetime DEFAULT NULL COMMENT 'Last reminder time',
  `nudge_count` smallint NOT NULL DEFAULT (0) COMMENT '"Nudge next approver" actions by requester/admin',
  `last_nudged_at` datetime DEFAULT NULL COMMENT 'Last nudge time',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_approval_request_steps_approval_request_id_step_order` (`approval_request_id`,`step_order`),
  KEY `FK_workflow_step_id_approval_request_steps_approval_workflow_ste` (`workflow_step_id`),
  KEY `FK_acted_by_approval_request_steps_employees` (`acted_by`),
  KEY `FK_rerouted_from_id_approval_request_steps_employees` (`rerouted_from_id`),
  KEY `FK_rerouted_by_approval_request_steps_employees` (`rerouted_by`),
  KEY `IDX_approval_request_steps_approver_id_status` (`approver_id`,`status`),
  CONSTRAINT `FK_approval_request_id_approval_request_steps_approval_requests` FOREIGN KEY (`approval_request_id`) REFERENCES `approval_requests` (`id`),
  CONSTRAINT `FK_workflow_step_id_approval_request_steps_approval_workflow_ste` FOREIGN KEY (`workflow_step_id`) REFERENCES `approval_workflow_steps` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `approval_requests`;
CREATE TABLE `approval_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `workflow_id` int unsigned NOT NULL COMMENT 'Workflow snapshot used',
  `module_id` int unsigned NOT NULL COMMENT 'Owning module (centralized authorization module registry)',
  `entity_type` varchar(50) NOT NULL COMMENT 'Business table name, e.g. leave_request, exit_requests, requisition_requests',
  `entity_id` int unsigned NOT NULL COMMENT 'Primary key of the business record',
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Policy that selected this workflow (if any)',
  `requester_id` int unsigned NOT NULL COMMENT 'Employee the request is about',
  `initiated_by` int unsigned NOT NULL COMMENT 'Employee who raised it (maker)',
  `current_step_order` smallint DEFAULT NULL COMMENT 'Step currently awaiting action',
  `status` enum('pending','approved','declined','cancelled','bypassed') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Overall approval status',
  `submitted_at` datetime NOT NULL COMMENT 'Submission time',
  `completed_at` datetime DEFAULT NULL COMMENT 'Time the final decision was taken',
  `is_current` tinyint NOT NULL DEFAULT (1) COMMENT '1 = active approval cycle of the record (0 when re-submitted)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_workflow_id_approval_requests_approval_workflows` (`workflow_id`),
  KEY `FK_initiated_by_approval_requests_employees` (`initiated_by`),
  KEY `FK_created_by_approval_requests_employees` (`created_by`),
  KEY `FK_updated_by_approval_requests_employees` (`updated_by`),
  KEY `IDX_approval_requests_entity_type_entity_id_is_current` (`entity_type`,`entity_id`,`is_current`),
  KEY `IDX_approval_requests_module_id_status` (`module_id`,`status`),
  KEY `IDX_approval_requests_requester_id` (`requester_id`),
  KEY `FK_policy_id_approval_requests_hr_policies` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `approval_workflow_steps`;
CREATE TABLE `approval_workflow_steps` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `workflow_id` int unsigned NOT NULL COMMENT 'Parent workflow',
  `step_order` smallint NOT NULL COMMENT 'Sequence of the step (1 = first approver)',
  `approver_type` enum('reporting_line','admin_role','employee') NOT NULL COMMENT 'How the approver is resolved',
  `reporting_line_type` enum('line_manager','hod','partner','director','ceo') DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Used when approver_type = reporting_line (People Manager, Partner, CEO ... exact list pending clarification)',
  `department_id` int unsigned DEFAULT NULL COMMENT 'Admin role: approvers from this department (e.g. People & Culture)',
  `designation_id` int unsigned DEFAULT NULL COMMENT 'Admin role: approvers holding this designation (e.g. Director)',
  `job_role_id` int unsigned DEFAULT NULL COMMENT 'Admin role: approvers holding this job role (e.g. Director - People & Culture)',
  `employee_id` int unsigned DEFAULT NULL COMMENT 'Fixed approver when approver_type = employee',
  `is_optional` tinyint NOT NULL DEFAULT (0) COMMENT 'Step can be skipped ("Optional" checkbox)',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_approval_workflow_steps_workflow_id_step_order` (`workflow_id`,`step_order`),
  KEY `FK_department_id_approval_workflow_steps_m_department` (`department_id`),
  KEY `FK_designation_id_approval_workflow_steps_m_designation` (`designation_id`),
  KEY `FK_job_role_id_approval_workflow_steps_m_job_roles` (`job_role_id`),
  KEY `FK_employee_id_approval_workflow_steps_employees` (`employee_id`),
  KEY `FK_created_by_approval_workflow_steps_employees` (`created_by`),
  KEY `FK_updated_by_approval_workflow_steps_employees` (`updated_by`),
  KEY `IDX_approval_workflow_steps_workflow_id` (`workflow_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `assign_admin_hrms_access`;
CREATE TABLE `assign_admin_hrms_access` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `organization_id` int unsigned DEFAULT NULL,
  `roles_id` int unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_assign_admin_hrms_access_employee_org_role` (`employee_id`,`organization_id`,`roles_id`),
  KEY `FK_roles_id_assign_admin_hrms_access_m_hrms_roles` (`roles_id`),
  KEY `FK_created_by_assign_admin_hrms_access_employees` (`created_by`),
  KEY `FK_updated_by_assign_admin_hrms_access_employees` (`updated_by`),
  KEY `FK_organization_id_assign_admin_hrms_access_organization` (`organization_id`),
  CONSTRAINT `FK_roles_id_assign_admin_hrms_access_m_hrms_roles` FOREIGN KEY (`roles_id`) REFERENCES `m_hrms_roles` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_advances`;
CREATE TABLE `emp_advances` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `advance_type` varchar(255) NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_date` date DEFAULT NULL,
  `effective_month` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_emp_advances_updated_by` (`updated_by`),
  KEY `FK_emp_advances_created_by` (`created_by`),
  KEY `FK_emp_advances_employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_csr_deductions`;
CREATE TABLE `emp_csr_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_csr_deductions_by_employees` (`updated_by`),
  KEY `FK_created_csr_deductions_by_employees` (`created_by`),
  KEY `FK_employee_id_csr_deductions_employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_final_settlement`;
CREATE TABLE `emp_final_settlement` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `is_bahraini` tinyint NOT NULL DEFAULT (0),
  `employee_id` int unsigned NOT NULL,
  `effective_month` varchar(255) DEFAULT NULL,
  `emp_code` varchar(255) DEFAULT NULL,
  `designation_id` int unsigned DEFAULT NULL,
  `department_id` int unsigned DEFAULT NULL,
  `basic` varchar(255) DEFAULT NULL,
  `hra` varchar(255) DEFAULT NULL,
  `car_allowance` varchar(255) DEFAULT NULL,
  `cross_selling_allowance` varchar(255) DEFAULT NULL,
  `total_salary` varchar(255) DEFAULT NULL,
  `gross_salary` varchar(255) DEFAULT NULL,
  `other_deduction` varchar(255) DEFAULT NULL,
  `bank_charge` varchar(255) DEFAULT NULL,
  `nita` varchar(255) DEFAULT NULL,
  `advance` varchar(255) DEFAULT NULL,
  `loans` varchar(255) DEFAULT NULL,
  `other_allowance` varchar(255) DEFAULT NULL,
  `bonus` varchar(255) DEFAULT NULL,
  `emp_nssf` varchar(255) DEFAULT NULL,
  `nssf_tire_one` varchar(255) DEFAULT NULL,
  `nssf_tire_two` varchar(255) DEFAULT NULL,
  `emp_paye` varchar(255) DEFAULT NULL,
  `emp_housig` varchar(255) DEFAULT NULL,
  `emp_shif` varchar(255) DEFAULT NULL,
  `pension` varchar(255) DEFAULT NULL,
  `emp_pension` varchar(255) DEFAULT NULL,
  `org_pension` varchar(255) DEFAULT NULL,
  `emp_total_deduction` varchar(255) DEFAULT NULL,
  `org_nssf` varchar(255) DEFAULT NULL,
  `org_housing` varchar(255) DEFAULT NULL,
  `relief_housing` varchar(255) DEFAULT NULL,
  `relief_shif` varchar(255) DEFAULT NULL,
  `relief_nssf` varchar(255) DEFAULT NULL,
  `tax_relief` varchar(255) DEFAULT NULL,
  `gross_taxable` varchar(255) DEFAULT NULL,
  `exchange_rate` varchar(255) DEFAULT NULL,
  `currency_id` int unsigned DEFAULT NULL,
  `sponsor_id` int unsigned DEFAULT NULL,
  `date_of_joining` date NOT NULL,
  `last_working_day` date NOT NULL,
  `total_working_days` varchar(50) NOT NULL,
  `total_allowance` varchar(50) NOT NULL,
  `indemnity_pay` varchar(50) NOT NULL,
  `total_leave_balance` varchar(50) NOT NULL,
  `total_leave_pay` varchar(50) NOT NULL,
  `final_settlement_amount` varchar(50) NOT NULL,
  `recruitment_expenses` varchar(50) NOT NULL,
  `net_salary` varchar(255) DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `remarks` text,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `reviewed_by` int unsigned DEFAULT NULL,
  `rejected_at` datetime DEFAULT NULL,
  `rejected_by` int unsigned DEFAULT NULL,
  `approved_at` datetime DEFAULT NULL,
  `approved_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `payroll_from` date NOT NULL,
  `payroll_to` date NOT NULL,
  `is_final_approver` tinyint NOT NULL DEFAULT (0),
  `final_approved_at` datetime DEFAULT NULL,
  `final_approved_by` int unsigned DEFAULT NULL,
  `paye_charged` varchar(255) DEFAULT NULL,
  `staff_welfare` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `employee_id` (`employee_id`),
  KEY `designation_id` (`designation_id`),
  KEY `department_id` (`department_id`),
  KEY `currency_id` (`currency_id`),
  KEY `sponsor_id` (`sponsor_id`),
  KEY `created_by` (`created_by`),
  KEY `updated_by` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_final_settlement_allowance`;
CREATE TABLE `emp_final_settlement_allowance` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `final_settlement_id` int unsigned DEFAULT NULL,
  `allowance_id` int unsigned DEFAULT NULL,
  `amount` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK__final_settlement_id` (`final_settlement_id`),
  KEY `FK__allowance_settlement_id__m_allowance` (`allowance_id`),
  CONSTRAINT `FK__final_settlement_id` FOREIGN KEY (`final_settlement_id`) REFERENCES `emp_final_settlement` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_helb_deductions`;
CREATE TABLE `emp_helb_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_by_emp_helb_deductions_employees` (`updated_by`),
  KEY `FK_created_by_emp_helb_deductions_employees` (`created_by`),
  KEY `FK_employee_id__employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_hfcl_deductions`;
CREATE TABLE `emp_hfcl_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_by_emp_hfcl_deductions_employees` (`updated_by`),
  KEY `FK_created_by_emp_hfcl_deductions_employees` (`created_by`),
  KEY `FK_employee_id_emp_hfcl_deductions_employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_loans`;
CREATE TABLE `emp_loans` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `loans_type` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_date` date DEFAULT NULL,
  `effective_month` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `remaining_amt` varchar(255) DEFAULT NULL,
  `remaining_installment` varchar(255) DEFAULT NULL,
  `requested_amount` varchar(255) DEFAULT NULL,
  `code` varchar(20) DEFAULT NULL COMMENT 'Loan reference',
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Loan policy (Type)',
  `payment_date` date DEFAULT NULL COMMENT 'Payment (disbursement) date',
  `monthly_deduction` decimal(15,2) DEFAULT NULL COMMENT 'Monthly deduction',
  `tenure_months` smallint DEFAULT NULL COMMENT 'Loan duration in months',
  `interest_amount` decimal(15,2) DEFAULT NULL COMMENT 'Interest charged',
  `total_repayable` decimal(15,2) DEFAULT NULL COMMENT 'Principal + interest',
  `status` enum('pending','approved','offer_sent','booked','running','completed','liquidated','declined','cancelled') DEFAULT NULL COMMENT 'Loan status (NULL on legacy rows)',
  `crms_reference_code` varchar(50) DEFAULT NULL COMMENT 'CRMS reference code',
  `offer_letter_id` int unsigned DEFAULT NULL COMMENT 'Loan offer letter',
  PRIMARY KEY (`id`),
  KEY `FK_emp_loans_updated_by` (`updated_by`),
  KEY `FK_emp_loans_created_by` (`created_by`),
  KEY `FK_emp_loans_employee_id` (`employee_id`),
  KEY `FK_policy_id_emp_loans_hr_policies` (`policy_id`),
  KEY `FK_offer_letter_id_emp_loans_hr_generated_letters` (`offer_letter_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_mhasibu_sacco_deductions`;
CREATE TABLE `emp_mhasibu_sacco_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_by_mhasibu_sacco_employees` (`updated_by`),
  KEY `FK_created_by_mhasibu_sacco_employees` (`created_by`),
  KEY `FK_employee_id_mhasibu_sacco_employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_other_allowance`;
CREATE TABLE `emp_other_allowance` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `allowance_type` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_emp_other_allownce_updated_by` (`updated_by`),
  KEY `FK_emp_other_allownce_created_by` (`created_by`),
  KEY `FK_emp_other_allownce_employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_other_deductions`;
CREATE TABLE `emp_other_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `deductions_type` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_date` date DEFAULT NULL,
  `effective_month` varchar(255) DEFAULT NULL,
  `created_by` int unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_by_employees` (`updated_by`),
  KEY `FK_employee_id_employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_payroll_timesheet`;
CREATE TABLE `emp_payroll_timesheet` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `employee_code` varchar(50) NOT NULL,
  `total_hrs` varchar(50) NOT NULL,
  `total_working_hrs` varchar(50) NOT NULL,
  `total_approved_hrs` varchar(50) NOT NULL,
  `total_eligible_hrs` varchar(50) NOT NULL,
  `effective_month` varchar(50) NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `remarks` text,
  `is_full_approved` tinyint NOT NULL DEFAULT (0),
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `employee_id` (`employee_id`),
  KEY `created_by` (`created_by`),
  KEY `updated_by` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_settlement_recruitment_expenses`;
CREATE TABLE `emp_settlement_recruitment_expenses` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `final_settlement_id` int unsigned DEFAULT NULL,
  `description` varchar(250) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_frecruitment_expenses_inal_settlement_id` (`final_settlement_id`),
  CONSTRAINT `FK_frecruitment_expenses_inal_settlement_id` FOREIGN KEY (`final_settlement_id`) REFERENCES `emp_final_settlement` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `emp_welfare_deductions`;
CREATE TABLE `emp_welfare_deductions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL,
  `amount` varchar(255) NOT NULL,
  `remarks` text,
  `effective_month` varchar(255) DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`),
  KEY `FK_updated_welfare_deductions_by_employees` (`updated_by`),
  KEY `FK_created_welfare_deductions_by_employees` (`created_by`),
  KEY `FK_employee_id_welfare_deductions_employees` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_addresses`;
CREATE TABLE `employee_addresses` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `address` text NOT NULL COMMENT 'Residential address',
  `nearest_bus_stop` varchar(150) DEFAULT NULL COMMENT 'Nearest Bus Stop',
  `nearest_land_mark` varchar(150) DEFAULT NULL COMMENT 'Nearest Land Mark',
  `city` varchar(100) DEFAULT NULL COMMENT 'City (free text on screen)',
  `country_id` int unsigned NOT NULL COMMENT 'Country',
  `state_id` int unsigned DEFAULT NULL COMMENT 'County (existing state/county master)',
  `attachment_id` int unsigned DEFAULT NULL COMMENT 'Proof of Address upload',
  `is_primary` tinyint NOT NULL DEFAULT (0) COMMENT 'Primary address',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_country_id_employee_addresses_m_countries` (`country_id`),
  KEY `FK_state_id_employee_addresses_m_state` (`state_id`),
  KEY `FK_attachment_id_employee_addresses_assign_employee_attachment` (`attachment_id`),
  KEY `FK_created_by_employee_addresses_employees` (`created_by`),
  KEY `FK_updated_by_employee_addresses_employees` (`updated_by`),
  KEY `IDX_employee_addresses_employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_confirmation_requests`;
CREATE TABLE `employee_confirmation_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `confirmation_id` int unsigned NOT NULL COMMENT 'Confirmation record',
  `request_type` enum('confirmation','extension') NOT NULL COMMENT 'Confirmation or extension request',
  `requested_by` int unsigned NOT NULL COMMENT 'Requester',
  `extension_months` smallint DEFAULT NULL COMMENT 'Extension length in months',
  `proposed_date` date DEFAULT NULL COMMENT 'Proposed confirmation / new due date',
  `remarks` text COMMENT 'Remarks',
  `status` enum('pending','approved','declined','cancelled') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Request status',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_requested_by_employee_confirmation_requests_employees` (`requested_by`),
  KEY `FK_created_by_employee_confirmation_requests_employees` (`created_by`),
  KEY `FK_updated_by_employee_confirmation_requests_employees` (`updated_by`),
  KEY `IDX_employee_confirmation_requests_confirmation_id` (`confirmation_id`),
  KEY `IDX_employee_confirmation_requests_status` (`status`),
  CONSTRAINT `FK_confirmation_id_employee_confirmation_requests_employee_confi` FOREIGN KEY (`confirmation_id`) REFERENCES `employee_confirmations` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_confirmations`;
CREATE TABLE `employee_confirmations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Confirmation policy',
  `batch_id` int unsigned DEFAULT NULL COMMENT 'Onboarding batch',
  `probation_start_date` date NOT NULL COMMENT 'Probation start',
  `due_date` date NOT NULL COMMENT 'Confirmation due date (start + policy duration)',
  `extended_due_date` date DEFAULT NULL COMMENT 'Due date after extension',
  `status` enum('on_probation','pending_confirmation','confirmed','extended','not_confirmed') NOT NULL DEFAULT (_utf8mb4'on_probation') COMMENT 'Confirmation status',
  `confirmed_date` date DEFAULT NULL COMMENT 'Date confirmed',
  `letter_id` int unsigned DEFAULT NULL COMMENT 'Confirmation letter issued',
  `bulk_upload_id` int unsigned DEFAULT NULL COMMENT 'Set when loaded through "Upload Confirmation Details"',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_policy_id_employee_confirmations_hr_policies` (`policy_id`),
  KEY `FK_batch_id_employee_confirmations_onboarding_batches` (`batch_id`),
  KEY `FK_letter_id_employee_confirmations_hr_generated_letters` (`letter_id`),
  KEY `FK_bulk_upload_id_employee_confirmations_hr_bulk_upload_logs` (`bulk_upload_id`),
  KEY `FK_created_by_employee_confirmations_employees` (`created_by`),
  KEY `FK_updated_by_employee_confirmations_employees` (`updated_by`),
  KEY `IDX_employee_confirmations_employee_id` (`employee_id`),
  KEY `IDX_employee_confirmations_status_due_date` (`status`,`due_date`),
  CONSTRAINT `FK_batch_id_employee_confirmations_onboarding_batches` FOREIGN KEY (`batch_id`) REFERENCES `onboarding_batches` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_contract_requests`;
CREATE TABLE `employee_contract_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'Request reference',
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `contract_id` int unsigned DEFAULT NULL COMMENT 'Contract concerned',
  `request_type` enum('update','extension') NOT NULL COMMENT 'Kind of contract request',
  `proposed_end_date` date DEFAULT NULL COMMENT 'New contract end date (extension)',
  `proposed_supervisor_id` int unsigned DEFAULT NULL COMMENT 'New supervisor (update)',
  `details` text COMMENT 'Requested change / terms of employment',
  `status` enum('pending','approved','declined','cancelled','effected') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Request status',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_proposed_supervisor_id_employee_contract_requests_employees` (`proposed_supervisor_id`),
  KEY `FK_created_by_employee_contract_requests_employees` (`created_by`),
  KEY `FK_updated_by_employee_contract_requests_employees` (`updated_by`),
  KEY `IDX_employee_contract_requests_employee_id_status` (`employee_id`,`status`),
  KEY `IDX_employee_contract_requests_contract_id` (`contract_id`),
  CONSTRAINT `FK_contract_id_employee_contract_requests_employee_contracts` FOREIGN KEY (`contract_id`) REFERENCES `employee_contracts` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_contracts`;
CREATE TABLE `employee_contracts` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `contract_type` varchar(30) NOT NULL COMMENT '[PENDING CONFIRMATION] Contract type (existing employees.emp_contract_type values ''permanent'',''temporary''; fixed-term etc. pending clarification)',
  `contract_start_date` date NOT NULL COMMENT 'Contract Start Date',
  `contract_end_date` date DEFAULT NULL COMMENT 'Contract end date (NULL = open ended)',
  `employment_start_date` date DEFAULT NULL COMMENT 'Start Date of Employment',
  `designation_id` int unsigned DEFAULT NULL COMMENT 'Pay Group',
  `paygrade_id` int unsigned DEFAULT NULL COMMENT 'Pay Grade',
  `annual_gross_salary` decimal(15,2) DEFAULT NULL COMMENT 'Annual/Gross Salary',
  `currency_id` int unsigned DEFAULT NULL COMMENT 'Salary currency',
  `is_current` tinyint NOT NULL DEFAULT (1) COMMENT 'Current contract',
  `remarks` text COMMENT 'Remarks',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_designation_id_employee_contracts_m_designation` (`designation_id`),
  KEY `FK_paygrade_id_employee_contracts_m_paygrade` (`paygrade_id`),
  KEY `FK_currency_id_employee_contracts_m_currency` (`currency_id`),
  KEY `FK_created_by_employee_contracts_employees` (`created_by`),
  KEY `FK_updated_by_employee_contracts_employees` (`updated_by`),
  KEY `IDX_employee_contracts_employee_id_is_current` (`employee_id`,`is_current`),
  KEY `IDX_employee_contracts_contract_end_date` (`contract_end_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_education`;
CREATE TABLE `employee_education` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `school` varchar(200) NOT NULL COMMENT 'School / institution',
  `course` varchar(200) NOT NULL COMMENT 'Course',
  `degree` varchar(100) NOT NULL COMMENT '[PENDING CONFIRMATION] Degree (dropdown; option list pending clarification)',
  `grade` varchar(50) DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Grade (dropdown; option list pending clarification)',
  `start_date` date NOT NULL COMMENT 'Start date',
  `end_date` date NOT NULL COMMENT 'End date',
  `comment` text COMMENT 'Comment',
  `attachment_id` int unsigned DEFAULT NULL COMMENT 'Proof of Qualification upload',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_attachment_id_employee_education_assign_employee_attachment` (`attachment_id`),
  KEY `FK_created_by_employee_education_employees` (`created_by`),
  KEY `FK_updated_by_employee_education_employees` (`updated_by`),
  KEY `IDX_employee_education_employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_group_members`;
CREATE TABLE `employee_group_members` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `group_id` int unsigned NOT NULL COMMENT 'Employee group',
  `employee_id` int unsigned NOT NULL COMMENT 'Member employee',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_employee_group_members_group_id_employee_id` (`group_id`,`employee_id`),
  KEY `FK_created_by_employee_group_members_employees` (`created_by`),
  KEY `IDX_employee_group_members_employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_leave_balance`;
CREATE TABLE `employee_leave_balance` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `emp_id` int unsigned NOT NULL,
  `leave_balance` decimal(5,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Leave policy',
  `year` smallint DEFAULT NULL COMMENT 'Leave year',
  `entitled_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Entitlement from the paygrade setting',
  `accrued_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Days accrued to date',
  `used_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Approved days taken',
  `pending_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Days in pending requests',
  `rollover_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Days rolled over from last year',
  `rollover_expiry_date` date DEFAULT NULL COMMENT 'Rollover expiry',
  `additional_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Net Additional Leave Days',
  `reserved_days` decimal(6,2) NOT NULL DEFAULT (0) COMMENT 'Reserved Leave Days',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_employee_leave_balance_emp_policy_year` (`emp_id`,`policy_id`,`year`),
  KEY `FK__created_by___employee_leave_balance` (`created_by`),
  KEY `FK__updated_by___employee_leave_balance` (`updated_by`),
  KEY `idx_employee_leave_balance_emp_id` (`emp_id`),
  KEY `FK_policy_id_employee_leave_balance_hr_policies` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_redeployment_requests`;
CREATE TABLE `employee_redeployment_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'Request reference',
  `employee_id` int unsigned NOT NULL COMMENT 'Employee to be redeployed',
  `requested_by` int unsigned NOT NULL COMMENT 'Employee or admin who raised the request',
  `scope` varchar(30) NOT NULL COMMENT '[PENDING CONFIRMATION] Redeployment scope, e.g. Intra-Subsidiary (value list PENDING CONFIRMATION - stored as m_hr_lookup code)',
  `department_id` int unsigned NOT NULL COMMENT 'Proposed department',
  `job_role_id` int unsigned NOT NULL COMMENT 'Proposed job role',
  `proposed_supervisor_id` int unsigned DEFAULT NULL COMMENT 'Proposed supervisor',
  `region` varchar(100) NOT NULL COMMENT '[PENDING CONFIRMATION] Proposed region (region master PENDING CONFIRMATION)',
  `location_id` int unsigned NOT NULL COMMENT 'Proposed location',
  `proposed_designation_id` int unsigned DEFAULT NULL COMMENT 'Proposed pay group (shown on the comparison screen)',
  `proposed_paygrade_id` int unsigned DEFAULT NULL COMMENT 'Proposed pay grade',
  `proposed_gross_salary` decimal(15,2) DEFAULT NULL COMMENT 'Proposed gross salary',
  `proposed_start_date` date NOT NULL COMMENT 'Proposed start date',
  `reason_id` int unsigned NOT NULL COMMENT 'Reason for redeployment',
  `reason_description` text COMMENT 'Description when the reason is "Other"',
  `current_department_id` int unsigned DEFAULT NULL COMMENT 'Snapshot: department at request time',
  `current_job_role_id` int unsigned DEFAULT NULL COMMENT 'Snapshot: job role at request time',
  `current_office_id` int unsigned DEFAULT NULL COMMENT 'Snapshot: branch at request time',
  `status` enum('pending_processing','approved','declined','cancelled','effected') NOT NULL DEFAULT (_utf8mb4'pending_processing') COMMENT 'Request status ("Cancel Transfer" sets cancelled)',
  `effected_at` datetime DEFAULT NULL COMMENT 'Time the redeployment was applied to the employee record',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_requested_by_employee_redeployment_requests_employees` (`requested_by`),
  KEY `FK_department_id_employee_redeployment_requests_m_department` (`department_id`),
  KEY `FK_job_role_id_employee_redeployment_requests_m_job_roles` (`job_role_id`),
  KEY `FK_proposed_supervisor_id_employee_redeployment_requests_employe` (`proposed_supervisor_id`),
  KEY `FK_location_id_employee_redeployment_requests_m_location` (`location_id`),
  KEY `FK_proposed_designation_id_employee_redeployment_requests_m_desi` (`proposed_designation_id`),
  KEY `FK_proposed_paygrade_id_employee_redeployment_requests_m_paygrad` (`proposed_paygrade_id`),
  KEY `FK_reason_id_employee_redeployment_requests_m_redeployment_reaso` (`reason_id`),
  KEY `FK_current_department_id_employee_redeployment_requests_m_depart` (`current_department_id`),
  KEY `FK_current_job_role_id_employee_redeployment_requests_m_job_role` (`current_job_role_id`),
  KEY `FK_current_office_id_employee_redeployment_requests_m_offices` (`current_office_id`),
  KEY `FK_created_by_employee_redeployment_requests_employees` (`created_by`),
  KEY `FK_updated_by_employee_redeployment_requests_employees` (`updated_by`),
  KEY `IDX_employee_redeployment_requests_employee_id_status` (`employee_id`,`status`),
  KEY `IDX_employee_redeployment_requests_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `employee_requisition_balances`;
CREATE TABLE `employee_requisition_balances` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` int unsigned NOT NULL COMMENT 'Employee',
  `policy_id` int unsigned NOT NULL COMMENT 'Expense policy',
  `period_start` date NOT NULL COMMENT 'Interval start',
  `period_end` date NOT NULL COMMENT 'Interval end',
  `entitled_amount` decimal(15,2) NOT NULL DEFAULT (0) COMMENT 'Entitlement for the period',
  `used_amount` decimal(15,2) NOT NULL DEFAULT (0) COMMENT 'Approved / paid amount',
  `rollover_amount` decimal(15,2) NOT NULL DEFAULT (0) COMMENT 'Rolled over from previous period',
  `balance_amount` decimal(15,2) NOT NULL DEFAULT (0) COMMENT 'Available balance',
  `currency_id` int unsigned DEFAULT NULL COMMENT 'Currency',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_employee_requisition_balances_employee_id_policy_id_period_st` (`employee_id`,`policy_id`,`period_start`),
  KEY `FK_policy_id_employee_requisition_balances_hr_policies` (`policy_id`),
  KEY `FK_currency_id_employee_requisition_balances_m_currency` (`currency_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_activities`;
CREATE TABLE `exit_activities` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `activity_type` enum('exit_survey','clearance','return_assets','exit_interview') NOT NULL COMMENT 'Activity type',
  `title` varchar(120) NOT NULL COMMENT 'Title of this activity',
  `description` varchar(250) DEFAULT NULL COMMENT 'Describe this activity',
  `clearance_type` varchar(50) DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Clearance type, e.g. General clearance (option list pending clarification)',
  `survey_id` int unsigned DEFAULT NULL COMMENT 'Survey used when activity_type = exit_survey',
  `require_proof_upload` tinyint NOT NULL DEFAULT (0) COMMENT 'Enable proof of clearance upload when marking complete',
  `completion_timing` enum('last_working_day','days_before_last_working_day') NOT NULL DEFAULT (_utf8mb4'last_working_day') COMMENT 'When should this activity be completed',
  `completion_offset_days` smallint DEFAULT NULL COMMENT 'Days before last working day',
  `assignee_can_confirm` tinyint NOT NULL DEFAULT (1) COMMENT 'Confirmation by assignee',
  `admin_can_confirm` tinyint NOT NULL DEFAULT (1) COMMENT 'Confirmation by admin',
  `employee_comment_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Exiting employee comment enabled',
  `employee_comment_required` tinyint NOT NULL DEFAULT (0) COMMENT 'Exiting employee comment required',
  `assignee_comment_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Assignee/admin comment enabled',
  `assignee_comment_required` tinyint NOT NULL DEFAULT (0) COMMENT 'Assignee/admin comment required',
  `reminder_enabled` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Enable reminder for pending exit activities',
  `reminder_days_before` smallint DEFAULT NULL COMMENT 'Days before completion day the reminder is sent',
  `reminder_frequency` enum('daily','weekly') DEFAULT NULL COMMENT 'Reminder frequency',
  `escalate` tinyint NOT NULL DEFAULT (0) COMMENT 'Escalate when no action after reminders',
  `reminders_before_escalation` smallint DEFAULT NULL COMMENT 'Number of reminders before escalating',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_exit_activities_employees` (`created_by`),
  KEY `FK_updated_by_exit_activities_employees` (`updated_by`),
  KEY `IDX_exit_activities_activity_type` (`activity_type`),
  KEY `FK_survey_id_exit_activities_surveys` (`survey_id`),
  CONSTRAINT `FK_survey_id_exit_activities_surveys` FOREIGN KEY (`survey_id`) REFERENCES `surveys` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_activity_dependencies`;
CREATE TABLE `exit_activity_dependencies` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `exit_activity_id` int unsigned NOT NULL COMMENT 'Activity',
  `depends_on_activity_id` int unsigned NOT NULL COMMENT 'Prerequisite activity',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_exit_activity_dependencies_exit_activity_id_depends_on_activi` (`exit_activity_id`,`depends_on_activity_id`),
  KEY `FK_depends_on_activity_id_exit_activity_dependencies_exit_activi` (`depends_on_activity_id`),
  CONSTRAINT `FK_depends_on_activity_id_exit_activity_dependencies_exit_activi` FOREIGN KEY (`depends_on_activity_id`) REFERENCES `exit_activities` (`id`),
  CONSTRAINT `FK_exit_activity_id_exit_activity_dependencies_exit_activities` FOREIGN KEY (`exit_activity_id`) REFERENCES `exit_activities` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_activity_exit_modes`;
CREATE TABLE `exit_activity_exit_modes` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `exit_activity_id` int unsigned NOT NULL COMMENT 'Exit activity',
  `exit_mode_id` int unsigned NOT NULL COMMENT 'Exit mode',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_exit_activity_exit_modes_exit_activity_id_exit_mode_id` (`exit_activity_id`,`exit_mode_id`),
  KEY `FK_exit_mode_id_exit_activity_exit_modes_m_separation_master` (`exit_mode_id`),
  CONSTRAINT `FK_exit_activity_id_exit_activity_exit_modes_exit_activities` FOREIGN KEY (`exit_activity_id`) REFERENCES `exit_activities` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_request_activities`;
CREATE TABLE `exit_request_activities` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `exit_request_id` int unsigned NOT NULL COMMENT 'Exit request',
  `exit_activity_id` int unsigned NOT NULL COMMENT 'Activity definition',
  `assignee_id` int unsigned DEFAULT NULL COMMENT 'Resolved assignee',
  `due_date` date DEFAULT NULL COMMENT 'Completion due date',
  `status` enum('not_started','in_progress','completed','waived') NOT NULL DEFAULT (_utf8mb4'not_started') COMMENT 'Activity status',
  `completed_by` int unsigned DEFAULT NULL COMMENT 'Who marked it complete',
  `completed_at` datetime DEFAULT NULL COMMENT 'Completion time',
  `employee_comment` text COMMENT 'Exiting employee comment',
  `assignee_comment` text COMMENT 'Assignee / admin comment',
  `survey_response_id` int unsigned DEFAULT NULL COMMENT 'Exit survey response',
  `reminder_count` smallint NOT NULL DEFAULT (0) COMMENT 'Reminders sent',
  `escalated_at` datetime DEFAULT NULL COMMENT 'Escalation time',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_exit_request_activities_exit_request_id_exit_activity_id` (`exit_request_id`,`exit_activity_id`),
  KEY `FK_exit_activity_id_exit_request_activities_exit_activities` (`exit_activity_id`),
  KEY `FK_completed_by_exit_request_activities_employees` (`completed_by`),
  KEY `FK_created_by_exit_request_activities_employees` (`created_by`),
  KEY `FK_updated_by_exit_request_activities_employees` (`updated_by`),
  KEY `IDX_exit_request_activities_assignee_id_status` (`assignee_id`,`status`),
  KEY `FK_survey_response_id_exit_request_activities_survey_responses` (`survey_response_id`),
  CONSTRAINT `FK_exit_activity_id_exit_request_activities_exit_activities` FOREIGN KEY (`exit_activity_id`) REFERENCES `exit_activities` (`id`),
  CONSTRAINT `FK_exit_request_id_exit_request_activities_exit_requests` FOREIGN KEY (`exit_request_id`) REFERENCES `exit_requests` (`id`),
  CONSTRAINT `FK_survey_response_id_exit_request_activities_survey_responses` FOREIGN KEY (`survey_response_id`) REFERENCES `survey_responses` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_request_change_logs`;
CREATE TABLE `exit_request_change_logs` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `exit_request_id` int unsigned NOT NULL COMMENT 'Exit request',
  `change_type` enum('exit_mode','last_working_day','reinstatement') NOT NULL COMMENT 'What was changed',
  `old_value` varchar(100) DEFAULT NULL COMMENT 'Previous value',
  `new_value` varchar(100) DEFAULT NULL COMMENT 'New value',
  `reason` text COMMENT 'Reason for change',
  `status` enum('applied','pending_approval','declined') NOT NULL DEFAULT (_utf8mb4'applied') COMMENT 'Applied directly or awaiting approval',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_exit_request_change_logs_employees` (`created_by`),
  KEY `IDX_exit_request_change_logs_exit_request_id` (`exit_request_id`),
  CONSTRAINT `FK_exit_request_id_exit_request_change_logs_exit_requests` FOREIGN KEY (`exit_request_id`) REFERENCES `exit_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_request_reasons`;
CREATE TABLE `exit_request_reasons` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `exit_request_id` int unsigned NOT NULL COMMENT 'Exit request',
  `exit_reason_id` int unsigned NOT NULL COMMENT 'Exit reason',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_exit_request_reasons_exit_request_id_exit_reason_id` (`exit_request_id`,`exit_reason_id`),
  KEY `FK_exit_reason_id_exit_request_reasons_m_exit_reason` (`exit_reason_id`),
  CONSTRAINT `FK_exit_reason_id_exit_request_reasons_m_exit_reason` FOREIGN KEY (`exit_reason_id`) REFERENCES `m_exit_reason` (`id`),
  CONSTRAINT `FK_exit_request_id_exit_request_reasons_exit_requests` FOREIGN KEY (`exit_request_id`) REFERENCES `exit_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `exit_requests`;
CREATE TABLE `exit_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'Request reference',
  `employee_id` int unsigned NOT NULL COMMENT 'Exiting employee',
  `initiator_id` int unsigned NOT NULL COMMENT 'Initiator',
  `initiator_type` enum('employee','line_manager','hod','administrator') NOT NULL DEFAULT (_utf8mb4'employee') COMMENT 'Role of the initiator',
  `exit_mode_id` int unsigned NOT NULL COMMENT 'Exit mode (existing separation master)',
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Exit policy applied',
  `request_date` date NOT NULL COMMENT 'Request date',
  `last_working_day` date NOT NULL COMMENT 'Last day of work',
  `notice_period_days` smallint DEFAULT NULL COMMENT 'Notice period resolved from the policy pay group',
  `exit_comment` text COMMENT 'Exit comment',
  `resignation_letter_text` longtext COMMENT 'Resignation letter typed in the text field (uploaded letter goes to assign_hr_attachment)',
  `custom_reason` varchar(255) DEFAULT NULL COMMENT 'Free-text reason when employees may create their own reason',
  `contact_address` text COMMENT 'Residential address confirmed on the "Check profile" step of the employee exit request',
  `contact_phone` varchar(20) DEFAULT NULL COMMENT 'Phone number confirmed on the exit request',
  `contact_personal_email` varchar(150) DEFAULT NULL COMMENT 'Personal (non-official) e-mail for contact after exit',
  `status` enum('pending','approved','declined','cancelled','ongoing','exited','reinstated') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Request status',
  `cancelled_by` int unsigned DEFAULT NULL COMMENT 'Who cancelled',
  `cancelled_at` datetime DEFAULT NULL COMMENT 'Cancellation time',
  `exited_at` datetime DEFAULT NULL COMMENT 'Time the employee was exited',
  `source` enum('request','admin_exit','bulk_upload') NOT NULL DEFAULT (_utf8mb4'request') COMMENT 'How the row was created (Upload exit = bulk_upload)',
  `bulk_upload_id` int unsigned DEFAULT NULL COMMENT 'Upload batch',
  `certificate_letter_id` int unsigned DEFAULT NULL COMMENT 'Certificate of service issued',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_initiator_id_exit_requests_employees` (`initiator_id`),
  KEY `FK_policy_id_exit_requests_hr_policies` (`policy_id`),
  KEY `FK_cancelled_by_exit_requests_employees` (`cancelled_by`),
  KEY `FK_bulk_upload_id_exit_requests_hr_bulk_upload_logs` (`bulk_upload_id`),
  KEY `FK_certificate_letter_id_exit_requests_hr_generated_letters` (`certificate_letter_id`),
  KEY `FK_created_by_exit_requests_employees` (`created_by`),
  KEY `FK_updated_by_exit_requests_employees` (`updated_by`),
  KEY `IDX_exit_requests_employee_id` (`employee_id`),
  KEY `IDX_exit_requests_status` (`status`),
  KEY `IDX_exit_requests_exit_mode_id` (`exit_mode_id`),
  KEY `IDX_exit_requests_last_working_day` (`last_working_day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_contract_types`;
CREATE TABLE `hr_contract_types` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(50) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `has_end_date` tinyint NOT NULL DEFAULT '0' COMMENT 'Contracts of this type end (can expire)',
  `is_extendable` tinyint NOT NULL DEFAULT '0' COMMENT 'Contracts of this type can be extended',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_contract_types_title` (`title`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_document_type_settings`;
CREATE TABLE `hr_document_type_settings` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `document_type_id` int unsigned NOT NULL COMMENT 'm_employee_document_type.id (CRM database)',
  `description` varchar(255) DEFAULT NULL,
  `copies_required` tinyint NOT NULL DEFAULT '1',
  `accepted_formats` varchar(100) DEFAULT NULL COMMENT 'Comma separated, lower case: pdf,png,jpg',
  `expires` tinyint NOT NULL DEFAULT '0',
  `template_path` varchar(500) DEFAULT NULL COMMENT 'Storage key of the optional template file',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_document_type_settings_type` (`document_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_expiry_reminders`;
CREATE TABLE `hr_expiry_reminders` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(191) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `contract_type_id` int unsigned NOT NULL COMMENT 'hr_contract_types.id (a type with an end date)',
  `is_active` tinyint NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `IX_hr_expiry_reminders_contract_type` (`contract_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_expiry_reminder_notifications`;
CREATE TABLE `hr_expiry_reminder_notifications` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `reminder_id` int unsigned NOT NULL COMMENT 'hr_expiry_reminders.id',
  `notify_type` enum('admin','reporting_line','employee') NOT NULL,
  `reporting_line` enum('first','second','third') DEFAULT NULL COMMENT 'Only for notify_type reporting_line',
  `days_before` smallint unsigned NOT NULL DEFAULT '30',
  `time_of_day` varchar(5) NOT NULL DEFAULT '09:00' COMMENT 'HH:mm',
  `format` enum('one_per_contract','summary') NOT NULL DEFAULT 'one_per_contract',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `IX_hr_expiry_reminder_notifications_reminder` (`reminder_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_expiry_reminder_logs`;
CREATE TABLE `hr_expiry_reminder_logs` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `notification_id` int unsigned NOT NULL COMMENT 'hr_expiry_reminder_notifications.id',
  `dedupe_key` varchar(191) NOT NULL COMMENT 'Stops the same mail being sent twice',
  `recipient_email` varchar(191) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `status` enum('sent','failed') NOT NULL,
  `error` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_expiry_reminder_logs_dedupe` (`notification_id`,`dedupe_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_whistleblowing_handlers`;
CREATE TABLE `hr_whistleblowing_handlers` (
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

DROP TABLE IF EXISTS `hr_whistleblowing_reports`;
CREATE TABLE `hr_whistleblowing_reports` (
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

DROP TABLE IF EXISTS `hr_whistleblowing_actions`;
CREATE TABLE `hr_whistleblowing_actions` (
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

DROP TABLE IF EXISTS `hr_work_days`;
CREATE TABLE `hr_work_days` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `target_type` enum('department','paygrade') NOT NULL COMMENT 'What the working days belong to',
  `target_id` int unsigned NOT NULL COMMENT 'Department or pay grade id',
  `monday` tinyint NOT NULL DEFAULT '1',
  `tuesday` tinyint NOT NULL DEFAULT '1',
  `wednesday` tinyint NOT NULL DEFAULT '1',
  `thursday` tinyint NOT NULL DEFAULT '1',
  `friday` tinyint NOT NULL DEFAULT '1',
  `saturday` tinyint NOT NULL DEFAULT '0',
  `sunday` tinyint NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_work_days_target` (`target_type`,`target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_audit_logs`;
CREATE TABLE `hr_audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `initiator_id` int unsigned DEFAULT NULL COMMENT 'Employee who did it',
  `action` varchar(120) NOT NULL COMMENT 'Short label, e.g. Update Employee Profile',
  `module` varchar(60) NOT NULL COMMENT 'First resource of the route: employees, leave, exit ...',
  `description` text COMMENT 'Readable sentence',
  `subject_employee_id` int unsigned DEFAULT NULL COMMENT 'Employee the action was about',
  `http_method` varchar(10) NOT NULL,
  `request_path` varchar(255) NOT NULL,
  `status_code` smallint unsigned NOT NULL,
  `details` json DEFAULT NULL COMMENT 'Sanitised request body',
  `ip_address` varchar(64) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `IDX_hr_audit_logs_initiator_id` (`initiator_id`),
  KEY `IDX_hr_audit_logs_subject_employee_id` (`subject_employee_id`),
  KEY `IDX_hr_audit_logs_module_action` (`module`,`action`),
  KEY `IDX_hr_audit_logs_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_audience_targets`;
CREATE TABLE `hr_audience_targets` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `owner_type` varchar(50) NOT NULL COMMENT 'Owning table: announcement, survey_administrations, hr_notification_settings, exit_activities, leave_day_adjustments, hr_letter_templates, hr_exit_policy_initiators',
  `owner_id` int unsigned NOT NULL COMMENT 'Primary key of the owning record',
  `purpose` varchar(30) NOT NULL DEFAULT (_utf8mb4'audience') COMMENT 'Role of the target: audience, recipient, assignee, confirm_admin, reminder, escalation, cc',
  `target_type` enum('all','employee','department','designation','job_role','paygrade','employee_group','office','location','line_manager','hod','self') NOT NULL COMMENT 'Kind of target',
  `target_id` int unsigned DEFAULT NULL COMMENT 'PK in the target master (NULL for all / line_manager / hod / self)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_hr_audience_targets_employees` (`created_by`),
  KEY `IDX_hr_audience_targets_owner_type_owner_id_purpose` (`owner_type`,`owner_id`,`purpose`),
  KEY `IDX_hr_audience_targets_target_type_target_id` (`target_type`,`target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_comments`;
CREATE TABLE `hr_comments` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `entity_type` varchar(50) NOT NULL COMMENT 'Business table name',
  `entity_id` int unsigned NOT NULL COMMENT 'Record id',
  `employee_id` int unsigned NOT NULL COMMENT 'Author',
  `comment` text NOT NULL COMMENT 'Comment text',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_employee_id_hr_comments_employees` (`employee_id`),
  KEY `IDX_hr_comments_entity_type_entity_id` (`entity_type`,`entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_confirmation_policy_details`;
CREATE TABLE `hr_confirmation_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `attach_verification` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Attach Verification (verification structure pending - "Ask GT Kenya")',
  `attach_confirmation_letter` tinyint NOT NULL DEFAULT (0) COMMENT 'Attach Confirmation Letter',
  `letter_template_id` int DEFAULT NULL COMMENT 'Confirmation letter template',
  `duration_months` smallint NOT NULL COMMENT 'Probation duration in months',
  `appraise_employee` tinyint NOT NULL DEFAULT (0) COMMENT 'Appraise employee before confirmation',
  `reminder_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Enable confirmation reminder notification (timings stored in hr_notification_settings)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_confirmation_policy_details_policy_id` (`policy_id`),
  KEY `FK_letter_template_id_hr_confirmation_policy_details_templates` (`letter_template_id`),
  KEY `FK_created_by_hr_confirmation_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_confirmation_policy_details_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_exit_policy_details`;
CREATE TABLE `hr_exit_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `exit_mode_id` int unsigned NOT NULL COMMENT 'Exit mode the policy is for',
  `allow_cash_leave_balance` tinyint NOT NULL DEFAULT (0) COMMENT 'Employees can cash leave balance',
  `attach_benefits` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Attach benefits to this policy (benefit structure pending clarification)',
  `send_certificate_of_service` tinyint NOT NULL DEFAULT (0) COMMENT 'Send Certificate of Service to exiting employees',
  `certificate_template_id` int DEFAULT NULL COMMENT 'Certificate of Service template',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_exit_policy_details_policy_id` (`policy_id`),
  KEY `FK_certificate_template_id_hr_exit_policy_details_templates` (`certificate_template_id`),
  KEY `FK_created_by_hr_exit_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_exit_policy_details_employees` (`updated_by`),
  KEY `IDX_hr_exit_policy_details_exit_mode_id` (`exit_mode_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_exit_policy_initiators`;
CREATE TABLE `hr_exit_policy_initiators` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Exit policy',
  `initiator_type` enum('employee','line_manager','hod','administrator') NOT NULL COMMENT 'Who may initiate',
  `approval_workflow_id` int unsigned DEFAULT NULL COMMENT 'Workflow for requests raised by this initiator',
  `bypass_approval` tinyint NOT NULL DEFAULT (0) COMMENT 'By-pass approval',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_exit_policy_initiators_policy_id_initiator_type` (`policy_id`,`initiator_type`),
  KEY `FK_approval_workflow_id_hr_exit_policy_initiators_approval_workf` (`approval_workflow_id`),
  KEY `FK_created_by_hr_exit_policy_initiators_employees` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_expense_policy_details`;
CREATE TABLE `hr_expense_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `interval_type` enum('no_interval','monthly','quarterly','biannual','annual','one_off') NOT NULL DEFAULT (_utf8mb4'no_interval') COMMENT 'Expense interval type',
  `show_balance_to_employee` tinyint NOT NULL DEFAULT (0) COMMENT 'Employees can view requisition balance/amount',
  `rollover_unclaimed` tinyint NOT NULL DEFAULT (0) COMMENT 'Monthly unclaimed requisition rolls over',
  `enable_multicurrency` tinyint NOT NULL DEFAULT (0) COMMENT 'Enable multicurrency',
  `enable_confirm_receipt` tinyint NOT NULL DEFAULT (0) COMMENT 'Employees confirm receipt of payment',
  `auto_payment_method` enum('none','payroll','off_payroll') NOT NULL DEFAULT (_utf8mb4'none') COMMENT 'Auto Payment Disbursement Method',
  `reconciliation_block` tinyint NOT NULL DEFAULT (0) COMMENT 'Employee Reconciliation Block',
  `amount_type` enum('fixed','range') NOT NULL DEFAULT (_utf8mb4'fixed') COMMENT 'Requisition amount type (amounts per paygrade in hr_policy_paygrades)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_expense_policy_details_policy_id` (`policy_id`),
  KEY `FK_created_by_hr_expense_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_expense_policy_details_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_leave_policy_details`;
CREATE TABLE `hr_leave_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `leave_type_id` int unsigned NOT NULL COMMENT 'Existing leave type represented by this policy (Annual, Sick ...)',
  `payment_method_enabled` tinyint NOT NULL DEFAULT (0) COMMENT 'Leave Payment Method toggle',
  `payment_integration` enum('direct_payroll','time_tracking') DEFAULT NULL COMMENT 'Direct Leave-Payroll Integration / Leave via Time Tracking to Payroll',
  `pay_type` varchar(30) DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Pay option, e.g. Full Pay (other options pending clarification)',
  `dependent_policy_id` int unsigned DEFAULT NULL COMMENT 'Set when "Is this policy dependent on other policy?" = Yes',
  `has_los_eligibility` tinyint NOT NULL DEFAULT (0) COMMENT 'Add Length of Service Eligibility',
  `los_operator` enum('equal_and_above','below') DEFAULT NULL COMMENT 'Employees who has spent: Equal and Above / Below',
  `los_months` smallint DEFAULT NULL COMMENT 'Length of service in months',
  `allow_span_two_years` tinyint NOT NULL DEFAULT (0) COMMENT 'Splittable: allow application to span two years',
  `prorate_basis` enum('employment_date','contract_start_date','confirmation_date') DEFAULT NULL COMMENT 'Prorated: how to prorate',
  `allow_apply_beyond_accrued` tinyint NOT NULL DEFAULT (0) COMMENT 'Accrued: can apply for more days than accrued',
  `allow_apply_in_hours` tinyint NOT NULL DEFAULT (0) COMMENT 'Accrued: can apply in hours',
  `accrual_frequency` enum('daily','monthly','annual') DEFAULT NULL COMMENT 'Accrual option (HRMS.xlsx: "options of daily/monthly/annual accruals")',
  `limit_applications` tinyint NOT NULL DEFAULT (0) COMMENT 'Limit monthly/yearly application for this leave',
  `limit_period` enum('monthly','yearly') DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Limit period (detail fields pending clarification)',
  `limit_count` smallint DEFAULT NULL COMMENT 'Maximum applications in the period',
  `eligible_gender` enum('both','male','female') NOT NULL DEFAULT (_utf8mb4'both') COMMENT 'Select Eligible Gender',
  `restrict_portal_access` tinyint NOT NULL DEFAULT (0) COMMENT 'Restrict portal access while on leave',
  `allow_backdate` tinyint NOT NULL DEFAULT (0) COMMENT 'Employees can backdate requests',
  `require_reason` tinyint NOT NULL DEFAULT (0) COMMENT 'Employees must provide a reason',
  `disable_relief_officer` tinyint NOT NULL DEFAULT (0) COMMENT 'Disable relief officer option',
  `relief_officer_scope` enum('organization','subsidiary','department') NOT NULL DEFAULT (_utf8mb4'organization') COMMENT 'Restrict relief officer selection',
  `relief_officer_approval` enum('employee','line_manager','none') NOT NULL DEFAULT (_utf8mb4'none') COMMENT 'Select Relief Officer Approval',
  `weekends_count` tinyint NOT NULL DEFAULT (0) COMMENT 'Weekends count as leave days',
  `public_holidays_count` tinyint NOT NULL DEFAULT (0) COMMENT 'Public holidays count as leave days',
  `supervisor_can_add_days` tinyint NOT NULL DEFAULT (0) COMMENT 'Supervisor can add additional leave days to reports',
  `has_allowance` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Leave allowance set up for this policy (allowance structure pending clarification)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `default_duration_days` decimal(6,2) DEFAULT NULL COMMENT 'Entitlement used when the policy applies to all paygrades or the employee paygrade has no duration (e.g. 22 for the migrated Annual Leave)',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_leave_policy_details_policy_id` (`policy_id`),
  UNIQUE KEY `UQ_hr_leave_policy_details_leave_type_id` (`leave_type_id`),
  KEY `FK_dependent_policy_id_hr_leave_policy_details_hr_policies` (`dependent_policy_id`),
  KEY `FK_created_by_hr_leave_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_leave_policy_details_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_letter_templates`;
CREATE TABLE `hr_letter_templates` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `template_id` int NOT NULL COMMENT 'Existing template row holding name + HTML body',
  `letter_type` enum('certificate_of_service','offer_letter','confirmation_letter','promotion_letter','loan_offer_letter','other','appointment_letter','salary_review_letter','training_certificate') NOT NULL COMMENT 'Kind of HR letter',
  `description` varchar(500) DEFAULT NULL COMMENT 'Template description',
  `welcome_message` text COMMENT 'Welcome message (offer letter templates)',
  `background_image` text COMMENT 'Uploaded background image path',
  `background_image_usage` enum('letterhead','watermark') DEFAULT NULL COMMENT 'Use image as',
  `signatory_employee_id` int unsigned DEFAULT NULL COMMENT 'Signatory of the letter / certificate',
  `signature_image` text COMMENT 'Uploaded signature image path',
  `requires_approval` tinyint NOT NULL DEFAULT (0) COMMENT 'Approval workflow: yes/no',
  `approval_workflow_id` int unsigned DEFAULT NULL COMMENT 'Workflow when approval is required',
  `expiry_days` smallint DEFAULT NULL COMMENT 'Offer expiry in days',
  `page_margin` varchar(50) DEFAULT NULL COMMENT 'Editor "Set margin" value',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_letter_templates_template_id` (`template_id`),
  KEY `FK_signatory_employee_id_hr_letter_templates_employees` (`signatory_employee_id`),
  KEY `FK_created_by_hr_letter_templates_employees` (`created_by`),
  KEY `FK_updated_by_hr_letter_templates_employees` (`updated_by`),
  KEY `IDX_hr_letter_templates_letter_type` (`letter_type`),
  KEY `FK_approval_workflow_id_hr_letter_templates_approval_workflows` (`approval_workflow_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_loan_offer_templates`;
CREATE TABLE `hr_loan_offer_templates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `organization_id` INT UNSIGNED NULL,
  `content` LONGTEXT NULL,
  `file_path` VARCHAR(500) NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  `created_by` INT NULL,
  `updated_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_hr_loan_offer_templates_org` (`organization_id`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_loan_policies`;
CREATE TABLE `hr_loan_policies` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `organization_id` INT UNSIGNED NULL,
  `amount_type` ENUM('fixed','percent_of_salary','salary_multiple') NOT NULL DEFAULT 'fixed',
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `interest_type` ENUM('none','flat','reducing') NOT NULL DEFAULT 'none',
  `interest_value` DECIMAL(8,2) NOT NULL DEFAULT 0,
  `duration_type` ENUM('none','fixed','maximum') NOT NULL DEFAULT 'none',
  `duration_months` SMALLINT UNSIGNED NULL,
  `guarantor_count` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `repayment_mode` ENUM('none','monthly_net','monthly_gross') NOT NULL DEFAULT 'monthly_net',
  `repayment_medium` ENUM('payroll','off_payroll') NOT NULL DEFAULT 'payroll',
  `eligibility` ENUM('confirmed','unconfirmed','all') NOT NULL DEFAULT 'confirmed',
  `ledger_code` VARCHAR(50) NULL,
  `cut_off_day` TINYINT UNSIGNED NULL,
  `payroll_batch` TINYINT UNSIGNED NULL,
  `can_liquidate` TINYINT NOT NULL DEFAULT 0,
  `allow_concurrent` TINYINT NOT NULL DEFAULT 0,
  `apply_all_designations` TINYINT NOT NULL DEFAULT 1,
  `designation_ids` JSON NULL,
  `require_offer_letter` TINYINT NOT NULL DEFAULT 1,
  `offer_template_id` INT UNSIGNED NULL,
  `request_workflow_id` INT UNSIGNED NULL,
  `booking_workflow_id` INT UNSIGNED NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  `created_by` INT NULL,
  `updated_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_hr_loan_policies_org` (`organization_id`, `is_active`),
  KEY `ix_hr_loan_policies_template` (`offer_template_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_loan_repayments`;
CREATE TABLE `hr_loan_repayments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `loan_request_id` INT UNSIGNED NOT NULL,
  `employee_id` INT UNSIGNED NOT NULL,
  `organization_id` INT UNSIGNED NULL,
  `installment_no` SMALLINT UNSIGNED NOT NULL,
  `due_month` DATE NOT NULL COMMENT 'first day of the month the deduction is made',
  `principal` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `interest` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'principal + interest',
  `balance_after` DECIMAL(15,2) NOT NULL DEFAULT 0 COMMENT 'what is still owed after this installment',
  `status` ENUM('due','paid','liquidated') NOT NULL DEFAULT 'due',
  `paid_on` DATE NULL,
  `payroll_ref` VARCHAR(50) NULL,
  `created_by` INT NULL,
  `updated_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_hr_loan_repayments_installment` (`loan_request_id`,`installment_no`),
  KEY `ix_hr_loan_repayments_month` (`due_month`,`status`),
  KEY `ix_hr_loan_repayments_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

DROP TABLE IF EXISTS `hr_loan_requests`;
CREATE TABLE `hr_loan_requests` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `policy_id` INT UNSIGNED NOT NULL,
  `employee_id` INT UNSIGNED NOT NULL,
  `organization_id` INT UNSIGNED NULL,
  `amount` DECIMAL(15,2) NOT NULL,
  `interest_amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `duration_months` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `monthly_deduction` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `start_month` DATE NULL,
  `payment_date` DATE NULL,
  `reason` TEXT NULL,
  `guarantor_ids` JSON NULL,
  `status` ENUM('pending','approved','declined','cancelled','booked','completed') NOT NULL DEFAULT 'pending',
  `offer_status` ENUM('none','pending','sent','accepted','declined','expired') NOT NULL DEFAULT 'none',
  `offer_sent_at` DATETIME NULL,
  `offer_responded_at` DATETIME NULL,
  `booking_status` ENUM('none','pending','declined') NOT NULL DEFAULT 'none',
  `booked_at` DATETIME NULL,
  `booked_by` INT NULL,
  `outstanding_balance` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `liquidated_at` DATETIME NULL,
  `liquidation_amount` DECIMAL(15,2) NULL,
  `liquidated_by` INT NULL,
  `created_by` INT NULL,
  `updated_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_hr_loan_requests_policy` (`policy_id`),
  KEY `ix_hr_loan_requests_employee` (`employee_id`),
  KEY `ix_hr_loan_requests_org` (`organization_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_loan_policy_details`;
CREATE TABLE `hr_loan_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `amount_type` enum('fixed','range','percentage_of_net','percentage_of_gross') NOT NULL COMMENT 'Loan Amount Type',
  `fixed_amount` decimal(15,2) DEFAULT NULL COMMENT 'Fixed amount',
  `min_amount` decimal(15,2) DEFAULT NULL COMMENT 'Range from',
  `max_amount` decimal(15,2) DEFAULT NULL COMMENT 'Range to',
  `amount_percentage` decimal(5,2) DEFAULT NULL COMMENT 'Percentage of net / gross',
  `interest_type` enum('none','flat_amount','flat_percentage') NOT NULL DEFAULT (_utf8mb4'none') COMMENT 'Loan Interest Type',
  `interest_value` decimal(15,2) DEFAULT NULL COMMENT 'Interest Value',
  `duration_type` enum('fixed','range','band') NOT NULL COMMENT 'Loan Duration',
  `duration_value` smallint DEFAULT NULL COMMENT 'Fixed / band value (months)',
  `duration_min` smallint DEFAULT NULL COMMENT 'Range from (months)',
  `duration_max` smallint DEFAULT NULL COMMENT 'Range to (months)',
  `guarantor_type` enum('none','fixed') NOT NULL DEFAULT (_utf8mb4'none') COMMENT 'Guarantors',
  `guarantor_count` smallint DEFAULT NULL COMMENT 'Number of guarantors when fixed',
  `repayment_mode` enum('monthly_net','monthly_gross') NOT NULL COMMENT 'Loan Repayment Mode',
  `repayment_medium` enum('payroll','outside_system') NOT NULL DEFAULT (_utf8mb4'payroll') COMMENT 'Loan Repayment Medium',
  `applicant_category` varchar(30) DEFAULT NULL COMMENT 'Who can apply for loan (staff)',
  `ledger_code` varchar(50) DEFAULT NULL COMMENT 'Ledger code',
  `cut_off_day` tinyint DEFAULT NULL COMMENT 'Cut off day of month',
  `payroll_batch` varchar(50) DEFAULT NULL COMMENT 'Payroll batch',
  `can_liquidate` tinyint NOT NULL DEFAULT (0) COMMENT 'Can liquidate',
  `can_run_concurrent` tinyint NOT NULL DEFAULT (0) COMMENT 'Can run concurrent loans',
  `crms_reference_required` tinyint NOT NULL DEFAULT (0) COMMENT 'CRMS Reference Code required',
  `bvn_required_applicant` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Require BVN from applicants (relevance for Kenya pending clarification)',
  `bvn_required_guarantor` tinyint NOT NULL DEFAULT (0) COMMENT '[PENDING CONFIRMATION] Require BVN from guarantors (pending clarification)',
  `require_offer_letter` tinyint NOT NULL DEFAULT (0) COMMENT 'Require loan offer letter process',
  `loan_offer_template_id` int DEFAULT NULL COMMENT 'Loan Offer Template',
  `booking_approval_workflow_id` int unsigned DEFAULT NULL COMMENT 'Loan Booking approval (after offer acceptance)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_loan_policy_details_policy_id` (`policy_id`),
  KEY `FK_loan_offer_template_id_hr_loan_policy_details_templates` (`loan_offer_template_id`),
  KEY `FK_booking_approval_workflow_id_hr_loan_policy_details_approval_` (`booking_approval_workflow_id`),
  KEY `FK_created_by_hr_loan_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_loan_policy_details_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_module_settings`;
CREATE TABLE `hr_module_settings` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `module_id` int unsigned NOT NULL COMMENT 'Module the setting belongs to',
  `setting_key` varchar(100) NOT NULL COMMENT 'Setting identifier, e.g. exit.exit_on_last_day',
  `setting_value` text COMMENT 'Value stored as text',
  `value_type` enum('boolean','number','string','json') NOT NULL DEFAULT (_utf8mb4'boolean') COMMENT 'How to interpret setting_value',
  `approval_workflow_id` int unsigned DEFAULT NULL COMMENT 'Workflow selected by settings that require one (e.g. re-instatement approval)',
  `description` varchar(255) DEFAULT NULL COMMENT 'Label shown on the settings screen',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_module_settings_module_id_setting_key` (`module_id`,`setting_key`),
  KEY `FK_approval_workflow_id_hr_module_settings_approval_workflows` (`approval_workflow_id`),
  KEY `FK_created_by_hr_module_settings_employees` (`created_by`),
  KEY `FK_updated_by_hr_module_settings_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_notification_settings`;
CREATE TABLE `hr_notification_settings` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `module_id` int unsigned NOT NULL COMMENT 'Module the event belongs to',
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Set when the notification is configured per policy',
  `event_key` varchar(100) NOT NULL COMMENT 'Event identifier, e.g. exit.application, exit.approval, exit.activities_completed, exit.last_pay_day, exit.admin_exit, leave.resumption, leave.commencement, confirmation.due_reminder',
  `is_enabled` tinyint NOT NULL DEFAULT (1) COMMENT 'Notification switched on',
  `notify_via_email` tinyint NOT NULL DEFAULT (1) COMMENT 'Send e-mail',
  `notify_in_app` tinyint NOT NULL DEFAULT (1) COMMENT 'Create in-app notification',
  `days_offset` smallint DEFAULT NULL COMMENT 'Days before/after the event date (e.g. "0 Day Before")',
  `offset_direction` enum('before','on','after') DEFAULT NULL COMMENT 'Direction of days_offset',
  `send_time` time DEFAULT NULL COMMENT 'Time of day to send (e.g. 12:00 AM)',
  `notification_template_id` int unsigned DEFAULT NULL COMMENT 'Message template (existing table)',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_notification_template_id_hr_notification_settings_notificatio` (`notification_template_id`),
  KEY `FK_created_by_hr_notification_settings_employees` (`created_by`),
  KEY `FK_updated_by_hr_notification_settings_employees` (`updated_by`),
  KEY `IDX_hr_notification_settings_module_id_event_key` (`module_id`,`event_key`),
  KEY `IDX_hr_notification_settings_policy_id` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_currencies`;
CREATE TABLE `hr_policy_currencies` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `currency_id` int unsigned NOT NULL COMMENT 'Currency',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policy_currencies_policy_id_currency_id` (`policy_id`,`currency_id`),
  KEY `FK_currency_id_hr_policy_currencies_m_currency` (`currency_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_custom_fields`;
CREATE TABLE `hr_policy_custom_fields` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `label` varchar(150) NOT NULL COMMENT 'Field label',
  `field_type` enum('dropdown','radio','checkbox','input','number','textarea','file','date','time','country','multiple_option') NOT NULL COMMENT 'Custom field type',
  `options` json DEFAULT NULL COMMENT 'Options for choice fields',
  `is_required` tinyint NOT NULL DEFAULT (0) COMMENT 'Mandatory',
  `sort_order` smallint NOT NULL DEFAULT (0) COMMENT 'Display order',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_hr_policy_custom_fields_employees` (`created_by`),
  KEY `IDX_hr_policy_custom_fields_policy_id` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_departments`;
CREATE TABLE `hr_policy_departments` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `department_id` int unsigned NOT NULL COMMENT 'Applicable department',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policy_departments_policy_id_department_id` (`policy_id`,`department_id`),
  KEY `FK_created_by_hr_policy_departments_employees` (`created_by`),
  KEY `IDX_hr_policy_departments_department_id` (`department_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_designations`;
CREATE TABLE `hr_policy_designations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `designation_id` int unsigned NOT NULL COMMENT 'Pay group (designation)',
  `notice_period_days` smallint DEFAULT NULL COMMENT 'Exit policy: notice period for the pay group',
  `pay_in_lieu_of_notice` tinyint NOT NULL DEFAULT (0) COMMENT 'Exit policy: payment in lieu of notice allowed',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policy_designations_policy_id_designation_id` (`policy_id`,`designation_id`),
  KEY `FK_created_by_hr_policy_designations_employees` (`created_by`),
  KEY `IDX_hr_policy_designations_designation_id` (`designation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_metadata`;
CREATE TABLE `hr_policy_metadata` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `meta_key` varchar(100) NOT NULL COMMENT 'Metadata key',
  `meta_value` varchar(500) DEFAULT NULL COMMENT 'Metadata value',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policy_metadata_policy_id_meta_key` (`policy_id`,`meta_key`),
  KEY `FK_created_by_hr_policy_metadata_employees` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_policy_paygrades`;
CREATE TABLE `hr_policy_paygrades` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy',
  `paygrade_id` int unsigned NOT NULL COMMENT 'Eligible paygrade',
  `amount` decimal(15,2) DEFAULT NULL COMMENT 'Expense policy: fixed annual amount (KSh)',
  `min_amount` decimal(15,2) DEFAULT NULL COMMENT 'Expense policy: range minimum',
  `max_amount` decimal(15,2) DEFAULT NULL COMMENT 'Expense policy: range maximum',
  `duration_days` decimal(6,2) DEFAULT NULL COMMENT 'Leave policy: duration for confirmed staff',
  `notice_period_days` smallint DEFAULT NULL COMMENT 'Leave policy: notice period',
  `rollover_days` decimal(6,2) DEFAULT NULL COMMENT 'Leave policy: rollover days',
  `rollover_expiry_date` date DEFAULT NULL COMMENT 'Leave policy: rollover expiry',
  `handover_note_required` tinyint NOT NULL DEFAULT (0) COMMENT 'Leave policy: make handover note required',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_policy_paygrades_policy_id_paygrade_id` (`policy_id`,`paygrade_id`),
  KEY `FK_created_by_hr_policy_paygrades_employees` (`created_by`),
  KEY `IDX_hr_policy_paygrades_paygrade_id` (`paygrade_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `hr_service_policy_details`;
CREATE TABLE `hr_service_policy_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `policy_id` int unsigned NOT NULL COMMENT 'Policy header',
  `allow_attach_employees` tinyint NOT NULL DEFAULT (0) COMMENT 'Employee can attach other concerned employees',
  `require_signed_copy` tinyint NOT NULL DEFAULT (0) COMMENT 'Employee gets a signed copy / letter when applying',
  `content` longtext COMMENT 'Letter content with shortcodes',
  `sla_response_hours` smallint DEFAULT NULL COMMENT '[PENDING CONFIRMATION] SLA response time (source of value pending clarification)',
  `sla_completion_hours` smallint DEFAULT NULL COMMENT '[PENDING CONFIRMATION] SLA time to complete (pending clarification)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_hr_service_policy_details_policy_id` (`policy_id`),
  KEY `FK_created_by_hr_service_policy_details_employees` (`created_by`),
  KEY `FK_updated_by_hr_service_policy_details_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_day_adjustment_employees`;
CREATE TABLE `leave_day_adjustment_employees` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `adjustment_id` int unsigned NOT NULL COMMENT 'Adjustment header',
  `employee_id` int unsigned NOT NULL COMMENT 'Affected employee',
  `policy_id` int unsigned NOT NULL COMMENT 'Leave policy',
  `days` decimal(6,2) NOT NULL COMMENT 'Days applied to this employee',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_leave_day_adjustment_employees_adjustment_id_employee_id_poli` (`adjustment_id`,`employee_id`,`policy_id`),
  KEY `FK_policy_id_leave_day_adjustment_employees_hr_policies` (`policy_id`),
  KEY `FK_created_by_leave_day_adjustment_employees_employees` (`created_by`),
  KEY `IDX_leave_day_adjustment_employees_employee_id_policy_id` (`employee_id`,`policy_id`),
  CONSTRAINT `FK_adjustment_id_leave_day_adjustment_employees_leave_day_adjust` FOREIGN KEY (`adjustment_id`) REFERENCES `leave_day_adjustments` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_day_adjustment_policies`;
CREATE TABLE `leave_day_adjustment_policies` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `adjustment_id` int unsigned NOT NULL COMMENT 'Adjustment header',
  `policy_id` int unsigned NOT NULL COMMENT 'Leave policy',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_leave_day_adjustment_policies_adjustment_id_policy_id` (`adjustment_id`,`policy_id`),
  KEY `FK_policy_id_leave_day_adjustment_policies_hr_policies` (`policy_id`),
  CONSTRAINT `FK_adjustment_id_leave_day_adjustment_policies_leave_day_adjustm` FOREIGN KEY (`adjustment_id`) REFERENCES `leave_day_adjustments` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_day_adjustments`;
CREATE TABLE `leave_day_adjustments` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `adjustment_type` enum('reserved','additional','blocked') NOT NULL COMMENT 'Which screen created the row',
  `target_mode` enum('all','department','employee','bulk_upload') NOT NULL DEFAULT (_utf8mb4'employee') COMMENT '[PENDING CONFIRMATION] Select mode to add / block leave days (exact mode list pending clarification)',
  `year` smallint DEFAULT NULL COMMENT 'Leave year (NULL when recurrent)',
  `is_recurrent` tinyint NOT NULL DEFAULT (0) COMMENT 'Year = Recurrent',
  `total_days` decimal(6,2) NOT NULL COMMENT 'Total number of days (may be negative for reconciliation)',
  `start_date` date DEFAULT NULL COMMENT 'Blocked days: start date',
  `end_date` date DEFAULT NULL COMMENT 'Blocked days: end date',
  `remarks` text COMMENT 'Remarks',
  `notify_employees` tinyint NOT NULL DEFAULT (0) COMMENT 'Notify employees',
  `enable_rollover` tinyint NOT NULL DEFAULT (0) COMMENT 'Additional days: enable rollover',
  `bulk_upload_id` int unsigned DEFAULT NULL COMMENT 'Set when created by "Bulk upload additional days"',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_bulk_upload_id_leave_day_adjustments_hr_bulk_upload_logs` (`bulk_upload_id`),
  KEY `FK_created_by_leave_day_adjustments_employees` (`created_by`),
  KEY `FK_updated_by_leave_day_adjustments_employees` (`updated_by`),
  KEY `IDX_leave_day_adjustments_adjustment_type_year` (`adjustment_type`,`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_plan_approvers`;
CREATE TABLE `leave_plan_approvers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `emp_id` int unsigned NOT NULL,
  `query_id` int unsigned NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK__emp_id___leave_plan_approvers_emp` (`emp_id`),
  KEY `FK__query_id_approvers_leave_plans` (`query_id`),
  CONSTRAINT `FK__query_id_approvers_leave_plans` FOREIGN KEY (`query_id`) REFERENCES `leave_plans` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_plans`;
CREATE TABLE `leave_plans` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `emp_id` int unsigned NOT NULL,
  `req_id` int unsigned NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `remarks` text,
  `approved_by` int unsigned DEFAULT NULL,
  `rejected_by` int unsigned DEFAULT NULL,
  `status_id` int unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `code` varchar(15) NOT NULL,
  `leave_days` int DEFAULT NULL,
  `working_days` int DEFAULT NULL,
  `approved_by_manager` int unsigned DEFAULT NULL,
  `approved_by_hr` int unsigned DEFAULT NULL,
  `approved_by_supervisor` int unsigned DEFAULT NULL,
  `status_by_supervisor` int unsigned NOT NULL,
  `status_by_manager` int unsigned NOT NULL,
  `status_by_hr` int unsigned DEFAULT NULL,
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Leave policy the plan is for',
  `plan_year` smallint DEFAULT NULL COMMENT 'Calendar year of the plan',
  PRIMARY KEY (`id`),
  KEY `FK__req_id__leave_plans` (`req_id`),
  KEY `FK__status_id___leave_status` (`status_id`),
  KEY `FK__approved_by___leave_plans` (`approved_by`),
  KEY `FK__emp_id___leave_plans` (`emp_id`),
  KEY `FK__rejected_by___leave_plans` (`rejected_by`),
  KEY `FK__approved_by_manager_leave_plans` (`approved_by_manager`),
  KEY `FK_approved_by_hr_leave_plans` (`approved_by_hr`),
  KEY `FK__approved_by_supervisor_leave_plans` (`approved_by_supervisor`),
  KEY `FK__status_supervisor_id___leave_status` (`status_by_supervisor`),
  KEY `FK__status_manager_id___leave_status` (`status_by_manager`),
  KEY `FK_policy_id_leave_plans_hr_policies` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `leave_request_approvers`;
CREATE TABLE `leave_request_approvers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `approver_id` int unsigned NOT NULL,
  `leave_req_id` int unsigned NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK__emp_id___leave_req_approvers_emp` (`approver_id`),
  KEY `FK__leave_req_id_approvers_leave_req` (`leave_req_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `m_exit_reason`;
CREATE TABLE `m_exit_reason` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL COMMENT 'Exit reason',
  `is_system` tinyint NOT NULL DEFAULT (1) COMMENT '0 = reason created by an employee while applying',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_m_exit_reason_name` (`name`),
  KEY `FK_created_by_m_exit_reason_employees` (`created_by`),
  KEY `FK_updated_by_m_exit_reason_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `m_hrms_roles`;
CREATE TABLE `m_hrms_roles` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_m_hrms_roles_name` (`name`),
  KEY `FK_created_by_m_hrms_roles_employees` (`created_by`),
  KEY `FK_updated_by_m_hrms_roles_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `m_survey_question_category`;
CREATE TABLE `m_survey_question_category` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(150) NOT NULL COMMENT 'Category title',
  `description` varchar(500) DEFAULT NULL COMMENT 'Description',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_m_survey_question_category_title` (`title`),
  KEY `FK_created_by_m_survey_question_category_employees` (`created_by`),
  KEY `FK_updated_by_m_survey_question_category_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `onboarding_batch_applicants`;
CREATE TABLE `onboarding_batch_applicants` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `batch_id` int unsigned NOT NULL COMMENT 'Onboarding batch',
  `applicant_id` int unsigned NOT NULL COMMENT 'Applicant',
  `status` enum('ongoing','completed') NOT NULL DEFAULT (_utf8mb4'ongoing') COMMENT 'Onboarding status of the applicant in the batch',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_onboarding_batch_applicants_batch_id_applicant_id` (`batch_id`,`applicant_id`),
  KEY `FK_applicant_id_onboarding_batch_applicants_onboarding_applicant` (`applicant_id`),
  KEY `FK_created_by_onboarding_batch_applicants_employees` (`created_by`),
  CONSTRAINT `FK_batch_id_onboarding_batch_applicants_onboarding_batches` FOREIGN KEY (`batch_id`) REFERENCES `onboarding_batches` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `onboarding_batches`;
CREATE TABLE `onboarding_batches` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(150) NOT NULL COMMENT 'Title',
  `welcome_message` text NOT NULL COMMENT 'Welcome message',
  `start_date` date NOT NULL COMMENT 'Duration from',
  `end_date` date NOT NULL COMMENT 'Duration to',
  `confirmation_policy_id` int unsigned NOT NULL COMMENT 'Confirmation policy',
  `onboarding_template_id` int unsigned NOT NULL COMMENT 'Onboarding template',
  `status` enum('draft','ongoing','completed') NOT NULL DEFAULT (_utf8mb4'draft') COMMENT 'Batch status',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_confirmation_policy_id_onboarding_batches_hr_policies` (`confirmation_policy_id`),
  KEY `FK_onboarding_template_id_onboarding_batches_onboarding_template` (`onboarding_template_id`),
  KEY `FK_created_by_onboarding_batches_employees` (`created_by`),
  KEY `FK_updated_by_onboarding_batches_employees` (`updated_by`),
  CONSTRAINT `FK_onboarding_template_id_onboarding_batches_onboarding_template` FOREIGN KEY (`onboarding_template_id`) REFERENCES `onboarding_templates` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `onboarding_template_activities`;
CREATE TABLE `onboarding_template_activities` (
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

DROP TABLE IF EXISTS `onboarding_templates`;
CREATE TABLE `onboarding_templates` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL COMMENT 'Name of template',
  `welcome_message` text COMMENT 'Welcome message',
  `days_to_full_account` smallint DEFAULT NULL COMMENT 'Days to switch to full account',
  `activity_duration_days` smallint DEFAULT NULL COMMENT 'Activity duration in days',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_onboarding_templates_name` (`name`),
  KEY `FK_created_by_onboarding_templates_employees` (`created_by`),
  KEY `FK_updated_by_onboarding_templates_employees` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `requisition_request_employees`;
CREATE TABLE `requisition_request_employees` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `requisition_request_id` int unsigned NOT NULL COMMENT 'Requisition',
  `employee_id` int unsigned NOT NULL COMMENT 'Attached employee',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_requisition_request_employees_requisition_request_id_employee` (`requisition_request_id`,`employee_id`),
  KEY `FK_employee_id_requisition_request_employees_employees` (`employee_id`),
  CONSTRAINT `FK_requisition_request_id_requisition_request_employees_requisit` FOREIGN KEY (`requisition_request_id`) REFERENCES `requisition_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `requisition_requests`;
CREATE TABLE `requisition_requests` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) DEFAULT NULL COMMENT 'Request reference',
  `request_type` enum('expense','overtime','service') NOT NULL COMMENT 'Requisition type',
  `policy_id` int unsigned NOT NULL COMMENT 'Policy applied to',
  `employee_id` int unsigned NOT NULL COMMENT 'Requesting employee',
  `amount` decimal(15,2) DEFAULT NULL COMMENT 'Requested amount (expense / overtime)',
  `currency_id` int unsigned DEFAULT NULL COMMENT 'Currency',
  `description` text COMMENT 'Describe your request',
  `form_values` json DEFAULT NULL COMMENT 'Custom field values (Form field values)',
  `request_date` date DEFAULT NULL COMMENT 'Date the request relates to (WFH / overtime date)',
  `overtime_hours` decimal(6,2) DEFAULT NULL COMMENT '[PENDING CONFIRMATION] Overtime hours (overtime request fields pending clarification)',
  `status` enum('pending','approved','declined','cancelled','recalled','paid') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Request status',
  `applied_at` datetime NOT NULL COMMENT 'Date raised',
  `recall_status` enum('none','requested','approved','declined') NOT NULL DEFAULT (_utf8mb4'none') COMMENT 'Expense Recall Request state',
  `recall_reason` text COMMENT 'Reason for recall',
  `recall_requested_at` datetime DEFAULT NULL COMMENT 'Recall request time',
  `first_response_at` datetime DEFAULT NULL COMMENT 'First approver action (SLA response)',
  `completed_at` datetime DEFAULT NULL COMMENT 'Completion time (SLA completion)',
  `receipt_confirmed_at` datetime DEFAULT NULL COMMENT 'Employee confirmed receipt of payment',
  `letter_id` int unsigned DEFAULT NULL COMMENT 'Signed copy / letter generated',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_currency_id_requisition_requests_m_currency` (`currency_id`),
  KEY `FK_letter_id_requisition_requests_hr_generated_letters` (`letter_id`),
  KEY `FK_created_by_requisition_requests_employees` (`created_by`),
  KEY `FK_updated_by_requisition_requests_employees` (`updated_by`),
  KEY `IDX_requisition_requests_employee_id_status` (`employee_id`,`status`),
  KEY `IDX_requisition_requests_request_type_status` (`request_type`,`status`),
  KEY `IDX_requisition_requests_policy_id` (`policy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `requisition_transactions`;
CREATE TABLE `requisition_transactions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `requisition_request_id` int unsigned NOT NULL COMMENT 'Requisition paid',
  `amount` decimal(15,2) NOT NULL COMMENT 'Amount paid',
  `currency_id` int unsigned NOT NULL COMMENT 'Currency',
  `exchange_rate` decimal(10,4) DEFAULT NULL COMMENT 'Exchange rate to KES',
  `payment_method` enum('payroll','off_payroll') NOT NULL COMMENT 'Disbursement method',
  `payment_reference` varchar(100) DEFAULT NULL COMMENT 'Bank / payroll reference',
  `effective_month` varchar(20) DEFAULT NULL COMMENT 'Payroll month when paid through payroll',
  `paid_at` datetime DEFAULT NULL COMMENT 'Payment time',
  `status` enum('pending','paid','failed','reversed') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Transaction status',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_currency_id_requisition_transactions_m_currency` (`currency_id`),
  KEY `FK_created_by_requisition_transactions_employees` (`created_by`),
  KEY `FK_updated_by_requisition_transactions_employees` (`updated_by`),
  KEY `IDX_requisition_transactions_requisition_request_id` (`requisition_request_id`),
  KEY `IDX_requisition_transactions_status` (`status`),
  CONSTRAINT `FK_requisition_request_id_requisition_transactions_requisition_r` FOREIGN KEY (`requisition_request_id`) REFERENCES `requisition_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_administrations`;
CREATE TABLE `survey_administrations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `survey_id` int unsigned NOT NULL COMMENT 'Survey',
  `participant_type` enum('everyone','selected') NOT NULL DEFAULT (_utf8mb4'everyone') COMMENT 'Everyone or selected employee(s)/group(s)',
  `start_date` date NOT NULL COMMENT 'Start date',
  `end_date` date NOT NULL COMMENT 'End date',
  `is_anonymous` tinyint NOT NULL DEFAULT (0) COMMENT 'Should this survey be anonymous (default No)',
  `status` enum('scheduled','open','closed') NOT NULL DEFAULT (_utf8mb4'scheduled') COMMENT 'Administration status',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_survey_administrations_employees` (`created_by`),
  KEY `FK_updated_by_survey_administrations_employees` (`updated_by`),
  KEY `IDX_survey_administrations_survey_id` (`survey_id`),
  CONSTRAINT `FK_survey_id_survey_administrations_surveys` FOREIGN KEY (`survey_id`) REFERENCES `surveys` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_question_assignments`;
CREATE TABLE `survey_question_assignments` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `survey_id` int unsigned NOT NULL COMMENT 'Survey',
  `question_id` int unsigned NOT NULL COMMENT 'Library question',
  `sort_order` smallint NOT NULL DEFAULT (0) COMMENT 'Order within the survey',
  `is_compulsory` tinyint NOT NULL DEFAULT (0) COMMENT 'Compulsory in this survey',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_survey_question_assignments_survey_id_question_id` (`survey_id`,`question_id`),
  KEY `FK_question_id_survey_question_assignments_survey_questions` (`question_id`),
  KEY `FK_created_by_survey_question_assignments_employees` (`created_by`),
  CONSTRAINT `FK_question_id_survey_question_assignments_survey_questions` FOREIGN KEY (`question_id`) REFERENCES `survey_questions` (`id`),
  CONSTRAINT `FK_survey_id_survey_question_assignments_surveys` FOREIGN KEY (`survey_id`) REFERENCES `surveys` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_question_job_roles`;
CREATE TABLE `survey_question_job_roles` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `question_id` int unsigned NOT NULL COMMENT 'Question',
  `job_role_id` int unsigned NOT NULL COMMENT 'Job role allowed to answer',
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_survey_question_job_roles_question_id_job_role_id` (`question_id`,`job_role_id`),
  KEY `FK_job_role_id_survey_question_job_roles_m_job_roles` (`job_role_id`),
  CONSTRAINT `FK_question_id_survey_question_job_roles_survey_questions` FOREIGN KEY (`question_id`) REFERENCES `survey_questions` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_questions`;
CREATE TABLE `survey_questions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` text NOT NULL COMMENT 'Question title',
  `answer_format` enum('long_text','short_text','dropdown') NOT NULL COMMENT '[PENDING CONFIRMATION] Answer format (further formats pending clarification)',
  `options` json DEFAULT NULL COMMENT 'Answer options (JSON array) for dropdown questions',
  `category_id` int unsigned DEFAULT NULL COMMENT 'Question category',
  `is_compulsory` tinyint NOT NULL DEFAULT (0) COMMENT 'Make this question compulsory',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_created_by_survey_questions_employees` (`created_by`),
  KEY `FK_updated_by_survey_questions_employees` (`updated_by`),
  KEY `IDX_survey_questions_category_id` (`category_id`),
  CONSTRAINT `FK_category_id_survey_questions_m_survey_question_category` FOREIGN KEY (`category_id`) REFERENCES `m_survey_question_category` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_response_answers`;
CREATE TABLE `survey_response_answers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `response_id` int unsigned NOT NULL COMMENT 'Response',
  `question_id` int unsigned NOT NULL COMMENT 'Question',
  `answer_text` text COMMENT 'Text answer',
  `answer_option` json DEFAULT NULL COMMENT 'Selected option(s)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_survey_response_answers_response_id_question_id` (`response_id`,`question_id`),
  KEY `FK_question_id_survey_response_answers_survey_questions` (`question_id`),
  CONSTRAINT `FK_question_id_survey_response_answers_survey_questions` FOREIGN KEY (`question_id`) REFERENCES `survey_questions` (`id`),
  CONSTRAINT `FK_response_id_survey_response_answers_survey_responses` FOREIGN KEY (`response_id`) REFERENCES `survey_responses` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `survey_responses`;
CREATE TABLE `survey_responses` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `administration_id` int unsigned NOT NULL COMMENT 'Administration',
  `survey_id` int unsigned NOT NULL COMMENT 'Survey (denormalised for reporting)',
  `employee_id` int unsigned DEFAULT NULL COMMENT 'Respondent (kept for completion tracking; hidden from results when anonymous)',
  `status` enum('pending','in_progress','completed') NOT NULL DEFAULT (_utf8mb4'pending') COMMENT 'Response status',
  `submitted_at` datetime DEFAULT NULL COMMENT 'Submission time',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_survey_responses_administration_id_employee_id` (`administration_id`,`employee_id`),
  KEY `FK_survey_id_survey_responses_surveys` (`survey_id`),
  KEY `IDX_survey_responses_employee_id_status` (`employee_id`,`status`),
  CONSTRAINT `FK_administration_id_survey_responses_survey_administrations` FOREIGN KEY (`administration_id`) REFERENCES `survey_administrations` (`id`),
  CONSTRAINT `FK_survey_id_survey_responses_surveys` FOREIGN KEY (`survey_id`) REFERENCES `surveys` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `surveys`;
CREATE TABLE `surveys` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(200) NOT NULL COMMENT 'Title',
  `description` text COMMENT 'Description',
  `copied_from_survey_id` int unsigned DEFAULT NULL COMMENT 'Source survey when questions were copied from another survey',
  `status` enum('draft','active','closed') NOT NULL DEFAULT (_utf8mb4'draft') COMMENT 'Survey status',
  `is_active` tinyint NOT NULL DEFAULT (1),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` int unsigned NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK_copied_from_survey_id_surveys_surveys` (`copied_from_survey_id`),
  KEY `FK_created_by_surveys_employees` (`created_by`),
  KEY `FK_updated_by_surveys_employees` (`updated_by`),
  CONSTRAINT `FK_copied_from_survey_id_surveys_surveys` FOREIGN KEY (`copied_from_survey_id`) REFERENCES `surveys` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `training_programs`;
CREATE TABLE `training_programs` (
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

DROP TABLE IF EXISTS `training_requests`;
CREATE TABLE `training_requests` (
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

DROP TABLE IF EXISTS `training_materials`;
CREATE TABLE `training_materials` (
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

DROP TABLE IF EXISTS `training_participants`;
CREATE TABLE `training_participants` (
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

DROP TABLE IF EXISTS `employee_cpd_allocations`;
CREATE TABLE `employee_cpd_allocations` (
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

DROP TABLE IF EXISTS `training_needs`;
CREATE TABLE `training_needs` (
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

SET FOREIGN_KEY_CHECKS=1;

-- Moved from crm_ke_hrms (leave module)
DROP TABLE IF EXISTS `leave_request`;
CREATE TABLE `leave_request` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `emp_id` int unsigned NOT NULL,
  `req_type_id` int unsigned NOT NULL,
  `approved_by` int unsigned DEFAULT NULL,
  `status_id` int unsigned NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `leaving_date` date NOT NULL,
  `joining_date` date NOT NULL,
  `total_days` float DEFAULT NULL,
  `reason` text NOT NULL,
  `relationship` varchar(50) DEFAULT NULL,
  `settlement` enum('Settlement','No Settlement') DEFAULT NULL,
  `start_half_day` tinyint NOT NULL DEFAULT (0),
  `end_half_day` tinyint NOT NULL DEFAULT (0),
  `air_ticket` tinyint NOT NULL DEFAULT (0),
  `include_holiday_weekend` tinyint NOT NULL DEFAULT (0),
  `remarks` text,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `created_by` int unsigned DEFAULT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `code` varchar(10) NOT NULL,
  `approved_by_manager` int unsigned DEFAULT NULL,
  `approved_by_hr` int unsigned DEFAULT NULL,
  `approved_by_supervisor` int unsigned DEFAULT NULL,
  `status_by_supervisor` int unsigned NOT NULL,
  `status_by_manager` int unsigned NOT NULL,
  `rejected_by` int unsigned DEFAULT NULL,
  `status_by_hr` int unsigned DEFAULT NULL,
  `policy_id` int unsigned DEFAULT NULL COMMENT 'Leave policy applied for (req_type_id stays populated from the policy leave type)',
  `duration` decimal(6,2) DEFAULT NULL COMMENT 'Duration with decimals, e.g. 1.00 (existing total_days is INT)',
  `duration_unit` enum('days','hours') NOT NULL DEFAULT (_utf8mb4'days') COMMENT 'Days or hours (policy may allow hours)',
  `relief_officer_id` int unsigned DEFAULT NULL COMMENT 'Relief Officer',
  `relief_officer_status` enum('not_required','pending','accepted','declined') NOT NULL DEFAULT (_utf8mb4'not_required') COMMENT 'Relief officer approval before the workflow starts',
  `handover_note` text COMMENT 'Handover note when required by the paygrade setting',
  `is_backdated` tinyint NOT NULL DEFAULT (0) COMMENT 'Request was backdated',
  `source` enum('application','admin','bulk_upload') NOT NULL DEFAULT (_utf8mb4'application') COMMENT 'How the row was created (Upload Leave History = bulk_upload)',
  `bulk_upload_id` int unsigned DEFAULT NULL COMMENT 'Upload batch for imported history',
  `resumption_status` enum('not_due','pending','confirmed','declined') NOT NULL DEFAULT (_utf8mb4'not_due') COMMENT 'Employee resumption confirmation after an approved leave',
  `actual_resumption_date` date DEFAULT NULL COMMENT 'Date the employee actually resumed (submitted on the resumption request)',
  `resumption_confirmed_by` int unsigned DEFAULT NULL COMMENT 'Admin / line manager who confirmed or declined the resumption',
  `resumption_confirmed_at` datetime DEFAULT NULL COMMENT 'Resumption decision time',
  `cancelled_at` datetime DEFAULT NULL COMMENT 'Time the employee cancelled the pending request',
  PRIMARY KEY (`id`),
  KEY `FK__req_type_id___leave_request` (`req_type_id`),
  KEY `FK__status_id___leave_request` (`status_id`),
  KEY `FK__employees___leave_request` (`emp_id`),
  KEY `FK__created_by___leave_request` (`created_by`),
  KEY `FK__approved_by___leave_request` (`approved_by`),
  KEY `FK__updated_by___leave_request` (`updated_by`),
  KEY `FK__leave_request_approved_by_manager_leave_plans` (`approved_by_manager`),
  KEY `FK_leave_request_approved_by_hr_leave_plans` (`approved_by_hr`),
  KEY `FK__leave_request_approved_by_supervisor_leave_plans` (`approved_by_supervisor`),
  KEY `FK__leave_request_status_supervisor_id___leave_status` (`status_by_supervisor`),
  KEY `FK__leave_request_status_manager_id___leave_status` (`status_by_manager`),
  KEY `FK_relief_officer_id_leave_request_employees` (`relief_officer_id`),
  KEY `FK_bulk_upload_id_leave_request_hr_bulk_upload_logs` (`bulk_upload_id`),
  KEY `IDX_leave_request_policy_id` (`policy_id`),
  KEY `FK_resumption_confirmed_by_leave_request_employees` (`resumption_confirmed_by`),
  KEY `IDX_leave_request_emp_id_from_date_to_date` (`emp_id`,`from_date`,`to_date`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
;
DROP TABLE IF EXISTS `leave_entitlements`;
CREATE TABLE `leave_entitlements` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `leave_type_id` int unsigned NOT NULL,
  `entitlement_desc` varchar(100) NOT NULL,
  `days` varchar(20) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK__leave_type_id___leave_entitlements` (`leave_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
;
DROP TABLE IF EXISTS `assign_leave_plan_attachment`;
CREATE TABLE `assign_leave_plan_attachment` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `leave_plan_id` int unsigned NOT NULL,
  `path` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
;
DROP TABLE IF EXISTS `assign_leave_request_attachment`;
CREATE TABLE `assign_leave_request_attachment` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `leave_request_id` int unsigned NOT NULL,
  `path` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
;


-- Tables moved from the CRM database (HRMS-owned): see db/move_crm_tables_to_hrms.sql

DROP TABLE IF EXISTS `approval_workflows`;
CREATE TABLE `approval_workflows` (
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

DROP TABLE IF EXISTS `assign_hr_attachment`;
CREATE TABLE `assign_hr_attachment` (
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

DROP TABLE IF EXISTS `hr_bulk_upload_logs`;
CREATE TABLE `hr_bulk_upload_logs` (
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

DROP TABLE IF EXISTS `hr_generated_letters`;
CREATE TABLE `hr_generated_letters` (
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

DROP TABLE IF EXISTS `hr_policies`;
CREATE TABLE `hr_policies` (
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


DROP TABLE IF EXISTS `m_hr_lookup`;
CREATE TABLE `m_hr_lookup` (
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

DROP TABLE IF EXISTS `m_leave_request_type`;
CREATE TABLE `m_leave_request_type` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `m_leave_status`;
CREATE TABLE `m_leave_status` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `is_active` tinyint NOT NULL DEFAULT (1),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `permission_rule_access`;
CREATE TABLE `permission_rule_access` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `rule_id` int unsigned NOT NULL,
  `field_name` varchar(150) NOT NULL,
  `operator` varchar(50) NOT NULL,
  `comparison_value` varchar(255) DEFAULT NULL,
  `sort_order` int unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `fk_pra_rule` (`rule_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `permission_rules`;
CREATE TABLE `permission_rules` (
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
