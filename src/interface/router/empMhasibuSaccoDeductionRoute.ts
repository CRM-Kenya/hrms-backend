import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empMhasibuSaccoDeductionSchema,
  empMhasibuSaccoDeductionEditSchema,
} from '../validation/empMhasibuSaccoDeductionSchema'
import {
  empMhasibuSaccoDeductionCreateController,
  empMhasibuSaccoDeductionEditController,
  empMhasibuSaccoDeductionListController,
  getSingleEmpMhasibuSaccoDeductionController,
} from '../controller/empMhasibuSaccoDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), empMhasibuSaccoDeductionListController)
routes.post(
  '/',
  requireAccessTo({ modules: [MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }),
  validation(empMhasibuSaccoDeductionSchema),
  empMhasibuSaccoDeductionCreateController,
)
routes.get('/:id', requireAccessTo({ modules: [MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), getSingleEmpMhasibuSaccoDeductionController)
routes.put(
  '/:id',
  requireAccessTo({ modules: [MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }),
  validation(empMhasibuSaccoDeductionEditSchema),
  empMhasibuSaccoDeductionEditController,
)
export const empMhasibuSaccoDeductionRoute = routes
