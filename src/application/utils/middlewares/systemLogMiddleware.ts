import { Request, Response, NextFunction } from 'express'
import { SystemLog } from '@/infrastructure/orm/sqlize/models/SystemLog'
import { logger } from '@/infrastructure/helpers/logger'

export const systemLogMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.on('finish', async () => {
    try {
      // 1. Identify if this is a logged action
      const originalPath = req.originalUrl.split('?')[0] || ''
      const pathSegments = originalPath.split('/').filter(Boolean)
      const v1Idx = pathSegments.indexOf('v1')
      let moduleName = 'unknown'
      if (v1Idx !== -1 && pathSegments.length > v1Idx + 1) {
        moduleName = pathSegments[v1Idx + 1] || 'unknown'
      } else {
        const apiIdx = pathSegments.indexOf('api')
        if (apiIdx !== -1 && pathSegments.length > apiIdx + 1) {
          moduleName = pathSegments[apiIdx + 1] || 'unknown'
        } else if (pathSegments.length > 0) {
          moduleName = pathSegments[0] || 'unknown'
        }
      }

      if (moduleName === 'filters' || originalPath.includes('/filters')) {
        return
      }

      let action = ''
      const isExport =
        req.path.includes('/export') || req.originalUrl.includes('export')
      const isDelete =
        req.method === 'DELETE' ||
        req.path.includes('/delete') ||
        req.originalUrl.includes('/delete')

      if (isExport) {
        action = 'EXPORT_EXCEL'
      } else if (isDelete) {
        action = 'DELETE'
      } else if (req.method === 'POST') {
        action = 'CREATE'
      } else if (req.method === 'PUT' || req.method === 'PATCH') {
        action = 'UPDATE'
      }

      // If it's not one of our tracked actions, skip logging
      if (!action) {
        return
      }

      // 2. Identify the employee performing the action
      // req.user is set by authorize middleware
      const employeeId = (req as any).user?.employee_id || (req as any).user?.id

      if (!employeeId) {
        // Skip logging if there is no authenticated employee (e.g. public routes, failed auth)
        return
      }

      // 3. Prepare and redact request data
      const requestData = {
        query: req.query,
        params: req.params,
        body: { ...req.body },
      }

      const redactFields = [
        'password',
        'token',
        'refreshToken',
        'current_password',
        'new_password',
        'otp',
        'currentPassword',
      ]
      const redact = (obj: any) => {
        if (!obj || typeof obj !== 'object') return
        for (const key in obj) {
          if (redactFields.includes(key)) {
            obj[key] = '[REDACTED]'
          } else if (typeof obj[key] === 'object') {
            redact(obj[key])
          }
        }
      }
      redact(requestData.body)

      const ipAddress =
        (req.headers['x-forwarded-for'] as string) ||
        req.socket.remoteAddress ||
        req.ip ||
        ''

      // 4. Save to the database
      await SystemLog.create({
        employee_id: Number(employeeId),
        action,
        module: moduleName,
        method: req.method,
        url: req.originalUrl,
        request_data: JSON.stringify(requestData),
        ip_address: ipAddress,
        status_code: res.statusCode,
      })
    } catch (err) {
      logger.error('Error writing system log to database:', err)
    }
  })

  next()
}
