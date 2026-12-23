import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  PostApiV1HrmsTrainingProgramsBody,
  PostApiV1HrmsTrainingProgramsIdParticipantsBody,
  PostApiV1HrmsTrainingProgramsIdStatusBody,
  PutApiV1HrmsTrainingParticipantsIdBody,
  PutApiV1HrmsTrainingProgramsIdBody,
} from '@/domain/types/models/api.schemas'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import type { TrainingParticipant } from '@/infrastructure/orm/sqlize/models/TrainingParticipant'
import type { TrainingProgram, TTrainingStatus } from '@/infrastructure/orm/sqlize/models/TrainingProgram'
import { mySqlTrainingRepoPort, TTrainingFilters } from '@/application/port/mysql/hrms/mySqlTrainingRepoPort'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { syncCpdUseCase } from './trainingCpdUseCase'

// B301 Training Management: the annual training calendar (programmes) and who attends them.
// The design in the database workbook is PRELIMINARY (the client has not confirmed the screens yet).

export type TTrainingDeps = { trainingRepo: mySqlTrainingRepoPort<Transaction> }

/** the next statuses of a programme (a completed or cancelled programme is closed) */
const NEXT_STATUS: Record<TTrainingStatus, TTrainingStatus[]> = {
  planned: ['open', 'cancelled'],
  open: ['planned', 'in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

/** the CPD year of a programme */
const yearOf = (p: Pick<TrainingProgram, 'calendar_year' | 'start_date'>) => p.calendar_year ?? dayjs(p.start_date).year()

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value))

const programOut = (p: TrainingProgram, participants = 0) => ({
  id: p.id,
  organization_id: p.organization_id ?? null,
  code: p.code,
  title: p.title,
  description: p.description,
  category: p.category,
  provider: p.provider,
  delivery_mode: p.delivery_mode,
  venue: p.venue,
  start_date: p.start_date,
  end_date: p.end_date,
  cpd_hours: num(p.cpd_hours),
  capacity: p.capacity ?? null,
  calendar_year: p.calendar_year ?? null,
  status: p.status,
  participant_count: participants,
})

type TCertificateRef = { id: number; code: string | null; status: string }

const participantOut = (row: TrainingParticipant, certificate?: TCertificateRef | null) => ({
  id: row.id,
  training_program_id: row.training_program_id,
  employee: row.employee ? { id: row.employee.id, code: row.employee.code ?? null, employee_name: row.employee.employee_name } : { id: row.employee_id, code: null, employee_name: '' },
  status: row.status,
  cpd_hours_awarded: num(row.cpd_hours_awarded),
  certificate_letter_id: row.certificate_letter_id ?? null,
  certificate: certificate ?? null,
})

const findProgram = async ({ trainingRepo }: TTrainingDeps, id: number, transaction: Transaction) => {
  const row = await trainingRepo.findProgram(id, transaction)
  if (!row) throw notFoundError('Training programme', id)
  return row
}

const liveCount = async ({ trainingRepo }: TTrainingDeps, id: number, transaction: Transaction) => (await trainingRepo.participantCounts([id], transaction)).get(id) ?? 0

export const trainingSummaryUseCase = async ({ trainingRepo }: TTrainingDeps, transaction: Transaction) => {
  const totals = await trainingRepo.statusTotals(transaction)
  const by = (status: string) => Number(totals.find((t) => t.status === status)?.n ?? 0)
  return { total: totals.reduce((sum, t) => sum + Number(t.n), 0), planned: by('planned'), open: by('open'), in_progress: by('in_progress'), completed: by('completed'), cancelled: by('cancelled') }
}

export const trainingProgramListUseCase = async ({ trainingRepo }: TTrainingDeps, filters: TTrainingFilters, transaction: Transaction) => {
  const { rows, count } = await trainingRepo.programPage(filters, transaction)
  const counts = await trainingRepo.participantCounts(rows.map((r) => r.id), transaction)
  return { count, rows: rows.map((r) => programOut(r, counts.get(r.id) ?? 0)) }
}

