import {
  applyPayslipReplacements,
  buildPayslipViewModel,
  payslipViewModelToReplacements,
} from './buildPayslipViewModel'

/** Build template placeholder map for payslip HTML/PDF generation. */
export const payRollKeyReplacement = (
  payrollData: unknown,
): Record<string, string> => {
  const view = buildPayslipViewModel(payrollData)
  return payslipViewModelToReplacements(view)
}

export { applyPayslipReplacements, buildPayslipViewModel }
