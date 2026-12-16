import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { empOtherAllowanceSchema,empOtherAllowanceEditSchema } from '../validation/empOtherAllowanceSchema'
import {
    allowanceCreateController,
    allowanceEditController,
    allowanceListController,
    getSingleAllowanceController
} from '../controller/empOtherAllowanceController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.OTHER_ALLOWANCE, MODULE.PAYROLL] }), allowanceListController)
routes.post('/', requireAccessTo({ modules: [MODULE.OTHER_ALLOWANCE, MODULE.PAYROLL] }), validation(empOtherAllowanceSchema), allowanceCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.OTHER_ALLOWANCE, MODULE.PAYROLL] }), getSingleAllowanceController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.OTHER_ALLOWANCE, MODULE.PAYROLL] }), validation(empOtherAllowanceEditSchema), allowanceEditController)
export const empOtherAllowanceRoute = routes
