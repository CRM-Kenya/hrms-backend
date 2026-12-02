import { joi } from '@/infrastructure/helpers/validator'

const surveyAnswerFormats = ['short_text', 'long_text', 'dropdown']

const surveyQuestionFields = {
  category_id: joi.number().integer().positive().required(),
  title: joi.string().trim().required(),
  answer_format: joi.string().valid(...surveyAnswerFormats).required(),
  options: joi.when('answer_format', {
    is: 'dropdown',
    then: joi.array().items(joi.string().trim().max(255)).min(2).required(),
    otherwise: joi.array().items(joi.string()).optional().allow(null),
  }),
  is_compulsory: joi.number().valid(0, 1).optional(),
  job_role_ids: joi.array().items(joi.number().integer().positive()).optional(),
  is_active: joi.number().valid(0, 1).optional(),
}

export const surveyQuestionCreateSchema = joi.object(surveyQuestionFields)

export const surveyQuestionEditSchema = joi.object({
  id: joi.number().required(),
  ...surveyQuestionFields,
})
