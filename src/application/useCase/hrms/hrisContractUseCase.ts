import { Transaction } from 'sequelize'
import { mySqlHrisContractRepoPort, TContractListRow, TContractScope, TContractTypeInfo } from '@/application/port/mysql/hrms/mySqlHrisContractRepoPort'
import { badRequestError, conflictError, ensureDateRange, notFoundError } from './employeeCommon'

type Repo = mySqlHrisContractRepoPort<Transaction>

export const EXPIRING_DAYS = 60

type TContractBody = {
  employee_id?: number
  contract_type?: string
  contract_start_date?: string
  contract_end_date?: string | null
  employment_start_date?: string | null
  designation_id?: number | null
  annual_gross_salary?: number | null
  remarks?: string | null
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** Contract type of the choice list: it must exist, be active, and decide whether an end date is needed */
const loadType = async (title: string, repo: Pick<Repo, 'findContractType'>, transaction: Transaction): Promise<TContractTypeInfo> => {
  const type = await repo.findContractType(title, transaction)
  if (!type || !type.is_active) throw badRequestError('Contract type not found or inactive', `Contract type "${title}" not found or inactive`)
  return type
}

/** A contract type with an end date needs one; one without an end date must not have one */
export const checkContractPeriod = (type: TContractTypeInfo, start: string, end: string | null) => {
  if (type.has_end_date && !end) throw badRequestError('Contract end date is required for this contract type', `${type.title} contracts end`)
  if (!type.has_end_date && end) throw badRequestError('This contract type has no end date', `${type.title} contracts are open ended`)
  ensureDateRange(start, end, 'Contract end date')
}

const syncOf = (type: TContractTypeInfo, start: string, end: string | null, extra: { employment_start_date?: string | null; designation_id?: number | null }) => ({
  emp_contract_type: (type.has_end_date ? 'temporary' : 'permanent') as 'temporary' | 'permanent',
  contract_start_date: start,
  contract_end_date: end,
  ...(extra.employment_start_date ? { emp_join_date: extra.employment_start_date } : {}),
  ...(extra.designation_id ? { emp_designation_id: extra.designation_id } : {}),
})

const dayState = (end: string | null) => {
  if (!end) return { state: 'open_ended' as const, days_left: null }
  const days = Math.ceil((new Date(end).getTime() - new Date(new Date().toISOString().slice(0, 10)).getTime()) / 86_400_000)
  return { state: days < 0 ? ('expired' as const) : days <= EXPIRING_DAYS ? ('expiring' as const) : ('running' as const), days_left: days }
}

export const hrisContractListUseCase = async (
  query: { search?: string; department_id?: number; contract_type?: string; scope?: TContractScope; page?: number; pageSize?: number },
  repo: Pick<Repo, 'listEmployees'>,
  transaction: Transaction,
) => {
  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.min(200, Math.max(1, Number(query.pageSize) || 25))
  const { rows, count } = await repo.listEmployees(
    {
      search: query.search?.trim() || undefined,
      department_id: query.department_id,
      contract_type: query.contract_type,
      scope: query.scope ?? 'active',
      expiringDays: EXPIRING_DAYS,
      page,
      pageSize,
    },
    transaction,
  )
  return { count, page, pageSize, rows: rows.map((r: TContractListRow) => ({ ...r, ...dayState(r.contract_end_date) })) }
}

/** Employee, current contract, supervisors and contract history for the Contract form */
export const hrisContractGetUseCase = async (employeeId: number, repo: Pick<Repo, 'getBasics' | 'getPartnerId' | 'history'>, transaction: Transaction) => {
  const employee = await repo.getBasics(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const history = await repo.history(employeeId, transaction)
  const current = history.find((h) => Number(h.is_current) === 1) ?? null
  return {
    employee,
    contract: {
      id: current?.id ?? null,
      contract_type: current?.contract_type ?? (employee.emp_contract_type ? employee.emp_contract_type.charAt(0).toUpperCase() + employee.emp_contract_type.slice(1) : null),
      contract_start_date: current?.contract_start_date ?? employee.contract_start_date,
      contract_end_date: current ? current.contract_end_date : employee.contract_end_date,
      employment_start_date: employee.employment_start_date,
      designation_id: employee.designation_id,
      annual_gross_salary: current?.annual_gross_salary != null ? Number(current.annual_gross_salary) : employee.monthly_gross_salary ? employee.monthly_gross_salary * 12 : null,
      remarks: current?.remarks ?? null,
      ...dayState(current ? current.contract_end_date : employee.contract_end_date),
    },
    supervisors: {
      line_manager_id: employee.line_manager_id,
      hod_id: employee.hod_id,
      partner_id: await repo.getPartnerId(employeeId, transaction),
    },
    history: history.map((h) => ({
      id: h.id,
      contract_type: h.contract_type,
      contract_start_date: h.contract_start_date,
      contract_end_date: h.contract_end_date,
      annual_gross_salary: h.annual_gross_salary != null ? Number(h.annual_gross_salary) : null,
      is_current: Number(h.is_current),
      remarks: h.remarks,
    })),
  }
}

type CreateRepo = Pick<Repo, 'getBasics' | 'findContractType' | 'history' | 'createContract' | 'syncEmployee' | 'designationExists'>

/** Starts a new current contract; the previous one stays in the history */
export const hrisContractCreateUseCase = async (
  input: TContractBody & { employee_id: number; contract_type: string; contract_start_date: string },
  userId: number | undefined,
  repo: CreateRepo,
  transaction: Transaction,
) => {
  if (!(await repo.getBasics(input.employee_id, transaction))) throw notFoundError('Employee', input.employee_id)
  const type = await loadType(input.contract_type, repo, transaction)
  const end = input.contract_end_date ?? null
  checkContractPeriod(type, input.contract_start_date, end)
  if (input.designation_id && !(await repo.designationExists(input.designation_id, transaction))) {
    throw badRequestError('Pay grade (designation) not found', `Designation ${input.designation_id} not found`)
  }
  const previous = (await repo.history(input.employee_id, transaction)).find((h) => Number(h.is_current) === 1)
  if (previous && input.contract_start_date < previous.contract_start_date) {
    throw badRequestError('A new contract cannot start before the current one', `Current contract starts on ${previous.contract_start_date}`)
  }
  const id = await repo.createContract(
    {
      employee_id: input.employee_id,
      contract_type: type.title,
      contract_start_date: input.contract_start_date,
      contract_end_date: end,
      employment_start_date: input.employment_start_date ?? null,
      designation_id: input.designation_id ?? null,
      annual_gross_salary: input.annual_gross_salary ?? null,
      remarks: text(input.remarks),
    },
    userId,
    transaction,
  )
  await repo.syncEmployee(input.employee_id, syncOf(type, input.contract_start_date, end, input), userId, transaction)
  return { success: true, id }
}

type EditRepo = Pick<Repo, 'getContract' | 'findContractType' | 'updateContract' | 'syncEmployee' | 'designationExists'>

export const hrisContractEditUseCase = async (id: number, input: TContractBody, userId: number | undefined, repo: EditRepo, transaction: Transaction) => {
  const current = await repo.getContract(id, transaction)
  if (!current) throw notFoundError('Contract', id)
  const type = await loadType(input.contract_type ?? current.contract_type, repo, transaction)
  const start = input.contract_start_date ?? current.contract_start_date
  const end = input.contract_end_date !== undefined ? input.contract_end_date : current.contract_end_date
  checkContractPeriod(type, start, end)
  if (input.designation_id && !(await repo.designationExists(input.designation_id, transaction))) {
    throw badRequestError('Pay grade (designation) not found', `Designation ${input.designation_id} not found`)
  }
  await repo.updateContract(
    id,
    {
      contract_type: type.title,
      contract_start_date: start,
      contract_end_date: end,
      ...(input.employment_start_date !== undefined ? { employment_start_date: input.employment_start_date } : {}),
      ...(input.designation_id !== undefined ? { designation_id: input.designation_id } : {}),
      ...(input.annual_gross_salary !== undefined ? { annual_gross_salary: input.annual_gross_salary } : {}),
      ...(input.remarks !== undefined ? { remarks: text(input.remarks) } : {}),
    },
    userId,
    transaction,
  )
  if (Number(current.is_current) === 1) await repo.syncEmployee(current.employee_id, syncOf(type, start, end, input), userId, transaction)
  return { success: true }
}

export const hrisContractDeleteUseCase = async (id: number, repo: Pick<Repo, 'getContract' | 'deleteContract'>, transaction: Transaction) => {
  const current = await repo.getContract(id, transaction)
  if (!current) throw notFoundError('Contract', id)
  if (Number(current.is_current) === 1) throw conflictError('The current contract cannot be deleted', 'Start a new contract instead')
  await repo.deleteContract(id, transaction)
  return { success: true }
}

export const hrisSupervisorsSaveUseCase = async (
  employeeId: number,
  input: { line_manager_id?: number | null; partner_id?: number | null },
  userId: number | undefined,
  repo: Pick<Repo, 'getBasics' | 'activeEmployeeExists' | 'setSupervisors'>,
  transaction: Transaction,
) => {
  if (!(await repo.getBasics(employeeId, transaction))) throw notFoundError('Employee', employeeId)
  for (const [label, id] of [['Line manager', input.line_manager_id], ['Partner', input.partner_id]] as const) {
    if (!id) continue
    if (id === employeeId) throw badRequestError(`${label} cannot be the employee`, `${label} ${id}`)
    if (!(await repo.activeEmployeeExists(id, transaction))) throw badRequestError(`${label} not found or inactive`, `${label} ${id}`)
  }
  await repo.setSupervisors(employeeId, input, userId, transaction)
  return { success: true }
}

export const hrisEmploymentStartUseCase = async (
  employeeId: number,
  date: string,
  userId: number | undefined,
  repo: Pick<Repo, 'getBasics' | 'setEmploymentStart'>,
  transaction: Transaction,
) => {
  if (!(await repo.getBasics(employeeId, transaction))) throw notFoundError('Employee', employeeId)
  if (date > new Date().toISOString().slice(0, 10)) throw badRequestError('The start date of employment cannot be in the future', date)
  await repo.setEmploymentStart(employeeId, date, userId, transaction)
  return { success: true }
}
