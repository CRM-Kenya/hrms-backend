import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empPayRollSchema,
  empPayRollEditSchema,
} from '../validation/empPayRollSchema'
import {
    payRollCreateController,
    payRollEditController,
    payRollListController,
    getSinglePayRollController,
    bulkPayRollUpdateController,
    payrollEmployeesMinimalListController,
    getRunSinglePayRollController,
    getUserPayRollsController,
    previewPayRollController,
    getMyPayslipsController,
    getMyPayslipController,
} from '../controller/empPayRollController'
import { employeePayrollReportController } from '../controller/employeePayrollReportController'

const routes = Router()
routes.get('/', payRollListController)
routes.post('/', validation(empPayRollSchema), payRollCreateController)
routes.get('/employee-payroll-report', employeePayrollReportController)
routes.get(
  '/employee-list',
  payrollEmployeesMinimalListController,
)
// self service: only the logged-in employee's released payslips
routes.get('/my', getMyPayslipsController)
routes.get('/my/:id', getMyPayslipController)
routes.get('/preview/:id', previewPayRollController)
routes.get('/:id', getSinglePayRollController)
routes.get('/run-payroll/:effective_month', getRunSinglePayRollController)
routes.get('/user/:emp_id', getUserPayRollsController)
routes.put('/bulk-edit', bulkPayRollUpdateController)
routes.put('/:id', validation(empPayRollEditSchema), payRollEditController)
export const empPayRollRoute = routes
