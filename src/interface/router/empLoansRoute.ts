import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
    loansCreateController,
    loansEditController,
    loansListController,
    getSingleLoansController
} from '../controller/empLoanController'
import { empLoansEditSchema, empLoansSchema } from '../validation/empLoansSchema'

const routes = Router()
routes.get('/', requireAccessTo({ modules: [MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL, MODULE.REPORT_BANK_PAY, MODULE.REPORT_CROSS_SELLING, MODULE.REPORT_CSR, MODULE.REPORT_DEPARTMENT_COST, MODULE.REPORT_DESIGNATION_COST, MODULE.REPORT_HELB, MODULE.REPORT_HFC_LOAN, MODULE.REPORT_MHASIBU_SACCO, MODULE.REPORT_NITA, MODULE.REPORT_NSSF, MODULE.REPORT_PAYE, MODULE.REPORT_PENSION, MODULE.REPORT_SHIF, MODULE.REPORT_STAFF_LOAN, MODULE.REPORT_STAFF_WELFARE] }), loansListController)
routes.post('/', requireAccessTo({ modules: [MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), validation(empLoansSchema), loansCreateController)
routes.get('/:id', requireAccessTo({ modules: [MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), getSingleLoansController)
routes.put('/:id', requireAccessTo({ modules: [MODULE.STAFF_WARDROBE_LOAN, MODULE.PAYROLL] }), validation(empLoansEditSchema), loansEditController)
export const empLoansRoute = routes
