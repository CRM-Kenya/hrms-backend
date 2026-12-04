import { Transaction } from 'sequelize'
import { mySqlEmployeeGroupRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeGroupRepoPort'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

type Repo = mySqlEmployeeGroupRepoPort<Transaction>

type TGroupBody = {
  name?: string
  description?: string | null
  group_type?: string | null
  department_id?: number | null
  supervisor_id?: number | null
  group_leader_id?: number | null
  employee_ids?: number[]
  is_active?: number
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** The supervisor and the group leader are always members; ids are de-duplicated and must be active employees */
export const resolveGroupMembers = async (
  body: Pick<TGroupBody, 'employee_ids' | 'supervisor_id' | 'group_leader_id'>,
  repo: Pick<Repo, 'activeEmployeeIds'>,
  transaction: Transaction,
) => {
  const ids = new Set<number>((body.employee_ids ?? []).map(Number))
  for (const id of [body.supervisor_id, body.group_leader_id]) if (id) ids.add(Number(id))
  const wanted = [...ids]
  const active = new Set(await repo.activeEmployeeIds(wanted, transaction))
  const missing = wanted.filter((id) => !active.has(id))
  if (missing.length) {
    throw badRequestError('Some employees were not found or are not active', `Employee ids: ${missing.join(', ')}`)
  }
  return wanted
}

const checkDepartment = async (id: number | null | undefined, repo: Pick<Repo, 'departmentExists'>, transaction: Transaction) => {
  if (id && !(await repo.departmentExists(id, transaction))) throw badRequestError('Department not found', `Department ${id} not found`)
}

export const employeeGroupListUseCase = async (
  query: { search?: string; group_type?: string; page?: number; pageSize?: number },
  repo: Pick<Repo, 'list'>,
  transaction: Transaction,
) => {
  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.min(200, Math.max(1, Number(query.pageSize) || 50))
  const { rows, count } = await repo.list({ search: query.search?.trim() || undefined, group_type: query.group_type || undefined, page, pageSize }, transaction)
  return { count, page, pageSize, rows }
}

export const employeeGroupGetUseCase = async (id: number, repo: Pick<Repo, 'getSingle' | 'members'>, transaction: Transaction) => {
  const group = await repo.getSingle(id, transaction)
  if (!group) throw notFoundError('Employee group', id)
  return { ...group, members: await repo.members(id, transaction) }
}

export const employeeGroupCreateUseCase = async (
  input: TGroupBody & { name: string },
  userId: number | undefined,
  repo: Pick<Repo, 'create' | 'findByName' | 'activeEmployeeIds' | 'departmentExists'>,
  transaction: Transaction,
) => {
  const name = input.name.trim()
  if (await repo.findByName(name, transaction)) throw conflictError('A group with this name already exists', `Group "${name}" already exists`)
  await checkDepartment(input.department_id, repo, transaction)
  const members = await resolveGroupMembers(input, repo, transaction)
  const id = await repo.create(
    {
      name,
      description: text(input.description),
      group_type: text(input.group_type),
      department_id: input.department_id ?? null,
      supervisor_id: input.supervisor_id ?? null,
      group_leader_id: input.group_leader_id ?? null,
      is_active: input.is_active,
    },
    members,
    userId,
    transaction,
  )
  return { success: true, id }
}

export const employeeGroupEditUseCase = async (
  id: number,
  input: TGroupBody,
  userId: number | undefined,
  repo: Pick<Repo, 'getSingle' | 'edit' | 'findByName' | 'activeEmployeeIds' | 'departmentExists'>,
  transaction: Transaction,
) => {
  const current = await repo.getSingle(id, transaction)
  if (!current) throw notFoundError('Employee group', id)
  const data: Parameters<Repo['edit']>[1] = {}
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (await repo.findByName(name, transaction, id)) throw conflictError('A group with this name already exists', `Group "${name}" already exists`)
    data.name = name
  }
  if (input.description !== undefined) data.description = text(input.description)
  if (input.group_type !== undefined) data.group_type = text(input.group_type)
  if (input.department_id !== undefined) {
    await checkDepartment(input.department_id, repo, transaction)
    data.department_id = input.department_id
  }
  if (input.supervisor_id !== undefined) data.supervisor_id = input.supervisor_id
  if (input.group_leader_id !== undefined) data.group_leader_id = input.group_leader_id
  if (input.is_active !== undefined) data.is_active = input.is_active

  // members are replaced only when sent; a changed supervisor / leader is added to the members
  let members: number[] | undefined
  if (input.employee_ids !== undefined || input.supervisor_id || input.group_leader_id) {
    members = await resolveGroupMembers(
      {
        employee_ids: input.employee_ids ?? current.employee_ids,
        supervisor_id: input.supervisor_id ?? current.supervisor_id,
        group_leader_id: input.group_leader_id ?? current.group_leader_id,
      },
      repo,
      transaction,
    )
  }
  await repo.edit(id, data, members, userId, transaction)
  return { success: true }
}

export const employeeGroupDeleteUseCase = async (
  id: number,
  repo: Pick<Repo, 'getSingle' | 'delete' | 'usageCount'>,
  transaction: Transaction,
) => {
  if (!(await repo.getSingle(id, transaction))) throw notFoundError('Employee group', id)
  if (await repo.usageCount(id, transaction)) {
    throw conflictError('This group is used by announcements or surveys', `Group ${id} is used as an audience; deactivate it instead`)
  }
  await repo.delete(id, transaction)
  return { success: true }
}
