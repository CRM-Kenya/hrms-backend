import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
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
  requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }),
  validation(empFinalSettlementCreateSchema),
  finalSettlementCreateController,
)
routes.get('/', requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }), finalSettlementListController)
routes.post(
  '/calculate',
  requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }),
  validation(empFinalSettlementCalculationSchema),
  finalSettlementCalculationController,
)
routes.get('/employees/:emp_id', requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }), getEmpWorkingDaysController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }), getFinalSettlementController)
routes.put(
  '/:id',
  requireAccessTo({ modules: [MODULE.FINAL_SETTLEMENT] }),
  validation(empFinalSettlementEditSchema),
  finalSettlementUpdateController,
)

export const settlementRoute = routes
