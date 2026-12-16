import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import {
  payrollBankPayReportController,
  payrollCsrDeductionsReportController,
  payrollCrossSellingBonusReportController,
  payrollHelbDeductionsReportController,
  payrollHfclDeductionsReportController,
  payrollMhasibuSaccoDeductionsReportController,
  payrollDesignationCostReportController,
  payrollDepartmentCostReportController,
  payrollNitaReportController,
  payrollNssfReportController,
  payrollPayeReportController,
  payrollPensionReportController,
  payrollShifReportController,
  payrollWelfareDeductionsReportController,
} from '../controller/payrollReportsController'

const routes = Router()

routes.get('/csr-deductions', requireAccessTo({ modules: [MODULE.REPORT_CSR, MODULE.PAYROLL] }), payrollCsrDeductionsReportController)
routes.get('/helb-deductions', requireAccessTo({ modules: [MODULE.REPORT_HELB, MODULE.PAYROLL] }), payrollHelbDeductionsReportController)
routes.get('/hfcl-deductions', requireAccessTo({ modules: [MODULE.REPORT_HFC_LOAN, MODULE.PAYROLL] }), payrollHfclDeductionsReportController)
routes.get('/welfare-deductions', requireAccessTo({ modules: [MODULE.REPORT_STAFF_WELFARE, MODULE.PAYROLL] }), payrollWelfareDeductionsReportController)
routes.get(
  '/mhasibu-sacco-deductions',
  requireAccessTo({ modules: [MODULE.REPORT_MHASIBU_SACCO, MODULE.PAYROLL] }),
  payrollMhasibuSaccoDeductionsReportController,
)

routes.get('/nssf', requireAccessTo({ modules: [MODULE.REPORT_NSSF, MODULE.PAYROLL] }), payrollNssfReportController)
routes.get('/shif', requireAccessTo({ modules: [MODULE.REPORT_SHIF, MODULE.PAYROLL] }), payrollShifReportController)
routes.get('/pension', requireAccessTo({ modules: [MODULE.REPORT_PENSION, MODULE.PAYROLL] }), payrollPensionReportController)
routes.get('/bank-pay', requireAccessTo({ modules: [MODULE.REPORT_BANK_PAY, MODULE.PAYROLL] }), payrollBankPayReportController)

routes.get('/nita', requireAccessTo({ modules: [MODULE.REPORT_NITA, MODULE.PAYROLL] }), payrollNitaReportController)
routes.get('/designation-cost', requireAccessTo({ modules: [MODULE.REPORT_DESIGNATION_COST, MODULE.PAYROLL] }), payrollDesignationCostReportController)
routes.get('/department-cost', requireAccessTo({ modules: [MODULE.REPORT_DEPARTMENT_COST, MODULE.PAYROLL] }), payrollDepartmentCostReportController)
routes.get('/cross-selling-bonus', requireAccessTo({ modules: [MODULE.REPORT_CROSS_SELLING, MODULE.PAYROLL] }), payrollCrossSellingBonusReportController)
routes.get('/paye', requireAccessTo({ modules: [MODULE.REPORT_PAYE, MODULE.PAYROLL] }), payrollPayeReportController)

export const payrollReportsRoute = routes
