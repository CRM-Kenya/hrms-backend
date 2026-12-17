import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { DcAppeal } from '@/infrastructure/orm/sqlize/models/DcAppeal'
import { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { DcCaseEmployee } from '@/infrastructure/orm/sqlize/models/DcCaseEmployee'
import { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'
import { addLog, caseSaveUseCase, TAttachment, TCaseInput } from './disciplinaryRecordUseCase'
import { getSetting } from './disciplinarySetupUseCase'
import { badRequestError, notFoundError } from './employeeCommon'

/* Self Service: everything here is limited to the signed-in employee */

export const myRecordsUseCase = async (employeeId: number) => {
  const [links, queries, sanctions, appeals, types, permissions, appealPolicy] = await Promise.all([
    DcCaseEmployee.findAll({ where: { employee_id: employeeId }, raw: true }),
    DcQuery.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']] }),
    DcSanction.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], raw: true }),
    DcAppeal.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']] }),
    DcSanctionType.findAll({ attributes: ['id', 'name'], raw: true }),
    getSetting('policy_permissions'),
    getSetting('policy_appeal'),
  ])
  // an employee named in a grievance or whistle must not see it: only once it is a disciplinary case.
  // The reporter always sees their own report
  const cases = await DcCase.findAll({
    where: { [Op.or]: [{ id: { [Op.in]: links.map((l) => l.case_id) }, case_type: 'case' }, { reported_by: employeeId }] },
    order: [['id', 'DESC']],
  })
  const comments = permissions.show_comments
    ? await DcCaseNote.findAll({
        where: { case_id: { [Op.in]: cases.map((c) => c.id) }, kind: 'comment', audience: 'everyone' },
        order: [['id', 'ASC']],
      })
    : []
  const sanctionName = (typeId: number) => types.find((t) => t.id === typeId)?.name ?? '-'
  const concern = (c: DcCase) => ({
    id: c.id,
    case_no: c.case_no,
    case_type: c.case_type,
    title: c.title,
    status: c.status,
    incident_date: c.incident_date,
    created_at: c.created_at,
  })
  return {
    cases: cases.map((c) => ({
      ...concern(c),
      role: c.reported_by === employeeId ? 'Reporter' : 'Involved',
      comments: comments.filter((n) => n.case_id === c.id).map((n) => ({ id: n.id, body: n.body, created_at: n.created_at })),
    })),
    queries: queries.map((q) => q.get({ plain: true })),
    sanctions: sanctions.map((s) => ({
      id: s.id,
      sanction: sanctionName(s.sanction_type_id),
      note: s.note,
      start_date: s.start_date,
      end_date: s.end_date,
      can_appeal:
        appealPolicy.allow_appeals &&
        !appeals.some((a) => a.sanction_id === s.id) &&
        dayjs().diff(dayjs(s.created_at), 'day') <= appealPolicy.window_days,
    })),
    appeals: appeals.map((a) => ({
      id: a.id,
      sanction: sanctionName(sanctions.find((s) => s.id === a.sanction_id)?.sanction_type_id ?? 0),
      status: a.status,
      decision_note: a.decision_note,
      created_at: a.created_at,
    })),
    appeal_window_days: appealPolicy.window_days,
  }
}

export const myConcernUseCase = async (
  input: TCaseInput & { report_as: 'grievance' | 'whistle' },
  employeeId: number,
  transaction: Transaction,
) =>
  caseSaveUseCase(
    null,
    {
      case_type: input.report_as,
      title: input.title,
      description: input.description,
      incident_date: input.incident_date,
      employee_ids: (input.employee_ids ?? []).filter((id) => id !== employeeId),
      attachments: input.attachments,
      is_anonymous: input.is_anonymous,
      severity: 1,
    },
    employeeId,
    transaction,
  )

export const myWithdrawUseCase = async (id: number, employeeId: number, transaction: Transaction) => {
  const record = await DcCase.findOne({ where: { id, reported_by: employeeId, case_type: 'grievance' }, transaction })
  if (!record) throw notFoundError('Grievance', id)
  if (record.status !== 'open') throw badRequestError('Only an open grievance can be withdrawn')
  await record.update({ status: 'closed', closed_at: new Date(), updated_by: employeeId }, { transaction })
  await addLog(id, 'Withdrawn by the reporter', record.is_anonymous ? 0 : employeeId, transaction)
  return { id }
}

export const myQueryRespondUseCase = async (
  id: number,
  input: { response: string; attachments?: TAttachment[] },
  employeeId: number,
  transaction: Transaction,
) => {
  const query = await DcQuery.findOne({ where: { id, employee_id: employeeId }, transaction })
  if (!query) throw notFoundError('Query', id)
  if (query.status !== 'sent') throw badRequestError('This query is no longer waiting for a response')
  await query.update(
    {
      status: 'responded',
      response: input.response.trim(),
      response_attachments: input.attachments ?? [],
      responded_at: new Date(),
      updated_by: employeeId,
    },
    { transaction },
  )
  if (query.case_id) await addLog(query.case_id, `Query ${query.reference} answered`, employeeId, transaction)
  return { id }
}

export const myAppealUseCase = async (
  input: { sanction_id: number; reason: string; attachments?: TAttachment[] },
  employeeId: number,
  transaction: Transaction,
) => {
  const sanction = await DcSanction.findOne({ where: { id: input.sanction_id, employee_id: employeeId }, transaction })
  if (!sanction) throw notFoundError('Sanction', input.sanction_id)
  const policy = await getSetting('policy_appeal', transaction)
  if (!policy.allow_appeals) throw badRequestError('Appeals are not open in your organisation')
  if (dayjs().diff(dayjs(sanction.created_at), 'day') > policy.window_days) throw badRequestError('The time to appeal has passed')
  if (await DcAppeal.count({ where: { sanction_id: sanction.id }, transaction })) throw badRequestError('You have already appealed this')
  await DcAppeal.create(
    {
      sanction_id: sanction.id,
      employee_id: employeeId,
      reason: input.reason.trim(),
      attachments: input.attachments ?? [],
      status: 'pending',
      created_by: employeeId,
    },
    { transaction },
  )
  await addLog(sanction.case_id, 'Appeal lodged', employeeId, transaction)
  return { id: sanction.id }
}
