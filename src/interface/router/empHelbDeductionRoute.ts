import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empHelbDeductionSchema,
  empHelbDeductionEditSchema,
} from '../validation/empHelbDeductionSchema'
import {
  empHelbDeductionCreateController,
  empHelbDeductionEditController,
  empHelbDeductionListController,
  getSingleEmpHelbDeductionController,
} from '../controller/empHelbDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.HELB_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), empHelbDeductionListController)
routes.post('/', requireAccessTo({ modules: [MODULE.HELB_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empHelbDeductionSchema), empHelbDeductionCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.HELB_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), getSingleEmpHelbDeductionController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.HELB_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empHelbDeductionEditSchema), empHelbDeductionEditController)
export const empHelbDeductionRoute = routes
