import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const optionalId = id.optional().allow(null)
const ids = joi.array().items(id).unique()
const date = joi.date().format('YYYY-MM-DD')
const optionalText = (max: number) => joi.string().trim().max(max).optional().allow('', null)
const optionalNumber = joi.number().min(0).optional().allow(null)
const flag = joi.number().valid(0, 1)
const paging = {
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().max(120).optional().allow(''),
}
const organization = { organization_id: optionalId }
const letterType = joi.string().valid('offer_letter', 'confirmation_letter', 'training_certificate', 'promotion_letter', 'salary_review_letter')
const offerStatus = joi.string().valid('not_sent', 'pending', 'accepted', 'rejected', 'expired')

/* applicants */
export const applicantListSchema = joi.object({ ...paging, batch_id: id.optional(), offer_status: offerStatus.optional(), unbatched: joi.boolean().optional() })
const applicant = {
  title: optionalText(20),
  first_name: joi.string().trim().max(50).required(),
  last_name: joi.string().trim().max(50).required(),
  email: joi.string().trim().email({ tlds: false }).max(150).required(),
  address: optionalText(2000),
  country_id: optionalId,
  state_id: optionalId,
  city_id: optionalId,
  region: optionalText(100),
  national_id: optionalText(50),
  postal_address: optionalText(150),
  office_id: optionalId,
  job_role_id: optionalId,
  reporting_line_id: optionalId,
  designation_id: optionalId,
  department_id: optionalId,
  phone_number: optionalText(20),
  gender: joi.string().valid('male', 'female', 'other').optional().allow(null),
  date_of_birth: date.optional().allow(null),
  resumption_date: date.optional().allow(null),
  employment_status: optionalText(30),
  basic_monthly_amount: optionalNumber,
  annual_leave_days: optionalNumber,
  resignation_notice_period: joi.number().integer().min(0).max(1000).optional().allow(null),
  in_lieu_of_notice_amount: optionalNumber,
  send_offer_letter: joi.boolean().optional(),
}
export const applicantCreateSchema = joi.object({ ...applicant, ...organization }).unknown(true)
export const applicantUpdateSchema = joi.object({ id: id.required(), ...applicant }).unknown(true)
export const applicantOfferStatusSchema = joi.object({ id: id.required(), offer_status: offerStatus.required() })
export const applicantBuddySchema = joi.object({ id: id.required(), buddy_employee_id: optionalId })
export const applicantConvertSchema = joi.object({ id: id.required(), code: joi.string().trim().max(10).required(), join_date: date.optional().allow(null) })
export const applicantOfferLetterSchema = joi.object({ id: id.required(), template_id: optionalId })

/* onboarding templates and batches */
export const onboardingListSchema = joi.object({ ...paging, status: joi.string().valid('draft', 'ongoing', 'completed').optional() })
const onboardingTemplate = {
  name: joi.string().trim().max(150).required(),
  welcome_message: optionalText(5000),
  days_to_full_account: joi.number().integer().min(0).max(3650).optional().allow(null),
  activity_duration_days: joi.number().integer().min(0).max(3650).optional().allow(null),
  is_active: flag.optional(),
  activities: joi
    .array()
    .items(
      joi.object({
        id: joi.any().strip(),
        sequence_no: joi.any().strip(),
        activity_name: joi.string().trim().max(255).required(),
        description: optionalText(5000),
        duration_days: joi.number().integer().min(0).max(3650).optional().allow(null),
      }),
    )
    .max(100)
    .optional(),
}
export const onboardingTemplateCreateSchema = joi.object({ ...onboardingTemplate, ...organization, id: joi.any().strip() }).unknown(true)
export const onboardingTemplateEditSchema = joi.object({ id: id.required(), ...onboardingTemplate, organization_id: joi.any().strip() }).unknown(true)
const batch = {
  title: joi.string().trim().max(150).required(),
  welcome_message: joi.string().trim().max(5000).required(),
  start_date: date.required(),
  end_date: date.required(),
  confirmation_policy_id: id.required(),
  onboarding_template_id: id.required(),
}
export const batchCreateSchema = joi.object({ ...batch, ...organization }).unknown(true)
export const batchEditSchema = joi.object({ id: id.required(), ...batch }).unknown(true)
export const batchApplicantsSchema = joi.object({ id: id.required(), applicant_ids: ids.required() })

/* letters */
export const letterListSchema = joi.object({ ...paging, letter_type: letterType.required(), status: joi.string().max(30).optional() })
export const letterPlaceholdersSchema = joi.object({ letter_type: letterType.required() })
export const letterDecisionSchema = joi.object({ id: id.required(), decision: joi.string().valid('approve', 'decline').required(), comment: optionalText(2000) })
export const letterSendSchema = joi.object({ id: id.required(), delivery_mode: joi.string().valid('email', 'manual').required() })

/* confirmation */
const policy = {
  title: joi.string().trim().max(120).required(),
  description: optionalText(500),
  designation_ids: ids.default([]),
  attach_verification: flag.default(0),
  attach_confirmation_letter: flag.default(0),
  letter_template_id: optionalId,
  duration_months: joi.number().integer().min(1).max(60).required(),
  appraise_employee: flag.default(0),
  reminder_enabled: flag.default(0),
  reminder_days: joi.array().items(joi.number().integer().min(1).max(365)).unique().default([]),
  approval_workflow_id: optionalId,
  is_active: flag.optional(),
}
export const confirmationPolicyCreateSchema = joi.object({ ...policy, ...organization }).unknown(true)
export const confirmationPolicyEditSchema = joi.object({ id: id.required(), ...policy }).unknown(true)
export const confirmationListSchema = joi.object({
  page: paging.page,
  // the bulk letter screen lists every confirmed employee of an organization
  pageSize: joi.number().integer().min(1).max(5000).optional(),
  search: paging.search,
  status: joi.string().valid('on_probation', 'pending_confirmation', 'confirmed', 'extended', 'not_confirmed').optional(),
  scope: joi.string().valid('probation', 'all').optional(),
  organization_id: id.optional(),
})
export const confirmationRequestCreateSchema = joi.object({
  confirmation_id: id.required(),
  request_type: joi.string().valid('confirmation', 'extension').required(),
  extension_months: joi.number().integer().min(1).max(24).optional().allow(null),
  proposed_date: date.optional().allow(null),
  remarks: optionalText(2000),
})
export const confirmationRequestListSchema = joi.object({
  ...paging,
  request_type: joi.string().valid('confirmation', 'extension').required(),
  status: joi.string().valid('pending', 'approved', 'declined', 'cancelled').optional(),
})
export const confirmationDecisionSchema = letterDecisionSchema
export const confirmationLettersSchema = joi.object({
  organization_id: id.required(),
  employee_ids: ids.min(1).max(1000).required(),
  letter_template_id: id.required(),
  delivery_mode: joi.string().valid('email', 'manual').required(),
})
