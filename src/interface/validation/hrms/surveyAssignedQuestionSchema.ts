import { joi } from '@/infrastructure/helpers/validator'

const questionIds = joi.array().items(joi.number().integer().positive())

export const surveyAssignedQuestionAddSchema = joi.object({
  id: joi.number().required(),
  question_ids: questionIds.min(1).required(),
})

export const surveyAssignedQuestionCopySchema = joi.object({
  id: joi.number().required(),
  source_survey_id: joi.number().integer().positive().required(),
  question_ids: questionIds.optional(),
})

export const surveyAssignedQuestionOrderSchema = joi.object({
  id: joi.number().required(),
  question_ids: questionIds.min(1).required(),
})

export const surveyAssignedQuestionCompulsorySchema = joi.object({
  id: joi.number().required(),
  question_id: joi.number().required(),
  is_compulsory: joi.number().valid(0, 1).required(),
})
