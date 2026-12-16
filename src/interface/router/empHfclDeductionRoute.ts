import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empHfclDeductionSchema,
  empHfclDeductionEditSchema,
} from '../validation/empHfclDeductionSchema'
import {
  empHfclDeductionCreateController,
  empHfclDeductionEditController,
  empHfclDeductionListController,
  getSingleEmpHfclDeductionController,
} from '../controller/empHfclDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.HFCL_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), empHfclDeductionListController)
routes.post('/', requireAccessTo({ modules: [MODULE.HFCL_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empHfclDeductionSchema), empHfclDeductionCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.HFCL_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), getSingleEmpHfclDeductionController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.HFCL_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empHfclDeductionEditSchema), empHfclDeductionEditController)
export const empHfclDeductionRoute = routes
