import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  PostApiV1HrmsMyTrainingNeedsBody,
  PostApiV1HrmsTrainingCpdBody,
  PostApiV1HrmsTrainingNeedsBody,
  PutApiV1HrmsTrainingCpdIdBody,
  PutApiV1HrmsTrainingNeedsIdBody,
} from '@/domain/types/models/api.schemas'
import type { EmployeeCpdAllocation } from '@/infrastructure/orm/sqlize/models/EmployeeCpdAllocation'
import type { TrainingNeed } from '@/infrastructure/orm/sqlize/models/TrainingNeed'
import { TCpdFilters, TTrainingNeedFilters } from '@/application/port/mysql/hrms/mySqlTrainingRepoPort'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { TTrainingDeps } from './trainingUseCase'

// B301 Training Management: CPD hours of the employees, and the training needs analysis. The design is PRELIMINARY.

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const num = (value: unknown) => Number(value) || 0

// ---------- CPD allocations ----------

const cpdOut = (row: EmployeeCpdAllocation) => {
  const required = num(row.required_hours)
  const earned = num(row.earned_hours)
  return {
    id: row.id,
    employee: row.employee ? { id: row.employee.id, code: row.employee.code ?? null, employee_name: row.employee.employee_name } : { id: row.employee_id, code: null, employee_name: '' },
    year: row.year,
    required_hours: required,
    earned_hours: earned,
    remaining_hours: round2(Math.max(required - earned, 0)),
    progress: required > 0 ? Math.min(Math.round((earned / required) * 100), 100) : null,
  }
}

/** after hours were credited, taken back or a programme was completed: the hours earned in the year are summed again from the completed trainings */
export const syncCpdUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, year: number, actorId: number, transaction: Transaction) => {
  const earned = round2((await trainingRepo.cpdParticipations(employeeId, year, transaction)).reduce((sum, p) => sum + p.hours, 0))
  const row = await trainingRepo.findCpdOf(employeeId, year, transaction)
  if (row) await row.update({ earned_hours: earned, updated_by: actorId }, { transaction })
  else if (earned > 0) await trainingRepo.createCpd({ employee_id: employeeId, year, required_hours: 0, earned_hours: earned, created_by: actorId }, transaction)
}

export const cpdListUseCase = async ({ trainingRepo }: TTrainingDeps, filters: Omit<TCpdFilters, 'year'> & { year?: number }, transaction: Transaction) => {
  const year = filters.year ?? dayjs().year()
  const { rows, count } = await trainingRepo.cpdPage({ ...filters, year }, transaction)
  return { year, count, rows: rows.map(cpdOut) }
}

export const cpdAllocateUseCase = async (deps: TTrainingDeps, input: PostApiV1HrmsTrainingCpdBody, actorId: number, transaction: Transaction) => {
  const { trainingRepo } = deps
  if (input.required_hours < 0 || input.required_hours > 999) throw badRequestError('CPD hours must be between 0 and 999')
  let ids = [...new Set((input.employee_ids ?? []).map(Number).filter(Boolean))]
  if (input.all_employees) ids = await trainingRepo.activeEmployeeIds(transaction)
  if (!ids.length) throw badRequestError('Choose the employees, or allocate to every employee')
  if (!input.all_employees && (await trainingRepo.employeesInScope(ids, transaction)).length !== ids.length) throw badRequestError('Some employees were not found in your organizations')
  let created = 0
  let updated = 0
  for (const employeeId of ids) {
    const row = await trainingRepo.findCpdOf(employeeId, input.year, transaction)
    if (row) {
      await row.update({ required_hours: input.required_hours, updated_by: actorId }, { transaction })
      updated += 1
    } else {
      const earned = round2((await trainingRepo.cpdParticipations(employeeId, input.year, transaction)).reduce((sum, p) => sum + p.hours, 0))
      await trainingRepo.createCpd({ employee_id: employeeId, year: input.year, required_hours: input.required_hours, earned_hours: earned, created_by: actorId }, transaction)
      created += 1
    }
  }
  return { created, updated }
}

export const cpdUpdateUseCase = async ({ trainingRepo }: TTrainingDeps, id: number, input: PutApiV1HrmsTrainingCpdIdBody, actorId: number, transaction: Transaction) => {
  const row = await trainingRepo.findCpd(id, transaction)
  if (!row) throw notFoundError('CPD allocation', id)
  if (input.required_hours < 0 || input.required_hours > 999) throw badRequestError('CPD hours must be between 0 and 999')
  await row.update({ required_hours: input.required_hours, updated_by: actorId }, { transaction })
  return cpdOut(row)
}

