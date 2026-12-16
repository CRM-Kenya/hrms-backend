import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { empPayRollTimeSheetSchema } from '../validation/empPayRollTimeSheetSchema'
import {
    empPayRollTimeSheetCreateController,
    payRollTimeSheetEditController,
    payRollTimeSheetListController,
    getSinglePayRollTimeSheetController,
    employeePayrollTimeSheetController,
    getRunSinglePayRollTimeSheetController,
} from '../controller/empPayRollTimeSheetController'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), payRollTimeSheetListController)
routes.post('/', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), validation(empPayRollTimeSheetSchema), empPayRollTimeSheetCreateController)
routes.get('/employee-timesheet', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), employeePayrollTimeSheetController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), getSinglePayRollTimeSheetController)
routes.get('/run-timesheet/:effective_month', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), getRunSinglePayRollTimeSheetController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.TIMESHEET_APPROVAL_PAGE, MODULE.PAYROLL] }), validation(empPayRollTimeSheetSchema), payRollTimeSheetEditController)
export const empPayRollTimeSheetRoute = routes
