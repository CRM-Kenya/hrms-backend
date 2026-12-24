import { joi } from '@/infrastructure/helpers/validator'
import {
  PutApiV1HrmsEmployeesEmployeeIdProfileBodyEmploymentStatus,
  PutApiV1HrmsEmployeesEmployeeIdProfileBodyMaritalStatus,
  PutApiV1HrmsEmployeesEmployeeIdProfileBodyResidentStatus,
  PostApiV1HrmsEmployeesEmployeeIdAddressesBodyIsPrimary,
  PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDetailType,
  PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDepGender,
  PostApiV1HrmsEmployeeDocumentTypesBodyCategory,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBodyVerificationStatus,
  GetApiV1HrmsEmployeesEmployeeIdDocumentsVerificationStatus,
} from '@/domain/types/models/api.schemas'

/*
 * HRMS Employee module (B102). The validation middleware merges path and query
 * parameters into the body, so employee_id / id are accepted in every schema.
 */

const flag = joi.number().valid(0, 1)
const date = joi.date().format('YYYY-MM-DD')
const optText = (max?: number) =>
  (max ? joi.string().trim().max(max) : joi.string().trim()).allow('', null)
const id = joi.number().integer().positive()

const employeeParam = { employee_id: id.required() }
const recordParams = { employee_id: id.required(), id: id.required() }

/* -------------------------------------------------------------------------- */
/*                         PROFILE / PHONE / DETAILS                          */
/* -------------------------------------------------------------------------- */

export const employeeDetailsSchema = joi.object({
  ...employeeParam,
  tabs: joi.string().trim().allow(''),
})

export const employeeProfileUpdateSchema = joi
  .object({
    ...employeeParam,
    place_of_birth: optText(100),
    marital_status: joi
      .string()
      .valid(
        ...Object.values(
          PutApiV1HrmsEmployeesEmployeeIdProfileBodyMaritalStatus,
        ),
      )
      .allow(null),
    mother_maiden_name: optText(100),
    spouse_phone_number: optText(20),
    blood_group: optText(5),
    identity_type: optText(30),
    identity_number: optText(50),
    resident_status: joi
      .string()
      .valid(
        ...Object.values(
          PutApiV1HrmsEmployeesEmployeeIdProfileBodyResidentStatus,
        ),
      )
      .allow(null),
    is_person_with_disability: flag,
    disability_id: optText(50),
    allergies: optText(),
    origin_country_id: id.allow(null),
    origin_state_id: id.allow(null),
    emp_comm_tel_number: optText(50),
    alternate_phone_number: optText(20),
    emp_comm_personal_email: joi.string().trim().email().allow('', null),
    employment_status: joi
      .string()
      .valid(
        ...Object.values(
          PutApiV1HrmsEmployeesEmployeeIdProfileBodyEmploymentStatus,
        ),
      ),
    confirmation_date: date.allow(null),
  })
  .min(2) // employee_id + at least one field

export const employeePhoneVerificationSchema = joi.object({
  ...employeeParam,
  phone_number: joi.string().trim().max(50).required(),
})

/* -------------------------------------------------------------------------- */
/*                                  ADDRESSES                                 */
/* -------------------------------------------------------------------------- */

const addressFields = {
  address: joi.string().trim(),
  nearest_bus_stop: optText(150),
  nearest_land_mark: optText(150),
  city: optText(100),
  country_id: id,
  state_id: id.allow(null),
  attachment_id: id.allow(null),
  is_primary: joi
    .number()
    .valid(
      ...Object.values(PostApiV1HrmsEmployeesEmployeeIdAddressesBodyIsPrimary),
    ),
}

export const employeeAddressCreateSchema = joi.object({
  ...employeeParam,
  ...addressFields,
  address: addressFields.address.required(),
  country_id: addressFields.country_id.required(),
})

export const employeeAddressEditSchema = joi.object({
  ...recordParams,
  ...addressFields,
})

/* -------------------------------------------------------------------------- */
/*                                    FAMILY                                  */
/* -------------------------------------------------------------------------- */

const familyFields = {
  detail_type: joi
    .string()
    .valid(
      ...Object.values(PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDetailType),
    ),
  title: optText(20),
  first_name: joi.string().trim().max(50),
  surname: optText(50),
  dep_relation: optText(50),
  dep_dob: date.allow(null),
  dep_gender: joi
    .string()
    .valid(
      ...Object.values(PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDepGender),
    )
    .allow(null),
  dep_nationality_id: id.allow(null),
  email: joi.string().trim().email().max(150).allow('', null),
  phone_number: optText(20),
  address: optText(),
}

