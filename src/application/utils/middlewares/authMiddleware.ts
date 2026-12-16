import { JWT_SECRET_KEY } from '@/infrastructure/configs/constants/commonConstant'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { successResponse } from '@/infrastructure/helpers/response'
import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

declare global {
  namespace Express {
    interface Request {
      user?: any
    }
  }
}

// external partner / cron token; when the variable is not set, static token access is off
const STATIC_BEARER_TOKEN = process.env.STATIC_BEARER_TOKEN || undefined

const authorize = (req: Request, res: Response, next: NextFunction): void => {
  const token: string | undefined =
    req.headers.authorization && req.headers.authorization.split(' ')[1]

  if (!token) {
    successResponse(res, StatusCodes.UNAUTHORIZED, {
      message: 'Unauthorized: Missing token',
    })
    return
  }

  if (req.path.endsWith('/after')) {
    if (token !== STATIC_BEARER_TOKEN) {
      successResponse(res, StatusCodes.UNAUTHORIZED, {
        message: 'Unauthorized: Invalid static token',
      })
      return
    }
    return next() // Static token matched
  }

  const checkExternalPartnerAccess = (): boolean => {
    const method = req.method.toUpperCase()
    const originalUrl = (req.originalUrl || req.url || '').split('?')[0]

    const allowedPatterns = [
      /^\/api\/v1\/customer(\/single\/[^\/]+|\/[0-9]+)?\/?$/,
      /^\/api\/v1\/customer\/latest-engagement-letters(\/[^\/]+|\/[0-9]+)?\/?$/,
      /^\/api\/v1\/employee(\/single\/[^\/]+|\/[0-9]+)?\/?$/,
      /^\/api\/v1\/projects(\/[0-9]+)?\/?$/,
    ]

    const isMethodAllowed = method === 'GET'
    const isPathAllowed = allowedPatterns.some((pattern) =>
      pattern.test(originalUrl || ''),
    )

    return isMethodAllowed && isPathAllowed
  }

  if (token === STATIC_BEARER_TOKEN) {
    req.user = {
      role: 'external_partner',
      allowed_service_line_id: 5,
      client_id: 'static_external_partner',
    }

    if (!checkExternalPartnerAccess()) {
      successResponse(res, StatusCodes.FORBIDDEN, {
        message: 'Forbidden: Access restricted for external partners',
      })
      return
    }

    return next()
  }

  jwt.verify(token, JWT_SECRET_KEY, (err: any, decodedToken: any) => {
    if (err) {
      successResponse(res, StatusCodes.UNAUTHORIZED, {
        message: 'Unauthorized: Invalid token',
      })
    } else {
      req.user = decodedToken

      if (decodedToken?.role === 'external_partner') {
        if (!checkExternalPartnerAccess()) {
          successResponse(res, StatusCodes.FORBIDDEN, {
            message: 'Forbidden: Access restricted for external partners',
          })
          return
        }
      }

      next()
    }
  })
}

export default authorize