export const trainingProgramGetUseCase = async (deps: TTrainingDeps, id: number, transaction: Transaction) => {
  const program = await findProgram(deps, id, transaction)
  const participants = await deps.trainingRepo.participantsOf(id, transaction)
  const letters = await deps.trainingRepo.certificateLetters(participants.map((p) => p.certificate_letter_id).filter((v): v is number => Boolean(v)), transaction)
  const letterOf = new Map(letters.map((l) => [l.id, { id: l.id, code: l.code, status: l.status }]))
  return {
    ...programOut(program, participants.filter((p) => p.status !== 'withdrawn').length),
    participants: participants.map((p) => participantOut(p, p.certificate_letter_id ? letterOf.get(p.certificate_letter_id) : null)),
  }
}

const checkProgramInput = (input: PostApiV1HrmsTrainingProgramsBody | PutApiV1HrmsTrainingProgramsIdBody) => {
  if (dayjs(input.end_date).isBefore(dayjs(input.start_date))) throw badRequestError('The end date cannot be before the start date')
  if (input.capacity !== undefined && input.capacity !== null && input.capacity < 1) throw badRequestError('The capacity must be at least 1')
  if (input.cpd_hours !== undefined && input.cpd_hours !== null && input.cpd_hours < 0) throw badRequestError('CPD hours cannot be negative')
}

const programValues = (input: PostApiV1HrmsTrainingProgramsBody | PutApiV1HrmsTrainingProgramsIdBody) => ({
  title: input.title.trim(),
  description: input.description?.trim() || null,
  category: input.category?.trim() || null,
  provider: input.provider?.trim() || null,
  delivery_mode: input.delivery_mode ?? null,
  venue: input.venue?.trim() || null,
  start_date: input.start_date,
  end_date: input.end_date,
  cpd_hours: input.cpd_hours ?? null,
  capacity: input.capacity ?? null,
  calendar_year: input.calendar_year ?? dayjs(input.start_date).year(),
})

export const trainingProgramCreateUseCase = async (deps: TTrainingDeps, input: PostApiV1HrmsTrainingProgramsBody, actorId: number, transaction: Transaction) => {
  checkProgramInput(input)
  const values = programValues(input)
  if (await deps.trainingRepo.findProgramByTitle(values.title, values.calendar_year, null, transaction)) throw conflictError('A training programme with this title is already planned for that year')
  const row = await deps.trainingRepo.createProgram({ ...values, organization_id: chooseOrganization(input.organization_id), status: 'planned', is_active: 1, created_by: actorId }, transaction)
  await row.update({ code: `TRN-${values.calendar_year}-${String(row.id).padStart(4, '0')}` }, { transaction })
  return programOut(row, 0)
}

export const trainingProgramUpdateUseCase = async (deps: TTrainingDeps, id: number, input: PutApiV1HrmsTrainingProgramsIdBody, actorId: number, transaction: Transaction) => {
  const row = await findProgram(deps, id, transaction)
  if (row.status === 'completed' || row.status === 'cancelled') throw conflictError(`A ${row.status} programme cannot be changed`)
  checkProgramInput(input)
  const values = programValues(input)
  if (await deps.trainingRepo.findProgramByTitle(values.title, values.calendar_year, id, transaction)) throw conflictError('A training programme with this title is already planned for that year')
  const count = await liveCount(deps, id, transaction)
  if (values.capacity !== null && count > values.capacity) throw conflictError(`${count} participants are already nominated: the capacity cannot be lower`)
  await row.update({ ...values, updated_by: actorId }, { transaction })
  return programOut(row, count)
}

export const trainingProgramStatusUseCase = async (deps: TTrainingDeps, id: number, input: PostApiV1HrmsTrainingProgramsIdStatusBody, actorId: number, transaction: Transaction) => {
  const row = await findProgram(deps, id, transaction)
  const next = input.status as TTrainingStatus
  if (!NEXT_STATUS[row.status].includes(next)) throw conflictError(`A ${row.status.replace('_', ' ')} programme cannot become ${next.replace('_', ' ')}`)
  await row.update({ status: next, updated_by: actorId }, { transaction })
  let credited = 0
  if (next === 'completed') {
    // who took part is credited with the CPD hours of the programme
    for (const part of await deps.trainingRepo.participantsOf(id, transaction)) {
      if (part.status !== 'attended' && part.status !== 'completed') continue
      await part.update({ status: 'completed', cpd_hours_awarded: part.cpd_hours_awarded ?? row.cpd_hours ?? null, updated_by: actorId }, { transaction })
      await syncCpdUseCase(deps, part.employee_id, yearOf(row), actorId, transaction)
      credited += 1
    }
  }
  return { ...programOut(row, await liveCount(deps, id, transaction)), credited }
}

