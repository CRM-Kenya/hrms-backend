import { joi } from '@/infrastructure/helpers/validator'

const surveyQuestionCategoryFields = {
  title: joi.string().trim().max(255).required(),
  description: joi.string().optional().allow('', null),
  is_active: joi.number().valid(0, 1).optional(),
}

export const surveyQuestionCategoryCreateSchema = joi.object(surveyQuestionCategoryFields)

export const surveyQuestionCategoryEditSchema = joi.object({
  id: joi.number().required(),
  ...surveyQuestionCategoryFields,
})
