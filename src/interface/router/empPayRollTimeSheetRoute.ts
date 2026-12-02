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
routes.get('/', payRollTimeSheetListController)
routes.post('/', validation(empPayRollTimeSheetSchema), empPayRollTimeSheetCreateController)
routes.get('/employee-timesheet', employeePayrollTimeSheetController)
routes.get('/:id', getSinglePayRollTimeSheetController)
routes.get('/run-timesheet/:effective_month', getRunSinglePayRollTimeSheetController)
routes.put('/:id', validation(empPayRollTimeSheetSchema), payRollTimeSheetEditController)
export const empPayRollTimeSheetRoute = routes
