import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empCsrDeductionSchema,
  empCsrDeductionEditSchema,
} from '../validation/empCsrDeductionSchema'
import {
  empCsrDeductionCreateController,
  empCsrDeductionEditController,
  empCsrDeductionListController,
  getSingleEmpCsrDeductionController,
} from '../controller/empCsrDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.CSR_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), empCsrDeductionListController)
routes.post('/', requireAccessTo({ modules: [MODULE.CSR_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empCsrDeductionSchema), empCsrDeductionCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.CSR_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), getSingleEmpCsrDeductionController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.CSR_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.PAYROLL] }), validation(empCsrDeductionEditSchema), empCsrDeductionEditController)
export const empCsrDeductionRoute = routes
