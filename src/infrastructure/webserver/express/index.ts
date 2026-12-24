import { logger } from '@/infrastructure/helpers/logger'
import { attachProcessId } from '@/infrastructure/helpers/request'
import { V1Routes } from '@/infrastructure/webserver/express/router'
import cors from 'cors'
import express from 'express'
import httpContext from 'express-http-context'
import { env } from '@/infrastructure/env/env'
import path from 'path'
import http from 'http'
import { Server } from 'socket.io'
import { socketHandler } from './socketHandler'
import { cronJobScheduler } from '@/infrastructure/scheduler/cronJobScheduler'
import { readOnlyRequestContext } from '@/infrastructure/orm/sqlize/readOnlyGet'
import { systemLogMiddleware } from '@/application/utils/middlewares/systemLogMiddleware'

/**
 * Server startup, the application's practical entry point
 */
export const createServer = async () => {
  const app = express()
  app.use(express.json({ limit: '100mb' }))
  app.use(express.urlencoded({ limit: '100mb', extended: false }))
  app.use(cors())
  const imagesDirectory = path.join(
    '/home/ubuntu/actions-runner/_work/hrms-backend/hrms-backend',
  )

  app.use('/tmp', express.static(`${imagesDirectory}/tmp`))
  app.use('/public', express.static(`${imagesDirectory}/public`))
  app.use(httpContext.middleware)
  app.use(attachProcessId)
  app.use(readOnlyRequestContext)
  app.use(systemLogMiddleware)

  // Routing
  const v1 = new V1Routes()
  app.use('/api', v1.path())

  // Create HTTP server
  const server = http.createServer(app)

  // Socket.IO Setup
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT'],
    },
    transports: ['websocket'],
  })

  io.on('connection', (socket) => {
    logger.info('A new client connected: ', socket.id)

    socketHandler(io)

    socket.on('disconnect', () => {
      logger.info('Client disconnected: ', socket.id)
    })
  })

  const port = env.PORT
  server.listen(port, () => {
    logger.info(`Server app listening at http://localhost:${port}`)

    if (env.NODE_ENV === 'prod') {
      console.log(`[PROD MODE] Starting cron jobs...`)
      cronJobScheduler.startAllJobs()
    } else {
      console.log(`[DEV MODE] Cron jobs are not started in this environment.`)
    }
  })
}
