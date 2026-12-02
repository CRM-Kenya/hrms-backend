import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'

/** Single port: one method per payroll report list (each backed by its own query options from the use case). */
export type MySqlPayrollReportsRepoPort = {
  csrDeductionsReport: (options: {}) => Promise<{
    rows: EmpCsrDeductions[]
    count: number
  }>
  helbDeductionsReport: (options: {}) => Promise<{
    rows: EmpHelbDeductions[]
    count: number
  }>
  hfclDeductionsReport: (options: {}) => Promise<{
    rows: EmpHfclDeductions[]
    count: number
  }>
  welfareDeductionsReport: (options: {}) => Promise<{
    rows: EmpWelfareDeductions[]
    count: number
  }>
  mhasibuSaccoDeductionsReport: (options: {}) => Promise<{
    rows: EmpMhasibuSaccoDeductions[]
    count: number
  }>
  nssfPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  shifPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  pensionPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  bankPayPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  /** NITA remittance — employee identity + levy amount only (not salary breakdown). */
  nitaPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  /** Designation cost — same sheet as Google "Designation cost" (sums by job title). */
  designationCostPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  /** Department cost — same columns as designation cost, grouped / summed by department. */
  departmentCostPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  crossSellingBonusPayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
  payePayrollReport: (options: {}) => Promise<{
    rows: EmpPayRoll[]
    count: number
  }>
}
