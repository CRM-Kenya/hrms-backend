import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlDisciplinaryRecordDataRepository as disciplinaryRecordData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlDisciplinaryRecordDataRepository'
import type { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import type { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import type { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import { fillPlaceholders, peopleByIds, placeholderValues } from './disciplinaryShared'
import { nextCaseNumber } from './disciplinarySetupUseCase'
import { badRequestError, notFoundError } from './employeeCommon'

export type TAttachment = { name: string; path: string }
type TPaging = { page: number; pageSize: number; search?: string }
const pageOf = ({ page, pageSize }: TPaging) => ({ offset: (page - 1) * pageSize, limit: pageSize })

export const addLog = (case_id: number, body: string, actorId: number, transaction: Transaction) =>
  disciplinaryRecordData.dcCaseNote.create({ case_id, kind: 'log', audience: 'admins', body, created_by: actorId }, { transaction })

const findCase = async (id: number, transaction?: Transaction) => {
  const record = await disciplinaryRecordData.dcCase.findByPk(id, { transaction })
  if (!record) throw notFoundError('Case', id)
  return record
}

/* -------------------------------- dashboard --------------------------------- */

export const overviewUseCase = async (year: number) => {
  const [cases, queries, sanctions, types, meetings] = await Promise.all([
    disciplinaryRecordData.dcCase.findAll({ attributes: ['id', 'case_type', 'origin', 'severity', 'status', 'created_at'], raw: true }),
    disciplinaryRecordData.dcQuery.findAll({ attributes: ['id', 'case_id'], raw: true }),
    disciplinaryRecordData.dcSanction.findAll({ attributes: ['employee_id', 'sanction_type_id'], raw: true }),
    disciplinaryRecordData.dcSanctionType.findAll({ attributes: ['id', 'name'], where: { is_active: 1 }, raw: true }),
    disciplinaryRecordData.dcMeeting.findAll({ attributes: ['is_held'], raw: true }),
  ])
  const monthly = (type: string) =>
    Array.from({ length: 12 }, (_, month) =>
      cases.filter((c) => c.case_type === type && dayjs(c.created_at).year() === year && dayjs(c.created_at).month() === month).length,
    )
  const disciplinary = cases.filter((c) => c.case_type !== 'whistle')
  return {
    year,
    totals: {
      cases: disciplinary.length,
      sanctioned_employees: new Set(sanctions.map((s) => s.employee_id)).size,
      whistles: cases.filter((c) => c.case_type === 'whistle' || c.origin === 'whistle').length,
    },
    monthly: { grievance: monthly('grievance'), case: monthly('case') },
    queries: { from_case: queries.filter((q) => q.case_id).length, manual: queries.filter((q) => !q.case_id).length },
    levels: [1, 2].map((level) => disciplinary.filter((c) => c.severity === level).length),
    meetings: { planned: meetings.length, held: meetings.filter((m) => m.is_held).length },
    progress: { created: disciplinary.length, closed: disciplinary.filter((c) => c.status !== 'open').length },
    sanctions: types.map((t) => ({ name: t.name, count: sanctions.filter((s) => s.sanction_type_id === t.id).length })),
  }
}

/* ----------------------------------- cases ---------------------------------- */

export const caseListUseCase = async (
  query: TPaging & { case_type?: string; status?: string; severity?: number; scope?: string },
) => {
  const and: WhereOptions[] = []
  if (query.case_type) and.push({ case_type: query.case_type })
  else and.push({ case_type: { [Op.ne]: 'whistle' } })
  if (query.status) and.push({ status: query.status })
  else and.push({ status: query.scope === 'history' ? { [Op.ne]: 'open' } : { [Op.ne]: 'archived' } })
  if (query.severity) and.push({ severity: query.severity })
  if (query.search) {
    const like = { [Op.like]: `%${query.search}%` }
    const matched = await disciplinaryRecordData.employee.findAll({ where: { [Op.or]: [{ employee_name: like }, { code: like }] }, attributes: ['id'], raw: true })
    const links = matched.length
      ? await disciplinaryRecordData.dcCaseEmployee.findAll({ where: { employee_id: { [Op.in]: matched.map((e) => e.id) } }, raw: true })
      : []
    and.push({ [Op.or]: [{ case_no: like }, { title: like }, { id: { [Op.in]: links.map((l) => l.case_id) } }] })
  }
  const { rows, count } = await disciplinaryRecordData.dcCase.findAndCountAll({ where: { [Op.and]: and }, order: [['id', 'DESC']], ...pageOf(query) })
  const links = await disciplinaryRecordData.dcCaseEmployee.findAll({ where: { case_id: { [Op.in]: rows.map((r) => r.id) } }, raw: true })
  const people = await peopleByIds([...rows.map((r) => r.reported_by), ...links.map((l) => l.employee_id)])
  return {
    count,
    rows: rows.map((r) => ({
      id: r.id,
      case_no: r.case_no,
      case_type: r.case_type,
      origin: r.origin,
      title: r.title,
      severity: r.severity,
      status: r.status,
      created_at: r.created_at,
      reported_by: r.is_anonymous ? null : people.get(r.reported_by) ?? null,
      is_anonymous: Boolean(r.is_anonymous),
      employees: links.filter((l) => l.case_id === r.id).map((l) => people.get(l.employee_id)).filter(Boolean),
    })),
  }
}

export const caseGetUseCase = async (id: number) => {
  const record = await findCase(id)
  const [links, notes, meetings, admins, queries, sanctions] = await Promise.all([
    disciplinaryRecordData.dcCaseEmployee.findAll({ where: { case_id: id }, raw: true }),
    disciplinaryRecordData.dcCaseNote.findAll({ where: { case_id: id }, order: [['id', 'ASC']] }),
    disciplinaryRecordData.dcMeeting.findAll({ where: { case_id: id }, order: [['meeting_at', 'ASC']] }),
    disciplinaryRecordData.dcAdmin.findAll({ where: { is_active: 1 }, raw: true }),
    disciplinaryRecordData.dcQuery.findAll({ where: { case_id: id }, attributes: ['id', 'reference', 'title', 'status', 'employee_id'], raw: true }),
    disciplinaryRecordData.dcSanction.findAll({ where: { case_id: id }, raw: true }),
  ])
  const people = await peopleByIds([
    record.reported_by,
    ...links.map((l) => l.employee_id),
    ...notes.map((n) => n.created_by),
    ...admins.map((a) => a.employee_id),
    ...queries.map((q) => q.employee_id),
    ...sanctions.map((s) => s.employee_id),
  ])
  const noteRow = (n: DcCaseNote) => ({
    id: n.id,
    body: n.body,
    audience: n.audience,
    attachments: n.attachments ?? [],
    created_at: n.created_at,
    by: people.get(n.created_by) ?? null,
  })
  // created_by / updated_by could name an anonymous reporter
  return {
    ...record.get({ plain: true }),
    created_by: undefined,
    updated_by: undefined,
    reported_by: record.is_anonymous ? null : people.get(record.reported_by) ?? null,
    is_anonymous: Boolean(record.is_anonymous),
    employees: links.map((l) => people.get(l.employee_id)).filter(Boolean),
    reviewers: admins.map((a) => people.get(a.employee_id)).filter(Boolean),
    comments: notes.filter((n) => n.kind === 'comment').map(noteRow),
    activity_log: notes.filter((n) => n.kind === 'log').map(noteRow),
    meetings,
    queries: queries.map((q) => ({ ...q, employee: people.get(q.employee_id) ?? null })),
    sanctions: sanctions.map((s) => ({ ...s, employee: people.get(s.employee_id) ?? null })),
  }
}

export type TCaseInput = {
  case_type?: 'case' | 'grievance' | 'whistle'
  offence_id?: number | null
  title?: string
  description: string
  incident_date: string
  incident_time?: string | null
  severity?: number
  employee_ids?: number[]
  send_to?: string[]
  attachments?: TAttachment[]
  is_anonymous?: boolean
}

export const caseSaveUseCase = async (id: number | null, input: TCaseInput, actorId: number, transaction: Transaction) => {
  if (dayjs(input.incident_date).isAfter(dayjs(), 'day')) throw badRequestError('The incident date cannot be in the future')
  let title = input.title?.trim()
  if (input.offence_id) {
    const offence = await disciplinaryRecordData.dcOffence.findByPk(input.offence_id, { transaction })
    if (!offence) throw notFoundError('Offence', input.offence_id)
    title = title || offence.name
  }
  if (!title) throw badRequestError('Say what this is about')
  const employeeIds = [...new Set(input.employee_ids ?? [])]
  const data = {
    offence_id: input.offence_id ?? null,
    title,
    description: input.description.trim(),
    incident_date: input.incident_date,
    incident_time: input.incident_time || null,
    severity: input.severity ?? 1,
    send_to: input.send_to ?? ['admins'],
    attachments: input.attachments ?? [],
  }
  let caseId = id
  if (caseId) {
    const record = await findCase(caseId, transaction)
    if (record.status !== 'open') throw badRequestError('Reopen the case before editing it')
    const sanctioned = await disciplinaryRecordData.dcSanction.findAll({ where: { case_id: caseId }, attributes: ['employee_id'], raw: true, transaction })
    if (sanctioned.some((s) => !employeeIds.includes(s.employee_id))) {
      throw badRequestError('A sanctioned employee cannot be removed from the case')
    }
    await record.update({ ...data, updated_by: actorId }, { transaction })
    await addLog(caseId, 'Case details updated', actorId, transaction)
  } else {
    const record = await disciplinaryRecordData.dcCase.create(
      {
        ...data,
        case_no: await nextCaseNumber(transaction),
        case_type: input.case_type ?? 'case',
        status: 'open',
        reported_by: actorId,
        is_anonymous: input.is_anonymous ? 1 : 0,
        created_by: input.is_anonymous ? null : actorId,
      },
      { transaction },
    )
    caseId = record.id
    // an anonymous report must not name the reporter in the activity log
    await addLog(caseId, `${record.case_type} logged`, input.is_anonymous ? 0 : actorId, transaction)
  }
  await disciplinaryRecordData.dcCaseEmployee.destroy({ where: { case_id: caseId }, transaction })
  await disciplinaryRecordData.dcCaseEmployee.bulkCreate(
    employeeIds.map((employee_id) => ({ case_id: caseId, employee_id, created_by: input.is_anonymous ? null : actorId })),
    { transaction },
  )
  return { id: caseId }
}

export type TCaseAction = 'escalate' | 'close' | 'reopen' | 'archive' | 'to_case'

export const caseActionUseCase = async (id: number, input: { action: TCaseAction; note?: string }, actorId: number, transaction: Transaction) => {
  const record = await findCase(id, transaction)
  const changes: Record<TCaseAction, () => Partial<DcCase> | null> = {
    escalate: () => (record.status === 'open' && record.severity === 1 ? { severity: 2 } : null),
    close: () => (record.status === 'open' ? { status: 'closed', closed_at: new Date() } : null),
    reopen: () => (record.status !== 'open' ? { status: 'open', closed_at: null } : null),
    archive: () => (record.status !== 'archived' ? { status: 'archived' } : null),
    to_case: () => (record.case_type !== 'case' && record.status === 'open' ? { case_type: 'case', origin: record.case_type } : null),
  }
  const change = changes[input.action]()
  if (!change) throw badRequestError('This action is not possible for the case in its current state')
  await record.update({ ...change, updated_by: actorId }, { transaction })
  const label = { escalate: 'Escalated to level II', close: 'Closed', reopen: 'Reopened', archive: 'Archived', to_case: 'Turned into a case' }
  await addLog(id, input.note?.trim() ? `${label[input.action]}: ${input.note.trim()}` : label[input.action], actorId, transaction)
  return { id }
}

export const caseCommentUseCase = async (
  id: number,
  input: { body: string; audience: 'everyone' | 'admins'; attachments?: TAttachment[] },
  actorId: number,
  transaction: Transaction,
) => {
  await findCase(id, transaction)
  await disciplinaryRecordData.dcCaseNote.create(
    { case_id: id, kind: 'comment', audience: input.audience, body: input.body.trim(), attachments: input.attachments ?? [], created_by: actorId },
    { transaction },
  )
  return { id }
}

export const meetingSaveUseCase = async (
  id: number,
  input: { meeting_id?: number; title?: string; meeting_at?: string; venue?: string | null; is_held?: boolean },
  actorId: number,
  transaction: Transaction,
) => {
  await findCase(id, transaction)
  if (input.meeting_id) {
    const meeting = await disciplinaryRecordData.dcMeeting.findOne({ where: { id: input.meeting_id, case_id: id }, transaction })
    if (!meeting) throw notFoundError('Meeting', input.meeting_id)
    await meeting.update({ is_held: input.is_held ? 1 : 0, updated_by: actorId }, { transaction })
    await addLog(id, `Meeting "${meeting.title}" marked as ${input.is_held ? 'held' : 'not held'}`, actorId, transaction)
  } else {
    if (!input.title || !input.meeting_at) throw badRequestError('Enter the meeting title and time')
    await disciplinaryRecordData.dcMeeting.create(
      { case_id: id, title: input.title.trim(), meeting_at: new Date(input.meeting_at), venue: input.venue?.trim() || null, created_by: actorId },
      { transaction },
    )
    await addLog(id, `Meeting "${input.title.trim()}" scheduled`, actorId, transaction)
  }
  return { id }
}

/* ---------------------------------- queries --------------------------------- */

export const queryListUseCase = async (query: TPaging & { status?: string }) => {
  const like = query.search ? { [Op.like]: `%${query.search}%` } : null
  const { rows, count } = await disciplinaryRecordData.dcQuery.findAndCountAll({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(like ? { [Op.or]: [{ reference: like }, { title: like }] } : {}),
    },
    order: [['id', 'DESC']],
    ...pageOf(query),
  })
  const people = await peopleByIds(rows.map((r) => r.employee_id))
  return { count, rows: rows.map((r) => ({ ...r.get({ plain: true }), employee: people.get(r.employee_id) ?? null })) }
}

export type TQueryInput = {
  title: string
  content: string
  respond_hours: number
  employee_ids: number[]
  case_id?: number | null
  personal_email?: boolean
  attachments?: TAttachment[]
}

/** One query per employee, with the placeholders filled in for that employee */
export const queryIssueUseCase = async (input: TQueryInput, actorId: number, transaction: Transaction) => {
  if (input.case_id) await findCase(input.case_id, transaction)
  let number = Number((await disciplinaryRecordData.dcQuery.max<number, DcQuery>('id', { transaction })) || 0)
  for (const employee_id of [...new Set(input.employee_ids)]) {
    const values = await placeholderValues(employee_id, actorId, transaction)
    if (!values) throw notFoundError('Employee', employee_id)
    number += 1
    const reference = `QRY${String(number).padStart(5, '0')}`
    const all = { ...values, 'Reference Number': reference, 'Offence Name': input.title }
    await disciplinaryRecordData.dcQuery.create(
      {
        reference,
        employee_id,
        case_id: input.case_id ?? null,
        title: input.title.trim(),
        content: fillPlaceholders(input.content, all),
        respond_hours: input.respond_hours,
        due_at: dayjs().add(input.respond_hours, 'hour').toDate(),
        personal_email: input.personal_email ? 1 : 0,
        attachments: input.attachments ?? [],
        status: 'sent',
        created_by: actorId,
      },
      { transaction },
    )
  }
  if (input.case_id) await addLog(input.case_id, `Query "${input.title.trim()}" issued`, actorId, transaction)
  return { issued: input.employee_ids.length }
}

export const queryCloseUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const query = await disciplinaryRecordData.dcQuery.findByPk(id, { transaction })
  if (!query) throw notFoundError('Query', id)
  if (query.status === 'closed') throw badRequestError('This query is already closed')
  await query.update({ status: 'closed', updated_by: actorId }, { transaction })
  return { id }
}

/* --------------------------------- sanctions -------------------------------- */

export const sanctionListUseCase = async (query: TPaging) => {
  let ids: number[] | null = null
  if (query.search) {
    const like = { [Op.like]: `%${query.search}%` }
    const matched = await disciplinaryRecordData.employee.findAll({ where: { [Op.or]: [{ employee_name: like }, { code: like }] }, attributes: ['id'], raw: true })
    ids = matched.map((e) => e.id)
  }
  const { rows, count } = await disciplinaryRecordData.dcSanction.findAndCountAll({
    where: ids ? { employee_id: { [Op.in]: ids } } : {},
    order: [['id', 'DESC']],
    ...pageOf(query),
  })
  const [people, types, cases] = await Promise.all([
    peopleByIds(rows.map((r) => r.employee_id)),
    disciplinaryRecordData.dcSanctionType.findAll({ attributes: ['id', 'name'], raw: true }),
    disciplinaryRecordData.dcCase.findAll({ where: { id: { [Op.in]: rows.map((r) => r.case_id) } }, attributes: ['id', 'case_no'], raw: true }),
  ])
  return {
    count,
    rows: rows.map((r) => ({
      ...r.get({ plain: true }),
      employee: people.get(r.employee_id) ?? null,
      sanction: types.find((t) => t.id === r.sanction_type_id)?.name ?? '-',
      case_no: cases.find((c) => c.id === r.case_id)?.case_no ?? '-',
    })),
  }
}

export type TSanctionRow = {
  case_no: string
  staff_id: string
  sanction_type: string
  start_date: string
  end_date?: string | null
  note?: string | null
}

/** Bulk upload: every row is checked first; nothing is saved when one row is wrong */
export const sanctionUploadUseCase = async (
  input: { affected_module?: string | null; rows: TSanctionRow[] },
  actorId: number,
  transaction: Transaction,
) => {
  const [cases, employees, types] = await Promise.all([
    disciplinaryRecordData.dcCase.findAll({ where: { case_no: { [Op.in]: input.rows.map((r) => r.case_no) } }, transaction }),
    disciplinaryRecordData.employee.findAll({ where: { code: { [Op.in]: input.rows.map((r) => r.staff_id) } }, attributes: ['id', 'code'], transaction }),
    disciplinaryRecordData.dcSanctionType.findAll({ where: { is_active: 1 }, transaction }),
  ])
  const links = await disciplinaryRecordData.dcCaseEmployee.findAll({ where: { case_id: { [Op.in]: cases.map((c) => c.id) } }, raw: true, transaction })
  const errors: string[] = []
  const records = input.rows.map((row, index) => {
    const found = cases.find((c) => c.case_no.toLowerCase() === row.case_no.trim().toLowerCase())
    const employee = employees.find((e) => e.code?.toLowerCase() === row.staff_id.trim().toLowerCase())
    const type = types.find((t) => t.name.toLowerCase() === row.sanction_type.trim().toLowerCase())
    const fail = (reason: string) => errors.push(`Row ${index + 1}: ${reason}`)
    if (!found) fail(`case ${row.case_no} not found`)
    if (!employee) fail(`staff id ${row.staff_id} not found`)
    if (!type) fail(`sanction type "${row.sanction_type}" not found`)
    if (found && employee && !links.some((l) => l.case_id === found.id && l.employee_id === employee.id)) {
      fail(`${row.staff_id} is not attached to case ${row.case_no}`)
    }
    if (row.end_date && row.end_date < row.start_date) fail('end date is before start date')
    return {
      case_id: found?.id,
      employee_id: employee?.id,
      sanction_type_id: type?.id,
      start_date: row.start_date,
      end_date: row.end_date || null,
      note: row.note?.trim() || null,
      affected_module: input.affected_module ?? null,
      created_by: actorId,
    }
  })
  if (errors.length) throw badRequestError(errors.slice(0, 10).join('; '))
  await disciplinaryRecordData.dcSanction.bulkCreate(records, { transaction })
  for (const caseId of new Set(records.map((r) => r.case_id as number))) {
    await addLog(caseId, 'Sanction recorded', actorId, transaction)
  }
  return { created: records.length }
}

/* ---------------------------------- appeals --------------------------------- */

export const appealListUseCase = async (query: TPaging & { status?: string }) => {
  const { rows, count } = await disciplinaryRecordData.dcAppeal.findAndCountAll({
    where: query.status ? { status: query.status } : {},
    order: [['id', 'DESC']],
    ...pageOf(query),
  })
  const sanctions = await disciplinaryRecordData.dcSanction.findAll({ where: { id: { [Op.in]: rows.map((r) => r.sanction_id) } }, raw: true })
  const [people, types] = await Promise.all([
    peopleByIds(rows.map((r) => r.employee_id)),
    disciplinaryRecordData.dcSanctionType.findAll({ attributes: ['id', 'name'], raw: true }),
  ])
  return {
    count,
    rows: rows.map((r) => {
      const sanction = sanctions.find((s) => s.id === r.sanction_id)
      return {
        ...r.get({ plain: true }),
        employee: people.get(r.employee_id) ?? null,
        sanction: types.find((t) => t.id === sanction?.sanction_type_id)?.name ?? '-',
        case_id: sanction?.case_id ?? null,
      }
    }),
  }
}

export const appealDecideUseCase = async (
  id: number,
  input: { status: 'upheld' | 'dismissed'; decision_note: string },
  actorId: number,
  transaction: Transaction,
) => {
  const appeal = await disciplinaryRecordData.dcAppeal.findByPk(id, { transaction })
  if (!appeal) throw notFoundError('Appeal', id)
  if (appeal.status !== 'pending') throw badRequestError('This appeal has already been decided')
  if (appeal.employee_id === actorId) throw badRequestError('You cannot decide your own appeal')
  await appeal.update(
    { status: input.status, decision_note: input.decision_note.trim(), decided_by: actorId, decided_at: new Date(), updated_by: actorId },
    { transaction },
  )
  const sanction = await disciplinaryRecordData.dcSanction.findByPk(appeal.sanction_id, { transaction })
  if (sanction) await addLog(sanction.case_id, `Appeal ${input.status}`, actorId, transaction)
  return { id }
}
