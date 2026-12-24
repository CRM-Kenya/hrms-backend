import { Transaction } from 'sequelize'
import { readWithoutTransaction } from '@/infrastructure/orm/sqlize'
import { hasModuleView, isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { buildRecordAccessGuard, TAccessLookups, TRecordKind } from './recordAccessGuard'

/** ids of the frontend permission registry (crm-frontend/src/security/permissionRegistry.ts) */
export const MODULE = {
  TIMESHEET_APPROVAL_PAGE: 15,
  HR: 90,
  PAYROLL: 107,
  FINAL_SETTLEMENT: 115,
  STAFF_WARDROBE_LOAN: 116,
  OTHER_ALLOWANCE: 119,
  OTHER_DEDUCTIONS: 120,
  DEDUCTIONS: 121,
  CSR_DEDUCTIONS: 141,
  HELB_DEDUCTIONS: 142,
  HFCL_DEDUCTIONS: 143,
  MHASIBU_SACCO_DEDUCTIONS: 144,
  STAFF_WELFARE_DEDUCTIONS: 145,
  REPORT_CROSS_SELLING: 112,
  REPORT_NITA: 113,
  REPORT_PAYE: 122,
  REPORT_NSSF: 123,
  REPORT_HELB: 124,
  REPORT_HFC_LOAN: 125,
  REPORT_CSR: 126,
  REPORT_PENSION: 127,
  REPORT_SHIF: 128,
  REPORT_BANK_PAY: 129,
  REPORT_DEPARTMENT_COST: 130,
  REPORT_DESIGNATION_COST: 131,
  REPORT_MHASIBU_SACCO: 152,
  REPORT_STAFF_WELFARE: 153,
  REPORT_STAFF_LOAN: 154,
} as const

const owners: Record<TRecordKind, (id: number, transaction: Transaction) => Promise<number | undefined>> = {
  payroll: async (id, transaction) => (await EmpPayRoll.findByPk(id, { attributes: ['employee_id'], raw: true, transaction }))?.employee_id,
  leaveRequest: async (id, transaction) => (await LeaveRequest.findByPk(id, { attributes: ['emp_id'], raw: true, transaction }))?.emp_id,
  leavePlan: async (id, transaction) => (await LeavePlan.findByPk(id, { attributes: ['emp_id'], raw: true, transaction }))?.emp_id,
}

const lookups: TAccessLookups = {
  isHr: isHrAdmin,
  hasModule: async (employeeId, moduleIds, transaction) => {
    for (const moduleId of moduleIds) {
      if (await hasModuleView(employeeId, moduleId, transaction)) return true
    }
    return false
  },
  isSupervisorOf: async (supervisorId, employeeId, transaction) =>
    (await Employee.count({ where: { id: employeeId, emp_direct_supervisor_name_id: supervisorId }, transaction })) > 0,
  ownerOf: (kind, id, transaction) => owners[kind](id, transaction),
}

export const requireAccessTo = buildRecordAccessGuard(lookups, readWithoutTransaction)