export const myCpdUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, year: number | undefined, transaction: Transaction) => {
  const y = year ?? dayjs().year()
  const row = await trainingRepo.findCpdOf(employeeId, y, transaction)
  const trainings = await trainingRepo.cpdParticipations(employeeId, y, transaction)
  const earned = round2(trainings.reduce((sum, t) => sum + t.hours, 0))
  const required = num(row?.required_hours)
  return {
    year: y,
    required_hours: required,
    earned_hours: earned,
    remaining_hours: round2(Math.max(required - earned, 0)),
    progress: required > 0 ? Math.min(Math.round((earned / required) * 100), 100) : null,
    trainings,
  }
}

// ---------- training needs ----------

const needOut = (n: TrainingNeed) => ({
  id: n.id,
  employee: n.employee ? { id: n.employee.id, code: n.employee.code ?? null, employee_name: n.employee.employee_name } : null,
  need_title: n.need_title,
  description: n.description,
  priority: n.priority,
  status: n.status,
  training_program_id: n.training_program_id ?? null,
  program: n.program ? { id: n.program.id, title: n.program.title, start_date: n.program.start_date, end_date: n.program.end_date, status: n.program.status } : null,
  created_at: n.get('created_at'),
})

export const needListUseCase = async ({ trainingRepo }: TTrainingDeps, filters: TTrainingNeedFilters, transaction: Transaction) => {
  const { rows, count } = await trainingRepo.needPage(filters, transaction)
  return { count, rows: rows.map(needOut) }
}

export const needCreateUseCase = async ({ trainingRepo }: TTrainingDeps, input: PostApiV1HrmsTrainingNeedsBody, actorId: number, transaction: Transaction) => {
  const employeeId = Number(input.employee_id)
  if ((await trainingRepo.employeesInScope([employeeId], transaction)).length !== 1) throw badRequestError('The employee was not found in your organizations')
  const row = await trainingRepo.createNeed(
    { employee_id: employeeId, need_title: input.need_title.trim(), description: input.description?.trim() || null, priority: input.priority ?? 'medium', status: 'open', is_active: 1, created_by: actorId },
    transaction,
  )
  return needOut((await trainingRepo.findNeed(row.id, transaction))!)
}

export const needUpdateUseCase = async ({ trainingRepo }: TTrainingDeps, id: number, input: PutApiV1HrmsTrainingNeedsIdBody, actorId: number, transaction: Transaction) => {
  const row = await trainingRepo.findNeed(id, transaction)
  if (!row) throw notFoundError('Training need', id)
  let status = (input.status as TrainingNeed['status'] | undefined) ?? row.status
  let programId = input.training_program_id === undefined ? row.training_program_id : input.training_program_id
  if (programId) {
    const program = await trainingRepo.findProgram(programId, transaction)
    if (!program) throw notFoundError('Training programme', programId)
    if (program.status === 'cancelled') throw conflictError('The programme is cancelled: it cannot answer the need')
    // the need is answered by a programme: it is planned (unless HR closes it)
    if (status === 'open') status = 'planned'
  } else {
    programId = null
    if (status === 'planned') status = 'open'
  }
  await row.update({ need_title: input.need_title.trim(), description: input.description?.trim() || null, priority: input.priority ?? row.priority, training_program_id: programId, status, updated_by: actorId }, { transaction })
  return needOut((await trainingRepo.findNeed(id, transaction))!)
}

export const needDeleteUseCase = async ({ trainingRepo }: TTrainingDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await trainingRepo.findNeed(id, transaction)
  if (!row) throw notFoundError('Training need', id)
  await row.update({ is_active: 2, updated_by: actorId } as never, { transaction })
  return { id }
}

export const myNeedListUseCase = async (deps: TTrainingDeps, employeeId: number, filters: { page: number; pageSize: number; status?: string }, transaction: Transaction) =>
  needListUseCase(deps, { ...filters, employeeId }, transaction)

export const myNeedCreateUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, input: PostApiV1HrmsMyTrainingNeedsBody, transaction: Transaction) => {
  const row = await trainingRepo.createNeed(
    { employee_id: employeeId, need_title: input.need_title.trim(), description: input.description?.trim() || null, priority: input.priority ?? 'medium', status: 'open', is_active: 1, created_by: employeeId },
    transaction,
  )
  return needOut((await trainingRepo.findNeed(row.id, transaction))!)
}