export const trainingProgramDeleteUseCase = async (deps: TTrainingDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await findProgram(deps, id, transaction)
  if ((await deps.trainingRepo.participantsOf(id, transaction)).length) throw conflictError('The programme has participants: cancel it instead')
  await row.update({ is_active: 2, updated_by: actorId } as never, { transaction })
  return { id }
}

export const trainingParticipantsAddUseCase = async (deps: TTrainingDeps, programId: number, input: PostApiV1HrmsTrainingProgramsIdParticipantsBody, actorId: number, transaction: Transaction) => {
  const program = await findProgram(deps, programId, transaction)
  if (program.status === 'completed' || program.status === 'cancelled') throw conflictError(`Employees cannot be nominated to a ${program.status} programme`)
  const ids = [...new Set((input.employee_ids ?? []).map(Number).filter(Boolean))]
  if (!ids.length) throw badRequestError('Choose at least one employee')
  const found = await deps.trainingRepo.employeesInScope(ids, transaction)
  if (found.length !== ids.length) throw badRequestError('Some employees were not found in your organizations')
  const already = new Set(await deps.trainingRepo.participantEmployeeIds(programId, ids, transaction))
  const fresh = ids.filter((id) => !already.has(id))
  const count = await liveCount(deps, programId, transaction)
  if (program.capacity !== null && count + fresh.length > program.capacity) throw conflictError(`Only ${Math.max(program.capacity - count, 0)} places are left in this programme`)
  await deps.trainingRepo.createParticipants(fresh.map((employee_id) => ({ training_program_id: programId, employee_id, status: 'nominated' as const, created_by: actorId })), transaction)
  return { added: fresh.length, skipped: already.size }
}

const findParticipant = async (deps: TTrainingDeps, id: number, transaction: Transaction) => {
  const row = await deps.trainingRepo.findParticipant(id, transaction)
  if (!row) throw notFoundError('Participant', id)
  const program = await findProgram(deps, row.training_program_id, transaction)
  return { row, program }
}

export const trainingParticipantUpdateUseCase = async (deps: TTrainingDeps, id: number, input: PutApiV1HrmsTrainingParticipantsIdBody, actorId: number, transaction: Transaction) => {
  const { row, program } = await findParticipant(deps, id, transaction)
  if (program.status === 'cancelled') throw conflictError('The programme is cancelled')
  if (input.cpd_hours_awarded !== undefined && input.cpd_hours_awarded !== null && (input.cpd_hours_awarded < 0 || input.cpd_hours_awarded > 999)) throw badRequestError('CPD hours must be between 0 and 999')
  const status = input.status as TrainingParticipant['status']
  const credit = status === 'completed' ? input.cpd_hours_awarded ?? row.cpd_hours_awarded ?? program.cpd_hours ?? null : input.cpd_hours_awarded ?? row.cpd_hours_awarded ?? null
  await row.update({ status, cpd_hours_awarded: status === 'absent' || status === 'withdrawn' ? null : credit, updated_by: actorId }, { transaction })
  // the hours earned in the year follow the completed trainings
  await syncCpdUseCase(deps, row.employee_id, yearOf(program), actorId, transaction)
  return participantOut(row)
}

export const trainingParticipantRemoveUseCase = async (deps: TTrainingDeps, id: number, actorId: number, transaction: Transaction) => {
  const { row, program } = await findParticipant(deps, id, transaction)
  if (row.status === 'nominated' || row.status === 'enrolled') {
    await row.destroy({ transaction })
    return { id, removed: true }
  }
  await row.update({ status: 'withdrawn', cpd_hours_awarded: null, updated_by: actorId }, { transaction })
  await syncCpdUseCase(deps, row.employee_id, yearOf(program), actorId, transaction)
  return { id, removed: false }
}

export const trainingEmployeesUseCase = async ({ trainingRepo }: TTrainingDeps, search: string, transaction: Transaction) =>
  (await trainingRepo.searchEmployees(search, transaction)).map((e) => ({ id: e.id, code: e.code ?? null, employee_name: e.employee_name }))
