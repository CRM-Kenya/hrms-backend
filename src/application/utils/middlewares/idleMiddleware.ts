import { Request, Response, NextFunction } from 'express'
import {
  getLastActivityTime,
  resetLastActivityTime,
} from '../common/lastActivityTime'
import { IDLE_THRESHOLD } from '@/infrastructure/configs/constants/commonConstant'

interface IdleResponse {
  status: number
  message: string
  timeExceeded: boolean
}

// Middleware function to check idle time before processing each request
function checkIdleTime(
  req: Request,
  res: Response,
  next: NextFunction,
): void | Response<IdleResponse> {
  const lastActivityTime = getLastActivityTime()
  const currentTime = Date.now()
  const idleTime = currentTime - lastActivityTime
  if (idleTime > IDLE_THRESHOLD) {
    resetLastActivityTime()
    // If idle time exceeds threshold, respond with message to remove token
    return res.status(401).json({
      message: 'Idle time exceeded. Please log out.',
      timeExceeded: true,
    })
  }
  // Reset last activity time for each request
  resetLastActivityTime()
  next()
}

export { checkIdleTime }
