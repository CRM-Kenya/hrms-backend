import { ValidationError } from '@/infrastructure/configs/commonDomains/validationError'
import joiDate from '@joi/date'
import { NextFunction, Request, Response } from 'express'
import _joi, {
  ArraySchema,
  ObjectSchema,
  ValidationErrorItem,
  ValidationResult,
} from 'joi'
import { expect } from 'chai'
import { testErrorMessages } from '../../../test/utils/constants'
import { formatError } from '@/infrastructure/helpers/response'

/**
 * @description Perform validation and return Express error in case of error
 * @param {ObjectSchema | ArraySchema} schema - The schema used for validation.
 * @return {void}
 */
export const validation = (schema: ObjectSchema | ArraySchema) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const paramsData = { ...req.query, ...req.params }
    const data = Object.assign(req.body, paramsData)
    const { error }: ValidationResult = validateSchema(schema, data)

    if (error) {
      const invalidParams = error.details.map((err: ValidationErrorItem) => {
        return {
          name: String(err.path[0]),
          reason: err.message,
        }
      })

      // TODO use const
      const code = String('INVALID_PARAMS')
      const title = 'Bad Request'

      const validationError = new ValidationError(code, title, invalidParams)
      next(validationError)
    } else {
      next()
    }
  }
}

/**
 * validation function
 */
export const validateSchema = <T>(
  schema: ObjectSchema | ArraySchema,
  data: T,
) => {
  return schema.validate(data, {
    abortEarly: false,
  })
}

export const checkEmptyCase = (
  keys: string[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: any,
  bodyType: 'object' | 'array' = 'object',
) => {
  // Arrange
  const req = bodyType === 'object' ? {} : [{}]

  // Act
  const result = validateSchema(schema, req)

  const validationErrorItems = result.error?.details
  if (validationErrorItems === undefined) {
    throw formatError(500, testErrorMessages.ERROR_SHOULD_OCCUR_BUT_NOT_RAISED)
  }
  const validationErrorItemsRequired = validationErrorItems.filter((e) =>
    e.message.includes('is required'),
  )

  // Assert
  expect(validationErrorItemsRequired).to.have.length(keys.length)
}
/**
 * Custom object of joi. Must be used throughout the application.
 */
export const joi = _joi.extend(joiDate)
