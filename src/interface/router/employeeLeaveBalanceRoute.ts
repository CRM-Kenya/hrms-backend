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

routes.get('/:id/leave-balance', validation(leaveBalanceParamsSchema), getLeaveBalanceController)
routes.get('/:id/leave-balance/final-settlement', validation(finalSettlementSchema), calculateFinalSettlementController)
routes.post('/:id/leave-balance/initialize', validation(leaveBalanceParamsSchema), initializeLeaveBalanceController)
routes.put(
  '/:id/leave-balance/update',
  validation(leaveBalanceParamsSchema),
  validation(updateLeaveBalanceSchema),
  updateLeaveBalanceController,
)

export const employeeLeaveBalanceRoute = routes
