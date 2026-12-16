import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empWelfareDeductionSchema,
  empWelfareDeductionEditSchema,
} from '../validation/empWelfareDeductionSchema'
import {
  empWelfareDeductionCreateController,
  empWelfareDeductionEditController,
  empWelfareDeductionListController,
  getSingleEmpWelfareDeductionController,
} from '../controller/empWelfareDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), empWelfareDeductionListController)
routes.post('/', requireAccessTo({ modules: [MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empWelfareDeductionSchema), empWelfareDeductionCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), getSingleEmpWelfareDeductionController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empWelfareDeductionEditSchema), empWelfareDeductionEditController)
export const empWelfareDeductionRoute = routes
