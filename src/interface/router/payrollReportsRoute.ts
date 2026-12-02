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

routes.get('/csr-deductions', payrollCsrDeductionsReportController)
routes.get('/helb-deductions', payrollHelbDeductionsReportController)
routes.get('/hfcl-deductions', payrollHfclDeductionsReportController)
routes.get('/welfare-deductions', payrollWelfareDeductionsReportController)
routes.get(
  '/mhasibu-sacco-deductions',
  payrollMhasibuSaccoDeductionsReportController,
)

routes.get('/nssf', payrollNssfReportController)
routes.get('/shif', payrollShifReportController)
routes.get('/pension', payrollPensionReportController)
routes.get('/bank-pay', payrollBankPayReportController)

routes.get('/nita', payrollNitaReportController)
routes.get('/designation-cost', payrollDesignationCostReportController)
routes.get('/department-cost', payrollDepartmentCostReportController)
routes.get('/cross-selling-bonus', payrollCrossSellingBonusReportController)
routes.get('/paye', payrollPayeReportController)

export const payrollReportsRoute = routes
