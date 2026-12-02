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
const optText = (max?: number) => (max ? joi.string().trim().max(max) : joi.string().trim()).allow('', null)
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
      .valid(...Object.values(PutApiV1HrmsEmployeesEmployeeIdProfileBodyMaritalStatus))
      .allow(null),
    mother_maiden_name: optText(100),
    spouse_phone_number: optText(20),
    blood_group: optText(5),
    identity_type: optText(30),
    identity_number: optText(50),
    resident_status: joi
      .string()
      .valid(...Object.values(PutApiV1HrmsEmployeesEmployeeIdProfileBodyResidentStatus))
      .allow(null),
    is_person_with_disability: flag,
    disability_id: optText(50),
    allergies: optText(),
    origin_country_id: id.allow(null),
    origin_state_id: id.allow(null),
    emp_comm_tel_number: optText(50),
    alternate_phone_number: optText(20),
    emp_comm_personal_email: joi.string().trim().email().allow('', null),
    paygrade_id: id.allow(null),
    employment_status: joi
      .string()
      .valid(...Object.values(PutApiV1HrmsEmployeesEmployeeIdProfileBodyEmploymentStatus)),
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
  is_primary: joi.number().valid(...Object.values(PostApiV1HrmsEmployeesEmployeeIdAddressesBodyIsPrimary)),
}

export const employeeAddressCreateSchema = joi.object({
  ...employeeParam,
  ...addressFields,
  address: addressFields.address.required(),
  country_id: addressFields.country_id.required(),
})

export const employeeAddressEditSchema = joi.object({ ...recordParams, ...addressFields })

/* -------------------------------------------------------------------------- */
/*                                    FAMILY                                  */
/* -------------------------------------------------------------------------- */

const familyFields = {
  detail_type: joi.string().valid(...Object.values(PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDetailType)),
  title: optText(20),
  first_name: joi.string().trim().max(50),
  surname: optText(50),
  dep_relation: optText(50),
  dep_dob: date.allow(null),
  dep_gender: joi
    .string()
    .valid(...Object.values(PostApiV1HrmsEmployeesEmployeeIdFamilyBodyDepGender))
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

export const employeeFamilyEditSchema = joi.object({ ...recordParams, ...familyFields })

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

export const employeeEducationEditSchema = joi.object({ ...recordParams, ...educationFields })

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

export const employeeExperienceEditSchema = joi.object({ ...recordParams, ...experienceFields })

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

export const employeeCertificationEditSchema = joi.object({ ...recordParams, ...certificationFields })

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
  category: joi.string().valid(...Object.values(PostApiV1HrmsEmployeeDocumentTypesBodyCategory)),
  allow_multiple: flag,
  is_mandatory: flag,
  is_active: flag,
}

export const employeeDocumentTypeCreateSchema = joi.object({
  ...documentTypeFields,
  name: documentTypeFields.name.required(),
  code: documentTypeFields.code.required(),
})

export const employeeDocumentTypeEditSchema = joi.object({ id: id.required(), ...documentTypeFields })

export const employeeDocumentListSchema = joi.object({
  ...employeeParam,
  document_type_id: id,
  verification_status: joi
    .string()
    .valid(...Object.values(GetApiV1HrmsEmployeesEmployeeIdDocumentsVerificationStatus)),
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
    .valid(...Object.values(PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBodyVerificationStatus))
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
