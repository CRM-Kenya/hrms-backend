import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { fromParam } from '@/application/utils/middlewares/recordAccessGuard'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  getLeaveBalanceController,
  initializeLeaveBalanceController,
  updateLeaveBalanceController,
  calculateFinalSettlementController,
} from '@/interface/controller/leaveBalanceController'
import {
  leaveBalanceParamsSchema,
  updateLeaveBalanceSchema,
  finalSettlementSchema,
} from '@/interface/validation/leaveBalanceSchema'

/**
 * Leave balance endpoints that live under the employee path (`/employee/:id/leave-balance*`).
 * The rest of `/employee/*` is served by crm-api.
 */
const routes = Router()

routes.get('/:id/leave-balance', requireAccessTo({ self: true, supervisor: true, subject: fromParam('id'), hr: true, modules: [MODULE.FINAL_SETTLEMENT, MODULE.PAYROLL] }), validation(leaveBalanceParamsSchema), getLeaveBalanceController)
routes.get('/:id/leave-balance/final-settlement', requireAccessTo({ hr: true, modules: [MODULE.FINAL_SETTLEMENT, MODULE.PAYROLL] }), validation(finalSettlementSchema), calculateFinalSettlementController)
routes.post('/:id/leave-balance/initialize', requireAccessTo({ hr: true }), validation(leaveBalanceParamsSchema), initializeLeaveBalanceController)
routes.put(
  '/:id/leave-balance/update',
  requireAccessTo({ hr: true }),
  validation(leaveBalanceParamsSchema),
  validation(updateLeaveBalanceSchema),
  updateLeaveBalanceController,
)

export const employeeLeaveBalanceRoute = routes