export const employeeFamilyListSchema = joi.object({
  ...employeeParam,
  detail_type: familyFields.detail_type,
})

export const employeeFamilyCreateSchema = joi.object({
  ...employeeParam,
  ...familyFields,
  detail_type: familyFields.detail_type.required(),
  first_name: familyFields.first_name.required(),
})

export const employeeFamilyEditSchema = joi.object({
  ...recordParams,
  ...familyFields,
})

/* -------------------------------------------------------------------------- */
/*                         EDUCATION / EXPERIENCE (CV)                        */
/* -------------------------------------------------------------------------- */

const educationFields = {
  school: joi.string().trim().max(200),
  course: joi.string().trim().max(200),
  degree: joi.string().trim().max(100),
  grade: optText(50),
  start_date: date,
  end_date: date,
  comment: optText(),
  attachment_id: id.allow(null),
}

export const employeeEducationCreateSchema = joi.object({
  ...employeeParam,
  ...educationFields,
  school: educationFields.school.required(),
  course: educationFields.course.required(),
  degree: educationFields.degree.required(),
  start_date: educationFields.start_date.required(),
  end_date: educationFields.end_date.required(),
})

export const employeeEducationEditSchema = joi.object({
  ...recordParams,
  ...educationFields,
})

const experienceFields = {
  employer: joi.string().trim().max(200),
  position: joi.string().trim().max(150),
  employer_address: joi.string().trim(),
  is_current: flag,
  start_date: date,
  end_date: date.allow(null),
  employer_phone: optText(20),
  employer_email: joi.string().trim().email().max(150).allow('', null),
  reason_for_leaving: optText(),
}

export const employeeExperienceCreateSchema = joi.object({
  ...employeeParam,
  ...experienceFields,
  employer: experienceFields.employer.required(),
  position: experienceFields.position.required(),
  employer_address: experienceFields.employer_address.required(),
  start_date: experienceFields.start_date.required(),
})

export const employeeExperienceEditSchema = joi.object({
  ...recordParams,
  ...experienceFields,
})

/* -------------------------------------------------------------------------- */
/*                                CERTIFICATIONS                              */
/* -------------------------------------------------------------------------- */

const certificationFields = {
  institution: joi.string().trim().max(200),
  course_name: joi.string().trim().max(200),
  license_name: optText(200),
  issuing_body: optText(200),
  start_date: date,
  end_date: date.allow(null),
  attachment_id: id.allow(null),
}

export const employeeCertificationCreateSchema = joi.object({
  ...employeeParam,
  ...certificationFields,
  institution: certificationFields.institution.required(),
  course_name: certificationFields.course_name.required(),
  start_date: certificationFields.start_date.required(),
})

export const employeeCertificationEditSchema = joi.object({
  ...recordParams,
  ...certificationFields,
})

/* -------------------------------------------------------------------------- */
/*                         DOCUMENT TYPES / DOCUMENTS                         */
/* -------------------------------------------------------------------------- */

const documentTypeFields = {
  name: joi.string().trim().max(100),
  code: joi
    .string()
    .trim()
    .max(30)
    .pattern(/^[A-Za-z0-9_]+$/),
  category: joi
    .string()
    .valid(...Object.values(PostApiV1HrmsEmployeeDocumentTypesBodyCategory)),
  allow_multiple: flag,
  is_mandatory: flag,
  is_active: flag,
}

export const employeeDocumentTypeCreateSchema = joi.object({
  ...documentTypeFields,
  name: documentTypeFields.name.required(),
  code: documentTypeFields.code.required(),
})

export const employeeDocumentTypeEditSchema = joi.object({
  id: id.required(),
  ...documentTypeFields,
})

export const employeeDocumentListSchema = joi.object({
  ...employeeParam,
  document_type_id: id,
  verification_status: joi
    .string()
    .valid(
      ...Object.values(
        GetApiV1HrmsEmployeesEmployeeIdDocumentsVerificationStatus,
      ),
    ),
})

/** multipart/form-data: values arrive as strings; the file itself is checked in the use case */
export const employeeDocumentUploadSchema = joi.object({
  ...employeeParam,
  document_type_id: id.required(),
})

export const employeeDocumentEditSchema = joi.object({
  ...recordParams,
  document_type_id: id.required(),
})

export const employeeDocumentVerificationSchema = joi.object({
  ...recordParams,
  verification_status: joi
    .string()
    .valid(
      ...Object.values(
        PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBodyVerificationStatus,
      ),
    )
    .required(),
  verification_remarks: joi.when('verification_status', {
    is: 'rejected',
    then: joi.string().trim().max(500).required(),
    otherwise: optText(500),
  }),
})

