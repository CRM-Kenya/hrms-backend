import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empFinalSettlementCreateSchema,
  empFinalSettlementEditSchema,
  empFinalSettlementCalculationSchema,
} from '@/interface/validation/empFinalSettlementSchema'
import {
  finalSettlementCreateController,
  finalSettlementListController,
  getFinalSettlementController,
  finalSettlementUpdateController,
  getEmpWorkingDaysController,
  finalSettlementCalculationController,
} from '@/interface/controller/empFinalSettlementController'

const routes = Router()

routes.post(
  '/',
  validation(empFinalSettlementCreateSchema),
  finalSettlementCreateController,
)
routes.get('/', finalSettlementListController)
routes.post(
  '/calculate',
  validation(empFinalSettlementCalculationSchema),
  finalSettlementCalculationController,
)
routes.get('/employees/:emp_id', getEmpWorkingDaysController)
routes.get('/:id', getFinalSettlementController)
routes.put(
  '/:id',
  validation(empFinalSettlementEditSchema),
  finalSettlementUpdateController,
)

export const settlementRoute = routes
