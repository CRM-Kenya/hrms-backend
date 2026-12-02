import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  exitEmployeeSchema,
  exitRequestCreateSchema,
  exitRequestDecisionSchema,
  exitRequestLastWorkingDaySchema,
} from '../validation/hrms/exitRequestSchema'
import {
  exitEmployeeController,
  exitFinancialStatementController,
  exitHistoryController,
  exitMastersController,
  exitOverviewController,
  exitRequestCancelController,
  exitRequestCreateController,
  exitRequestDecisionController,
  exitRequestLastWorkingDayController,
  exitRequestListController,
  exitRequestNudgeController,
  expiringContractsController,
  getExitRequestController,
} from '../controller/hrms/exitRequestController'

const routes = Router()

// Exit Management (admin side), mounted at /hrms/exit
routes.get('/overview', exitOverviewController)
routes.get('/masters', exitMastersController)
routes.get('/history', exitHistoryController)
routes.get('/expiring-contracts', expiringContractsController)
routes.get('/requests', exitRequestListController)
routes.post('/requests', validation(exitRequestCreateSchema), exitRequestCreateController)
routes.get('/requests/:id', getExitRequestController)
routes.get('/requests/:id/financial-statement', exitFinancialStatementController)
routes.post('/requests/:id/decision', validation(exitRequestDecisionSchema), exitRequestDecisionController)
routes.post('/requests/:id/nudge', exitRequestNudgeController)
routes.put('/requests/:id/last-working-day', validation(exitRequestLastWorkingDaySchema), exitRequestLastWorkingDayController)
routes.put('/requests/:id/cancel', exitRequestCancelController)
routes.post('/requests/:id/exit-employee', validation(exitEmployeeSchema), exitEmployeeController)

export const hrmsExitRoute = routes
