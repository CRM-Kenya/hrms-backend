import { col, fn, Includeable, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlExitRequestRepoPort, TExitRequestListQuery } from '@/application/port/mysql/hrms/mySqlExitRequestRepoPort'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestReason } from '@/infrastructure/orm/sqlize/models/ExitRequestReason'
import { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'

const OPEN_STATUSES = ['pending', 'approved', 'ongoing']

const EMPLOYEE_ATTRIBUTES = [
  'id',
  'code',
  'employee_name',
  'emp_department_id',
  'emp_designation_id',
  'emp_direct_supervisor_name_id',
  'emp_join_date',
  'contract_end_date',
  'emp_comm_business_email',
  'emp_comm_personal_email',
  'emp_basic_salary',
  'is_active',
  'final_settlement_date',
  'separation_master_id',
]

/** employee with designation, department and line manager */
const employeeInclude = (as?: string): Includeable => ({
  model: Employee,
  ...(as ? { as } : {}),
  attributes: EMPLOYEE_ATTRIBUTES,
  include: [
    { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
    { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
    { model: Employee, as: 'empSupervisorName', attributes: ['id', 'employee_name'] },
  ],
})

const requestInclude = (): Includeable[] => [
  employeeInclude('employee'),
  { model: Employee, as: 'initiator', attributes: ['id', 'code', 'employee_name'] },
  { model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] },
]

/** employee name or code contains the search text */
const employeeSearch = (search: string | undefined, prefix = '') => {
  const term = search?.trim()
  if (!term) return null
  const key = (column: string) => (prefix ? `$${prefix}.${column}$` : column)
  return { [Op.or]: [{ [key('employee_name')]: { [Op.like]: `%${term}%` } }, { [key('code')]: { [Op.like]: `%${term}%` } }] }
}

export const MySqlExitRequestRepository: mySqlExitRequestRepoPort<Transaction> = {
  list: async (query: TExitRequestListQuery, transaction: Transaction) => {
    const and: WhereOptions[] = []
    if (query.statuses?.length) and.push({ status: { [Op.in]: query.statuses } })
    if (query.lastDayFrom) and.push({ last_working_day: { [Op.gte]: query.lastDayFrom } })
    if (query.lastDayTo) and.push({ last_working_day: { [Op.lte]: query.lastDayTo } })
    const search = employeeSearch(query.search, 'employee')
    if (search) and.push(search)
    return ExitRequest.findAndCountAll({
      where: { [Op.and]: and },
      include: requestInclude(),
      order: [
        ['request_date', 'DESC'],
        ['id', 'DESC'],
      ],
      offset: (query.page - 1) * query.pageSize,
      limit: query.pageSize,
      distinct: true,
      subQuery: false,
      transaction,
    })
  },

  getById: async (id: number, transaction: Transaction) => {
    return ExitRequest.findByPk(id, {
      include: [
        ...requestInclude(),
        {
          model: ExitRequestReason,
          as: 'exit_request_reasons',
          attributes: ['id', 'exit_reason_id'],
          include: [{ model: MExitReason, as: 'exit_reason', attributes: ['id', 'name'] }],
        },
        {
          model: ExitRequestChangeLog,
          as: 'exit_request_change_logs',
          attributes: ['id', 'change_type', 'old_value', 'new_value', 'reason', 'status', 'created_at', 'created_by'],
        },
        { model: Employee, as: 'cancelled_by_ref', attributes: ['id', 'employee_name'] },
      ],
      order: [[{ model: ExitRequestChangeLog, as: 'exit_request_change_logs' }, 'id', 'ASC']],
      transaction,
    })
  },

  findOpenForEmployee: async (employeeId: number, transaction: Transaction) => {
    return ExitRequest.findOne({ where: { employee_id: employeeId, status: { [Op.in]: OPEN_STATUSES } }, transaction })
  },

  create: async (input, transaction: Transaction) => {
    return ExitRequest.create({ ...input }, { transaction })
  },

  update: async (id: number, input, transaction: Transaction) => {
    await ExitRequest.update({ ...input }, { where: { id }, transaction })
  },

  setReasons: async (exitRequestId: number, reasonIds: number[], transaction: Transaction) => {
    await ExitRequestReason.destroy({ where: { exit_request_id: exitRequestId }, transaction })
    if (!reasonIds.length) return
    await ExitRequestReason.bulkCreate(
      reasonIds.map((exit_reason_id) => ({ exit_request_id: exitRequestId, exit_reason_id })),
      { transaction },
    )
  },

  addChangeLog: async (input, transaction: Transaction) => {
    await ExitRequestChangeLog.create({ ...input, status: 'applied' }, { transaction })
  },

  countByStatus: async (from: string | undefined, to: string | undefined, transaction: Transaction) => {
    const and: WhereOptions[] = []
    if (from) and.push({ request_date: { [Op.gte]: from } })
    if (to) and.push({ request_date: { [Op.lte]: to } })
    const rows = (await ExitRequest.findAll({
      where: { [Op.and]: and },
      attributes: ['status', [fn('COUNT', col('id')), 'total']],
      group: ['status'],
      raw: true,
      transaction,
    })) as unknown as { status: ExitRequest['status']; total: number | string }[]
    return rows.map((r) => ({ status: r.status, total: Number(r.total) }))
  },

  listDueExits: async (today: string, transaction: Transaction) => {
    return ExitRequest.findAll({ where: { status: 'ongoing', last_working_day: { [Op.lt]: today } }, transaction })
  },

  deactivateEmployee: async (employeeId: number, exitModeId: number, lastWorkingDay: string, actorId: number, transaction: Transaction) => {
    await Employee.update(
      { is_active: 0, separation_master_id: exitModeId, final_settlement_date: lastWorkingDay, updated_by: actorId },
      { where: { id: employeeId }, transaction },
    )
  },

  getEmployee: async (id: number, transaction: Transaction) => {
    return Employee.findByPk(id, { attributes: EMPLOYEE_ATTRIBUTES, transaction })
  },

  countActiveEmployees: async (transaction: Transaction) => {
    return Employee.count({ where: { is_active: 1 }, transaction })
  },

  listExitedEmployees: async (query, transaction: Transaction) => {
    const and: WhereOptions[] = [{ is_active: 0 }]
    if (query.from) and.push({ final_settlement_date: { [Op.gte]: query.from } })
    if (query.to) and.push({ final_settlement_date: { [Op.lte]: query.to } })
    const search = employeeSearch(query.search)
    if (search) and.push(search)
    const include = employeeInclude() as { include: Includeable[] }
    return Employee.findAndCountAll({
      where: { [Op.and]: and },
      attributes: EMPLOYEE_ATTRIBUTES,
      include: [...include.include, { model: MSeparationMaster, as: 'separationMaster', attributes: ['id', 'name'] }],
      order: [
        [fn('COALESCE', col('Employee.final_settlement_date'), col('Employee.updated_at')), 'DESC'],
        ['id', 'DESC'],
      ],
      offset: (query.page - 1) * query.pageSize,
      limit: query.pageSize,
      distinct: true,
      transaction,
    })
  },

  countExitedEmployees: async (from: string | undefined, to: string | undefined, transaction: Transaction) => {
    const and: WhereOptions[] = [{ is_active: 0 }]
    if (from) and.push({ final_settlement_date: { [Op.gte]: from } })
    if (to) and.push({ final_settlement_date: { [Op.lte]: to } })
    return Employee.count({ where: { [Op.and]: and }, transaction })
  },

  findExitedRequests: async (employeeIds: number[], transaction: Transaction) => {
    if (!employeeIds.length) return []
    return ExitRequest.findAll({
      where: { employee_id: { [Op.in]: employeeIds }, status: 'exited' },
      include: [{ model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] }],
      order: [['exited_at', 'DESC']],
      transaction,
    })
  },

  listExpiringContracts: async (query, transaction: Transaction) => {
    const open = (await ExitRequest.findAll({
      where: { status: { [Op.in]: OPEN_STATUSES } },
      attributes: ['employee_id'],
      raw: true,
      transaction,
    })) as unknown as { employee_id: number }[]
    const and: WhereOptions[] = [{ is_active: 1 }, { contract_end_date: { [Op.between]: [query.from, query.to] } }]
    if (open.length) and.push({ id: { [Op.notIn]: open.map((r) => r.employee_id) } })
    const search = employeeSearch(query.search)
    if (search) and.push(search)
    const include = employeeInclude() as { include: Includeable[] }
    return Employee.findAndCountAll({
      where: { [Op.and]: and },
      attributes: EMPLOYEE_ATTRIBUTES,
      include: include.include,
      order: [
        ['contract_end_date', 'ASC'],
        ['id', 'ASC'],
      ],
      offset: (query.page - 1) * query.pageSize,
      limit: query.pageSize,
      distinct: true,
      transaction,
    })
  },

  findExitPolicy: async (exitModeId: number, transaction: Transaction, designationId?: number | null) => {
    const rows = await HrExitPolicyDetail.findAll({
      where: { exit_mode_id: exitModeId },
      include: [
        {
          model: HrPolicy,
          as: 'policy',
          where: { policy_type: 'exit', is_active: 1 },
          include: [
            { model: HrExitPolicyInitiator, as: 'hr_exit_policy_initiators' },
            { model: HrPolicyDesignation, as: 'hr_policy_designations' },
          ],
        },
      ],
      order: [['id', 'DESC']],
      transaction,
    })
    const covers = ({ policy }: HrExitPolicyDetail) =>
      Boolean(policy.apply_all_paygrades) || (policy.hr_policy_designations ?? []).some((d) => d.designation_id === designationId)
    return rows.find(covers) ?? rows.find(({ policy }) => !policy.hr_policy_designations?.length) ?? null
  },

  findFinalSettlement: async (employeeId: number, transaction: Transaction) => {
    return EmpFinalSettlement.findOne({ where: { employee_id: employeeId, is_active: 1 }, order: [['id', 'DESC']], transaction })
  },

  listExitModes: async (transaction: Transaction) => {
    return MSeparationMaster.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'], order: [['id', 'ASC']], transaction })
  },

  listExitReasons: async (transaction: Transaction) => {
    return MExitReason.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'], order: [['name', 'ASC']], transaction })
  },
}
