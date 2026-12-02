import { FindAndCountOptions } from 'sequelize'
import { EmployeeLeaveBalance } from '@/infrastructure/orm/sqlize/models/EmployeeLeaveBalance'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export interface LeaveBalanceData {
  id: number
  emp_id: number
  leave_balance: number
  created_at: Date
  updated_at: number
  created_by: number
  updated_by: number
}

/** Figures of a balance row per employee + policy + year (B107) */
export type TPolicyBalanceInput = Partial<
  Pick<
    EmployeeLeaveBalance,
    | 'emp_id'
    | 'policy_id'
    | 'year'
    | 'leave_balance'
    | 'entitled_days'
    | 'accrued_days'
    | 'used_days'
    | 'pending_days'
    | 'rollover_days'
    | 'rollover_expiry_date'
    | 'additional_days'
    | 'reserved_days'
    | 'created_by'
    | 'updated_by'
  >
>

export type mySqlLeaveBalanceRepoPort<T> = {
  /**
   * Get leave balance by employee ID
   */
  getByEmployeeId: (emp_id: number, transaction: T) => Promise<LeaveBalanceData | null>

  /**
   * Create initial leave balance for an employee
   */
  create: (
    emp_id: number,
    initial_balance: number,
    created_by: number | undefined,
    transaction: T
  ) => Promise<number>

  /**
   * Update leave balance
   */
  updateBalance: (
    emp_id: number,
    new_balance: number,
    updated_by: number | undefined,
    transaction: T
  ) => Promise<void>

  /**
   * Deduct leave balance
   */
  deductBalance: (
    emp_id: number,
    days_to_deduct: number,
    updated_by: number | undefined,
    transaction: T
  ) => Promise<number>

  /**
   * Add to leave balance (for October 1st reset)
   */
  addBalance: (
    emp_id: number,
    days_to_add: number,
    updated_by: number | undefined,
    transaction: T
  ) => Promise<number>

  /**
   * Get all employee leave balances
   */
  getAll: (transaction: T) => Promise<LeaveBalanceData[]>

  /**
   * Check if employee has leave balance record
   */
  exists: (emp_id: number, transaction: T) => Promise<boolean>

  /* ---------------------------- B107 balance per policy and year ---------------------------- */
  findPolicyBalance: (emp_id: number, policy_id: number, year: number, transaction: T) => Promise<EmployeeLeaveBalance | null>
  createPolicyBalance: (input: TPolicyBalanceInput, transaction: T) => Promise<EmployeeLeaveBalance>
  updatePolicyBalance: (id: number, input: TPolicyBalanceInput, transaction: T) => Promise<void>
  listPolicyBalances: (emp_ids: number[], policy_ids: number[] | null, year: number, transaction: T) => Promise<EmployeeLeaveBalance[]>
  /** Net days of active additional (year or recurrent) / reserved actions of the employee and policy */
  sumAdjustmentDays: (emp_id: number, policy_id: number, year: number, type: 'additional' | 'reserved', transaction: T) => Promise<number>
  /** Employees list for the Leave Balance screen */
  listEmployees: (options: FindAndCountOptions) => Promise<{ rows: Employee[]; count: number }>
}
