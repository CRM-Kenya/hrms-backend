import { FindAndCountOptions, literal, Op, Transaction, WhereOptions } from 'sequelize'
import { EmployeeLeaveBalance } from '../../sqlize/models/EmployeeLeaveBalance'
import { mySqlLeaveBalanceRepoPort, LeaveBalanceData } from '@/application/port/mysql/mySqlLeaveBalanceRepoPort'
import { LeaveDayAdjustment } from '../../sqlize/models/LeaveDayAdjustment'
import { LeaveDayAdjustmentEmployee } from '../../sqlize/models/LeaveDayAdjustmentEmployee'
import { Employee } from '../../sqlize/models/Employee'

/**
 * Old CRM leave balance (one figure per employee). Since B107 the rows are per employee + policy + year;
 * the old endpoints work on the row that is not migrated yet (policy_id NULL) or on the latest row of the
 * policy of the old Annual Leave type (req_type_id 1 in the old CRM code, kept for the old flow only).
 */
const LEGACY_ANNUAL_LEAVE_TYPE_ID = 1

const legacyWhere = (emp_id?: number): WhereOptions<EmployeeLeaveBalance> => ({
  ...(emp_id ? { emp_id } : {}),
  [Op.or]: [
    { policy_id: null },
    {
      policy_id: {
        [Op.in]: literal(`(select policy_id from hr_leave_policy_details where leave_type_id = ${LEGACY_ANNUAL_LEAVE_TYPE_ID})`),
      },
    },
  ],
})

const findLegacyRow = (emp_id: number, transaction: Transaction) =>
  EmployeeLeaveBalance.findOne({ where: legacyWhere(emp_id), order: [['year', 'DESC']], transaction })

/** Applies a change of the old single balance figure; a migrated row keeps entitled_days in line */
const shiftLegacyBalance = async (
  balance: EmployeeLeaveBalance,
  newBalance: number,
  updated_by: number | undefined,
  transaction: Transaction,
) => {
  const delta = newBalance - parseFloat(balance.leave_balance.toString())
  await EmployeeLeaveBalance.update(
    {
      leave_balance: newBalance,
      updated_by,
      ...(balance.policy_id ? { entitled_days: Number(balance.entitled_days) + delta } : {}),
    },
    { where: { id: balance.id }, transaction },
  )
}

export const mySqlLeaveBalanceRepository: mySqlLeaveBalanceRepoPort<Transaction> = {
  getByEmployeeId: async (
    emp_id: number,
    transaction: Transaction
  ): Promise<LeaveBalanceData | null> => {
    const balance = await findLegacyRow(emp_id, transaction)

    if (!balance) {
      return null
    }

    return {
      id: balance.id,
      emp_id: balance.emp_id,
      leave_balance: parseFloat(balance.leave_balance.toString()),
      created_at: balance.created_at,
      updated_at: balance.updated_at,
      created_by: balance.created_by,
      updated_by: balance.updated_by
    }
  },

  create: async (
    emp_id: number,
    initial_balance: number,
    created_by: number | undefined,
    transaction: Transaction
  ): Promise<number> => {
    const balance = await EmployeeLeaveBalance.create({
      emp_id,
      leave_balance: initial_balance,
      created_by
    }, { transaction })

    return balance.id
  },

  updateBalance: async (
    emp_id: number,
    new_balance: number,
    updated_by: number | undefined,
    transaction: Transaction
  ): Promise<void> => {
    const balance = await findLegacyRow(emp_id, transaction)
    if (!balance) {
      throw new Error(`Leave balance not found for employee ${emp_id}`)
    }
    await shiftLegacyBalance(balance, new_balance, updated_by, transaction)
  },

  deductBalance: async (
    emp_id: number,
    days_to_deduct: number,
    updated_by: number | undefined,
    transaction: Transaction
  ): Promise<number> => {
    const balance = await findLegacyRow(emp_id, transaction)

    if (!balance) {
      throw new Error(`Leave balance not found for employee ${emp_id}`)
    }

    const current_balance = parseFloat(balance.leave_balance.toString())
    const new_balance = current_balance - days_to_deduct

    await shiftLegacyBalance(balance, new_balance, updated_by, transaction)

    return new_balance
  },

  addBalance: async (
    emp_id: number,
    days_to_add: number,
    updated_by: number | undefined,
    transaction: Transaction
  ): Promise<number> => {
    const balance = await findLegacyRow(emp_id, transaction)

    if (!balance) {
      throw new Error(`Leave balance not found for employee ${emp_id}`)
    }

    const current_balance = parseFloat(balance.leave_balance.toString())
    const new_balance = current_balance + days_to_add

    await shiftLegacyBalance(balance, new_balance, updated_by, transaction)

    return new_balance
  },

  getAll: async (transaction: Transaction): Promise<LeaveBalanceData[]> => {
    // one old-style balance per employee (latest year), other policy rows are not part of the old flow
    const rows = await EmployeeLeaveBalance.findAll({ where: legacyWhere(), order: [['year', 'DESC']], transaction })
    const balances = [...new Map(rows.map((row) => [row.emp_id, row] as const)).values()]

    return balances.map(balance => ({
      id: balance.id,
      emp_id: balance.emp_id,
      leave_balance: parseFloat(balance.leave_balance.toString()),
      created_at: balance.created_at,
      updated_at: balance.updated_at,
      created_by: balance.created_by,
      updated_by: balance.updated_by
    }))
  },

  exists: async (emp_id: number, transaction: Transaction): Promise<boolean> => {
    const count = await EmployeeLeaveBalance.count({
      where: legacyWhere(emp_id),
      transaction
    })

    return count > 0
  },

  /* ---------------------------- B107 balance per policy and year ---------------------------- */
  findPolicyBalance: async (emp_id: number, policy_id: number, year: number, transaction: Transaction) => {
    return EmployeeLeaveBalance.findOne({ where: { emp_id, policy_id, year }, transaction })
  },

  createPolicyBalance: async (input, transaction: Transaction) => {
    return EmployeeLeaveBalance.create({ ...input }, { transaction })
  },

  updatePolicyBalance: async (id: number, input, transaction: Transaction) => {
    await EmployeeLeaveBalance.update({ ...input }, { where: { id }, transaction })
  },

  listPolicyBalances: async (emp_ids: number[], policy_ids: number[] | null, year: number, transaction: Transaction) => {
    if (!emp_ids.length) return []
    return EmployeeLeaveBalance.findAll({
      where: {
        emp_id: { [Op.in]: emp_ids },
        year,
        ...(policy_ids ? { policy_id: { [Op.in]: policy_ids } } : { policy_id: { [Op.ne]: null } }),
      },
      transaction,
    })
  },

  sumAdjustmentDays: async (emp_id: number, policy_id: number, year: number, type: 'additional' | 'reserved', transaction: Transaction) => {
    const rows = await LeaveDayAdjustmentEmployee.findAll({
      where: { employee_id: emp_id, policy_id, is_active: 1 },
      attributes: ['days'],
      include: [
        {
          model: LeaveDayAdjustment,
          as: 'adjustment',
          attributes: [],
          required: true,
          where: {
            adjustment_type: type,
            is_active: 1,
            [Op.or]: [{ year }, ...(type === 'additional' ? [{ is_recurrent: 1 }] : [])],
          },
        },
      ],
      raw: true,
      transaction,
    })
    return rows.reduce((total, row) => total + Number(row.days), 0)
  },

  listEmployees: async (options: FindAndCountOptions) => {
    return Employee.findAndCountAll(options)
  },
}
