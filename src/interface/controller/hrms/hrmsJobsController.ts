import { NextFunction, Request, Response } from 'express'
import { leaveAccrualRolloverUseCase, leaveScheduledNotificationsUseCase } from '@/application/useCase/leaveRequestUseCase'
import { approvalRemindersUseCase } from '@/application/useCase/hrms/approvalReminderUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { leaveDeps, runLeaveUseCase } from './leaveDeps'

/** HR can run the scheduled jobs by hand (same code as the cron jobs) */
export const runLeaveAccrualRollover = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => leaveAccrualRolloverUseCase(leaveDeps, t))

export const runLeaveNotifications = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => leaveScheduledNotificationsUseCase(leaveDeps, t))

export const runApprovalReminders = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => approvalRemindersUseCase({ approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository }, t))

import { departmentHodListUseCase, departmentHodSetUseCase } from '@/application/useCase/hrms/departmentHodUseCase'

export const departmentHodList = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => departmentHodListUseCase(t))
export const departmentHodSet = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => departmentHodSetUseCase(Number(req.params.id), req.body.employee_id ?? null, t))
