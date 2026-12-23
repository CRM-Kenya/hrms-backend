import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { PutApiV1HrmsDepartmentsIdHodBody } from '@/domain/types/models/api.schemas'
import { leaveAccrualRolloverUseCase, leaveScheduledNotificationsUseCase } from '@/application/useCase/leaveRequestUseCase'
import { approvalRemindersUseCase } from '@/application/useCase/hrms/approvalReminderUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { celebrationNotificationsUseCase } from '@/application/useCase/hrms/celebrationNotificationUseCase'
import { MySqlCelebrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCelebrationRepository'
import { leaveDeps, runLeaveUseCase } from './leaveDeps'

/** HR can run the scheduled jobs by hand (same code as the cron jobs) */
export const runLeaveAccrualRollover = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => leaveAccrualRolloverUseCase(leaveDeps, t))

export const runLeaveNotifications = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => leaveScheduledNotificationsUseCase(leaveDeps, t))

export const runApprovalReminders = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => approvalRemindersUseCase({ approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository }, t))

export const runCelebrationNotifications = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) =>
    celebrationNotificationsUseCase({ celebrationRepo: MySqlCelebrationRepository, notificationRepo: MySqlHrNotificationRepository, approvalRepo: MySqlApprovalRequestRepository }, t),
  )

import { departmentHodListUseCase, departmentHodSetUseCase } from '@/application/useCase/hrms/departmentHodUseCase'
import { MySqlDepartmentHodRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlDepartmentHodRepository'

const hodDeps = { hodRepo: MySqlDepartmentHodRepository }

export const departmentHodList = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => departmentHodListUseCase(hodDeps, t))
export const departmentHodSet = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsDepartmentsIdHodBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => departmentHodSetUseCase(hodDeps, Number(req.params.id), req.body.employee_id ?? null, t))