/** Path-parameter only routes (GET single / DELETE) */
export const employeeRecordParamsSchema = joi.object(recordParams)
export const employeeParamSchema = joi.object(employeeParam)

/* -------------------------------------------------------------------------- */
/*                  DIRECTORY / REPORT / BULK UPLOAD (HRIS)                   */
/* -------------------------------------------------------------------------- */

/** Query-string values arrive as text, so numbers are accepted in text form */
const directoryFilters = {
  search: joi.string().trim().max(100).allow(''),
  department_id: id,
  designation_id: id,
  office_id: id,
  employment_status: joi.string().valid('unconfirmed', 'confirmed'),
  emp_contract_type: joi.string().valid('permanent', 'temporary'),
  is_active: joi.valid(0, 1, '0', '1', 'all'),
  phone_verified: joi.valid(0, 1, '0', '1'),
}

export const employeeDirectoryListSchema = joi.object({
  page: joi.number().integer().min(1),
  pageSize: joi.number().integer().min(1).max(200),
  ...directoryFilters,
})

export const employeeDirectoryExportSchema = joi.object(directoryFilters)

export const employeeBulkUploadSchema = joi.object({
  dry_run: joi.valid('0', '1', 'true', 'false', 0, 1),
})

const auditFilters = {
  search: joi.string().trim().max(100).allow(''),
  module: joi.string().trim().max(60),
  action: joi.string().trim().max(120),
  initiator_id: id,
  subject_employee_id: id,
  from_date: joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
  to_date: joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
}

export const auditLogListSchema = joi.object({
  page: joi.number().integer().min(1),
  pageSize: joi.number().integer().min(1).max(200),
  ...auditFilters,
})
export const auditLogExportSchema = joi.object(auditFilters)

const workDayFlag = joi.valid(0, 1)

export const workDayListSchema = joi.object({
  target_type: joi.string().valid('department', 'paygrade').required(),
  organization_id: joi.number().integer().positive().optional().allow(null, ''),
  search: joi.string().trim().max(100).allow(''),
})

export const workDaySaveSchema = joi.object({
  target_type: joi.string().valid('department', 'paygrade').required(),
  organization_id: joi.number().integer().positive().optional().allow(null, ''),
  items: joi
    .array()
    .min(1)
    .max(500)
    .items(
      joi.object({
        target_id: joi.number().integer().min(1).required(),
        monday: workDayFlag,
        tuesday: workDayFlag,
        wednesday: workDayFlag,
        thursday: workDayFlag,
        friday: workDayFlag,
        saturday: workDayFlag,
        sunday: workDayFlag,
      }),
    )
    .required(),
})

/* -------------------------------------------------------------------------- */
/*                 EMPLOYEE SETTINGS: DOCUMENTS / CONTRACT TYPES / REMINDERS   */
/* -------------------------------------------------------------------------- */

/** Documents tab. The create/edit calls can also be multipart (template file), so numbers arrive as strings. */
const documentSettingFields = {
  name: joi.string().trim().max(50),
  code: joi
    .string()
    .trim()
    .max(30)
    .pattern(/^[A-Za-z0-9_]+$/),
  category: joi.string().valid(...Object.values(PostApiV1HrmsEmployeeDocumentTypesBodyCategory)),
  description: joi.string().trim().max(255).allow('', null),
  copies_required: joi.number().integer().min(1).max(10),
  accepted_formats: joi.string().trim().max(100).allow('', null),
  expires: flag,
  is_mandatory: flag,
  is_active: flag,
}

