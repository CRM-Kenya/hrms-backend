import { joi } from '@/infrastructure/helpers/validator'

const surveyFields = {
  title: joi.string().trim().max(200).required(),
  description: joi.string().optional().allow('', null),
  status: joi.string().valid('draft', 'active', 'closed').optional(),
  is_active: joi.number().valid(0, 1).optional(),
}

export const surveyCreateSchema = joi.object(surveyFields)

export const surveyEditSchema = joi.object({
  id: joi.number().required(),
  ...surveyFields,
})

const surveyParticipantTargetTypes = [
  'employee',
  'department',
  'office',
  'designation',
  'job_role',
  'paygrade',
  'employee_group',
]

const surveyAdministrationFields = {
  id: joi.number().required(),
  participant_type: joi.string().valid('everyone', 'selected').required(),
  participants: joi.when('participant_type', {
    is: 'selected',
    then: joi
      .array()
      .items(
        joi.object({
          target_type: joi.string().valid(...surveyParticipantTargetTypes).required(),
          target_id: joi.number().integer().positive().required(),
        }),
      )
      .min(1)
      .required(),
    otherwise: joi.array().optional().allow(null),
  }),
  start_date: joi.date().format('YYYY-MM-DD').required(),
  end_date: joi.date().format('YYYY-MM-DD').min(joi.ref('start_date')).required(),
  is_anonymous: joi.number().valid(0, 1).optional(),
}

export const surveyAdministrationCreateSchema = joi.object(surveyAdministrationFields)

export const surveyAdministrationEditSchema = joi.object({
  ...surveyAdministrationFields,
  administration_id: joi.number().required(),
})
