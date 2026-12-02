import { loadEnv } from '@/infrastructure/env/env'
import { createServer } from '@/infrastructure/webserver/express'
import { logger } from '@/infrastructure/helpers/logger'
import { createSequelizeConnection } from '@/infrastructure/orm/sqlize'
import { initDayjs } from '@/application/utils/common/date'

try {
  ;(async () => {
    // Load ENV Variables
    await loadEnv()

    // Create MySQL Connection
    createSequelizeConnection()

    // Initialize dayjs
    initDayjs()

    // Execute API server
    createServer()
  })()
} catch (e) {
  logger.error(e)
}
