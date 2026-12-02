import { joi } from '@/infrastructure/helpers/validator'

export const mySurveyAnswersSchema = joi.object({
  id: joi.number().required(),
  answers: joi
    .array()
    .items(
      joi.object({
        question_id: joi.number().integer().positive().required(),
        answer: joi
          .alternatives()
          .try(joi.string().trim().max(5000), joi.array().items(joi.string().trim().max(255)).min(1))
          .required(),
      }),
    )
    .min(1)
    .required(),
  is_submit: joi.number().valid(0, 1).optional(),
})
