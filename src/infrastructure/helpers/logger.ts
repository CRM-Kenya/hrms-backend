import httpContext from 'express-http-context'
import Winston, { format } from 'winston'

/**
 * Loggers used throughout the application
 */
export const logger: Winston.Logger = Winston.createLogger({
  level: 'debug',
  levels: Winston.config.npm.levels,
  format: Winston.format.combine(
    Winston.format.colorize(),
    Winston.format.timestamp(),
    Winston.format.errors({ stack: true }),
    Winston.format.splat(),
    format.printf((info) => {
      const processId = httpContext.get('processId')
      if (!processId) {
        return `[${info.timestamp}] ${info.level}: ${info.message}`
      }
      return `[${info.timestamp}][${processId}] ${info.level}: ${info.message}`
    }),
  ),
  silent: false,
  transports: [new Winston.transports.Console()],
})
