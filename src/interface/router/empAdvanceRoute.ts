import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
    advanceCreateController,
    advanceEditController,
    advanceListController,
    getSingleAdvanceController
} from '../controller/empAdvanceController'
import { empAdvanceEditSchema, empAdvanceSchema } from '../validation/empAdvanceSchema'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.HR, MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), advanceListController)
routes.post('/', requireAccessTo({ modules: [MODULE.HR, MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), validation(empAdvanceSchema), advanceCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.HR, MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), getSingleAdvanceController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.HR, MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), validation(empAdvanceEditSchema), advanceEditController)
export const empAdvanceRoute = routes
