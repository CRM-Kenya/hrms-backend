import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { empOtherDeductionSchema,empOtherDeductionEditSchema } from '../validation/empOtherDeductionSchema'
import {
    deductionCreateController,
    deductionEditController,
    deductionListController,
    getSingleDeductionController,
    getSingleEmployeeLeavesController
} from '../controller/empOtherDeductionController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.HR, MODULE.PAYROLL] }), deductionListController)
routes.post('/', requireAccessTo({ modules: [MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.HR, MODULE.PAYROLL] }), validation(empOtherDeductionSchema), deductionCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.HR, MODULE.PAYROLL] }), getSingleDeductionController)
routes.get('/leaves/:emp_id', requireAccessTo({ modules: [MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.HR, MODULE.PAYROLL] }), getSingleEmployeeLeavesController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.HR, MODULE.PAYROLL] }), validation(empOtherDeductionEditSchema), deductionEditController)
export const empOtherDeductionRoute = routes
