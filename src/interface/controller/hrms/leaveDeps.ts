import { hrAccessRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { NextFunction, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { TLeaveDeps } from '@/application/useCase/leaveRequestUseCase'
import { TLeavePlanDeps } from '@/application/useCase/leavePlansUseCase'
import { TAdjustmentDeps } from '@/application/useCase/hrms/leaveDayAdjustmentUseCase'
import { mySqlLeaveRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveRequestRepository'
import { mySqlLeaveBalanceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveBalanceRepository'
import { mySqlLeavePlanRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeavePlanRepository'
import { MySqlLeavePolicyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeavePolicyRepository'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { MySqlLeaveSettingRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeaveSettingRepository'
import { MySqlLeaveDayAdjustmentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeaveDayAdjustmentRepository'

/** Repositories used by the B107 leave use cases */
export const leaveDeps: TLeaveDeps = {
  requestRepo: mySqlLeaveRequestRepository,
  balanceRepo: mySqlLeaveBalanceRepository,
  policyRepo: MySqlLeavePolicyRepository,
  approvalRepo: MySqlApprovalRequestRepository,
  notificationRepo: MySqlHrNotificationRepository,
  settingRepo: MySqlLeaveSettingRepository,
  planRepo: mySqlLeavePlanRepository,
  accessRepo: hrAccessRepository,
}

export const leavePlanDeps: TLeavePlanDeps = { ...leaveDeps, planRepo: mySqlLeavePlanRepository }

export const leaveAdjustmentDeps: TAdjustmentDeps = {
  adjustmentRepo: MySqlLeaveDayAdjustmentRepository,
  requestRepo: mySqlLeaveRequestRepository,
  balanceRepo: mySqlLeaveBalanceRepository,
  policyRepo: MySqlLeavePolicyRepository,
  notificationRepo: MySqlHrNotificationRepository,
  settingRepo: MySqlLeaveSettingRepository,
}

/** Optional numeric query parameter */
export const queryNumber = (value: unknown) => (value === undefined || value === null || value === '' ? undefined : Number(value))

export const isDryRun = (value: unknown) => ['1', 'true'].includes(String(value ?? '').toLowerCase())

/** Runs the use case in a unit of work and sends the success response (errors go to the error middleware) */
export const runLeaveUseCase = async <T>(res: Response, next: NextFunction, work: (transaction: Transaction) => Promise<T>) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(work)
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