export const documentSettingCreateSchema = joi.object({
  ...documentSettingFields,
  /** the organization of a new document type (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null, ''),
  name: documentSettingFields.name.required(),
})

export const documentSettingEditSchema = joi.object({
  id: id.required(),
  ...documentSettingFields,
  remove_template: flag,
})

export const contractTypeListSchema = joi.object({
  search: joi.string().trim().max(100).allow(''),
  is_active: flag,
})

const contractTypeFields = {
  title: joi.string().trim().max(50),
  description: joi.string().trim().max(255).allow('', null),
  has_end_date: flag,
  is_extendable: flag,
  is_active: flag,
}

export const contractTypeCreateSchema = joi.object({
  ...contractTypeFields,
  /** the organization of a new contract type (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null, ''),
  title: contractTypeFields.title.required(),
})

export const contractTypeEditSchema = joi.object({ id: id.required(), ...contractTypeFields })

export const expiryReminderListSchema = joi.object({
  search: joi.string().trim().max(100).allow(''),
  page: joi.number().integer().min(1),
  pageSize: joi.number().integer().min(1).max(100),
})

const reminderNotification = joi.object({
  notify_type: joi.string().valid('admin', 'reporting_line', 'employee').required(),
  reporting_line: joi.string().valid('first', 'second', 'third').allow(null),
  days_before: joi.number().integer().min(1).max(365),
  time_of_day: joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/),
  format: joi.string().valid('one_per_contract', 'summary'),
})

const expiryReminderFields = {
  title: joi.string().trim().max(191),
  description: joi.string().trim().max(255).allow('', null),
  contract_type_id: id,
  is_active: flag,
  notifications: joi.array().min(1).max(10).items(reminderNotification),
}

export const expiryReminderCreateSchema = joi.object({
  ...expiryReminderFields,
  title: expiryReminderFields.title.required(),
  contract_type_id: id.required(),
  notifications: expiryReminderFields.notifications.required(),
})

export const expiryReminderEditSchema = joi.object({ id: id.required(), ...expiryReminderFields })

/* -------------------------------------------------------------------------- */
/*              EXTRA PROFILE FIELDS (social, title, tags, pay group)         */
/* -------------------------------------------------------------------------- */

export const employeeExtraGetSchema = joi.object({ ...employeeParam })

export const employeeExtraSaveSchema = joi
  .object({
    ...employeeParam,
    facebook_url: optText(255),
    twitter_url: optText(255),
    linkedin_url: optText(255),
    instagram_url: optText(255),
    title: optText(20),
    employee_tags: joi.array().items(joi.string().trim().max(40)).max(10).allow(null),
    corporate_health_benefits: flag,
    pay_group: optText(100),
    send_login_details: flag,
    remarks: optText(2000),
  })
  .min(2)

/* Expiry reminder test form and manual run */
export const expiryReminderTestSchema = joi.object({
  id: id.required(),
  email: joi.string().trim().email().required(),
  notification_id: id,
})

export const expiryReminderRunSchema = joi.object({
  dry_run: joi.valid(0, 1, '0', '1', true, false),
  ignore_time: joi.boolean(),
  reminder_id: id,
})

/* -------------------------------------------------------------------------- */
/*                          HRIS: EMPLOYEE GROUPS                              */
/* -------------------------------------------------------------------------- */

const groupFields = {
  description: optText(500),
  group_type: optText(50),
  department_id: id.allow(null),
  supervisor_id: id.allow(null),
  group_leader_id: id.allow(null),
  employee_ids: joi.array().items(id).max(2000),
  is_active: flag,
}

export const employeeGroupListSchema = joi.object({
  search: joi.string().trim().max(100).allow(''),
  group_type: joi.string().trim().max(50).allow(''),
  page: joi.number().integer().min(1),
  pageSize: joi.number().integer().min(1).max(200),
})
export const employeeGroupCreateSchema = joi.object({ name: joi.string().trim().min(1).max(150).required(), ...groupFields })
export const employeeGroupEditSchema = joi.object({ id: id.required(), name: joi.string().trim().min(1).max(150), ...groupFields }).min(2)

/* -------------------------------------------------------------------------- */
/*                            HRIS: EMPLOYEE CONTRACTS                         */
/* -------------------------------------------------------------------------- */

const contractFields = {
  contract_end_date: date.allow(null),
  employment_start_date: date.allow(null),
  designation_id: id.allow(null),
  annual_gross_salary: joi.number().min(0).max(999999999999).allow(null),
  remarks: optText(2000),
}

export const hrisContractListSchema = joi.object({
  search: joi.string().trim().max(100).allow(''),
  department_id: id,
  contract_type: joi.string().trim().max(50).allow(''),
  scope: joi.string().valid('active', 'inactive', 'expiring', 'all'),
  page: joi.number().integer().min(1),
  pageSize: joi.number().integer().min(1).max(200),
})
export const hrisContractGetSchema = joi.object({ ...employeeParam })
export const hrisContractCreateSchema = joi.object({
  employee_id: id.required(),
  contract_type: joi.string().trim().max(50).required(),
  contract_start_date: date.required(),
  ...contractFields,
})
export const hrisContractEditSchema = joi
  .object({ id: id.required(), contract_type: joi.string().trim().max(50), contract_start_date: date, ...contractFields })
  .min(2)
export const hrisSupervisorsSchema = joi
  .object({ ...employeeParam, line_manager_id: id.allow(null), partner_id: id.allow(null) })
  .min(2)
export const hrisEmploymentStartSchema = joi.object({ ...employeeParam, employment_start_date: date.required() })

export const hrisDashboardSchema = joi.object({
  department_id: joi.number().integer().min(1),
  office_id: joi.number().integer().min(1),
})
