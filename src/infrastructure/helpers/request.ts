import { NextFunction, Request, Response } from 'express'
import httpContext from 'express-http-context'
import { v4 as uuidv4 } from 'uuid'

/**
 * Add ProcessId to context.
 * @param req Express request
 * @param res Express response
 * @param next Next Function
 */
export const attachProcessId = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  httpContext.set('processId', req.headers['X-Request-Id'] ?? uuidv4())
  next()
}
