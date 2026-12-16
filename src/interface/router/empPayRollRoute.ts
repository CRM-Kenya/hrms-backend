import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { fromParam, ownerOfRecord } from '@/application/utils/middlewares/recordAccessGuard'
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
routes.get('/', requireAccessTo({ modules: [MODULE.PAYROLL] }), payRollListController)
routes.post('/', requireAccessTo({ modules: [MODULE.PAYROLL] }), validation(empPayRollSchema), payRollCreateController)
routes.get('/employee-payroll-report', requireAccessTo({ modules: [MODULE.PAYROLL] }), employeePayrollReportController)
routes.get(
  '/employee-list',
  requireAccessTo({ modules: [MODULE.PAYROLL, MODULE.STAFF_WARDROBE_LOAN, MODULE.OTHER_ALLOWANCE, MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.CSR_DEDUCTIONS, MODULE.HELB_DEDUCTIONS, MODULE.HFCL_DEDUCTIONS, MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.HR] }),
  payrollEmployeesMinimalListController,
)
// self service: only the logged-in employee's released payslips
routes.get('/my', getMyPayslipsController)
routes.get('/my/:id', getMyPayslipController)
routes.get('/preview/:id', requireAccessTo({ self: true, subject: ownerOfRecord('payroll'), modules: [MODULE.PAYROLL] }), previewPayRollController)
routes.get('/:id', requireAccessTo({ self: true, subject: ownerOfRecord('payroll'), modules: [MODULE.PAYROLL] }), getSinglePayRollController)
routes.get('/run-payroll/:effective_month', requireAccessTo({ modules: [MODULE.PAYROLL, MODULE.STAFF_WARDROBE_LOAN, MODULE.OTHER_ALLOWANCE, MODULE.OTHER_DEDUCTIONS, MODULE.DEDUCTIONS, MODULE.CSR_DEDUCTIONS, MODULE.HELB_DEDUCTIONS, MODULE.HFCL_DEDUCTIONS, MODULE.MHASIBU_SACCO_DEDUCTIONS, MODULE.STAFF_WELFARE_DEDUCTIONS, MODULE.HR] }), getRunSinglePayRollController)
routes.get('/user/:emp_id', requireAccessTo({ self: true, subject: fromParam('emp_id'), modules: [MODULE.PAYROLL] }), getUserPayRollsController)
routes.put('/bulk-edit', requireAccessTo({ modules: [MODULE.PAYROLL] }), bulkPayRollUpdateController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.PAYROLL] }), validation(empPayRollEditSchema), payRollEditController)
export const empPayRollRoute = routes
