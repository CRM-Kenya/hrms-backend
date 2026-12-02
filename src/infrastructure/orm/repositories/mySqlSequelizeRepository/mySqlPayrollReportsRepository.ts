import { MySqlPayrollReportsRepoPort } from '@/application/port/mysql/mySqlPayrollReportsRepoPort'
import { EmpCsrDeductions } from '../../sqlize/models/EmpCsrDeductions'
import { EmpHelbDeductions } from '../../sqlize/models/EmpHelbDeductions'
import { EmpHfclDeductions } from '../../sqlize/models/EmpHfclDeductions'
import { EmpWelfareDeductions } from '../../sqlize/models/EmpWelfareDeductions'
import { EmpMhasibuSaccoDeductions } from '../../sqlize/models/EmpMhasibuSaccoDeductions'
import { EmpPayRoll } from '../../sqlize/models/EmpPayRoll'

/** Single repository module: each report exposes its own `findAndCountAll` entry point. */
export const MySqlPayrollReportsRepository: MySqlPayrollReportsRepoPort = {
  csrDeductionsReport: async (options: {}) => EmpCsrDeductions.findAndCountAll(options),
  helbDeductionsReport: async (options: {}) => EmpHelbDeductions.findAndCountAll(options),
  hfclDeductionsReport: async (options: {}) => EmpHfclDeductions.findAndCountAll(options),
  welfareDeductionsReport: async (options: {}) =>
    EmpWelfareDeductions.findAndCountAll(options),
  mhasibuSaccoDeductionsReport: async (options: {}) =>
    EmpMhasibuSaccoDeductions.findAndCountAll(options),
  nssfPayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
  shifPayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
  pensionPayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
  bankPayPayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
  nitaPayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
  designationCostPayrollReport: async (options: {}) =>
    EmpPayRoll.findAndCountAll(options),
  departmentCostPayrollReport: async (options: {}) =>
    EmpPayRoll.findAndCountAll(options),
  crossSellingBonusPayrollReport: async (options: {}) =>
    EmpPayRoll.findAndCountAll(options),
  payePayrollReport: async (options: {}) => EmpPayRoll.findAndCountAll(options),
}
