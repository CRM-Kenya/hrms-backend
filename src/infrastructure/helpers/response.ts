import { HttpErrorResponse } from '@/domain/types/globalTypes'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { ValidationError } from '@/infrastructure/configs/commonDomains/validationError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

import { logger } from '@/infrastructure/helpers/logger'
import { NextFunction, Request, Response } from 'express'

// TODO 統一？
const httpErrorMap: { [key: number]: string } = {
  404: 'NOT_FOUND',
  500: 'NO_DATA_FOUND',
}

/**
 * Send error response
 * @param error error object
 * @param req Express request
 * @param res Express response
 * @param next
 */
export const errorResponse = (
  error: Error | HttpError | ValidationError,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (error instanceof ValidationError) {
    res.status(StatusCodes.BAD_REQUEST).send(error)
  } else {
    const apiError: HttpErrorResponse & { type: string | undefined } = {
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      title: 'INTERNAL_SERVER_ERROR',
      type: 'INTERNAL_SERVER_ERROR',
      details: error.message,
    }
    if (error instanceof HttpError) {
      apiError.status = error.statusCode
      apiError.type = httpErrorMap[error.statusCode]
      apiError.title = `${error.message}${
        error.field ? `: ${JSON.stringify(error.field)}` : ''
      }`
    } else {
      logger.error(error)
    }
    res.status(apiError.status).send({
      type: apiError.type,
      title: apiError.title,
      detail: apiError.details,
    })
  }

  next()
}

/**
 * Sends a success response with optional data and status code
 * @param res - The response object.
 * @param statusCode - The status code to send.
 * @param data - The optional data to send.
 */
export const successResponse = <T>(
  res: Response,
  statusCode: number,
  data?: T,
) => {
  res.status(statusCode)

  if (data) {
    res.send(data)
  }

  res.end()
}

/**
 * Formatting errors
 * @param statusCode
 * @param tag
 * @param field
 * @param description
 * @returns
 */
export const formatError = (
  statusCode: number,
  tag: string,
  field?: { [key: string]: unknown } | null,
  description?: string,
) =>
  new HttpError({
    statusCode,
    message: {
      tag,
      field: field!,
    },
    description,
  })
