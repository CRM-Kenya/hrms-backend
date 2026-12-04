import ExcelJS from 'exceljs'
import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlAuditLogRepoPort } from '@/application/port/mysql/hrms/mySqlAuditLogRepoPort'
import { HrAuditLog } from '@/infrastructure/orm/sqlize/models/HrAuditLog'
import { normalisePaging } from './employeeDirectoryUseCase'

export const AUDIT_EXPORT_LIMIT = 5000

export type TAuditLogQuery = {
  page?: number
  pageSize?: number
  /** Initiator or subject name / staff id */
  search?: string
  module?: string
  action?: string
  initiator_id?: number
  subject_employee_id?: number
  /** YYYY-MM-DD, whole days */
  from_date?: string
  to_date?: string
}

/** Date range filter covers the whole of both days */
export const buildAuditWhere = (
  query: TAuditLogQuery,
  searchIds: number[] | null,
): WhereOptions => {
  const and: WhereOptions[] = []
  if (query.module) and.push({ module: query.module })
  if (query.action) and.push({ action: query.action })
  if (query.initiator_id) and.push({ initiator_id: query.initiator_id })
  if (query.subject_employee_id)
    and.push({ subject_employee_id: query.subject_employee_id })
  if (query.from_date)
    and.push({ created_at: { [Op.gte]: `${query.from_date} 00:00:00` } })
  if (query.to_date)
    and.push({ created_at: { [Op.lte]: `${query.to_date} 23:59:59` } })
  if (searchIds)
    and.push({
      [Op.or]: [
        { initiator_id: { [Op.in]: searchIds.length ? searchIds : [0] } },
        { subject_employee_id: { [Op.in]: searchIds.length ? searchIds : [0] } },
      ],
    })
  return and.length ? { [Op.and]: and } : {}
}

const person = (employee?: HrAuditLog['initiator'] | null) =>
  employee
    ? {
        id: employee.id,
        code: employee.code,
        employee_name: employee.employee_name,
        profile_image: employee.profile_image ?? null,
        designation: employee.empDesignation?.name ?? null,
      }
    : null

/** Row shape of the Audit List screen */
export const toAuditRow = (log: HrAuditLog) => ({
  id: Number(log.id),
  initiator: person(log.initiator),
  action: log.action,
  module: log.module,
  description: log.description,
  subject: person(log.subject),
  details: log.details ?? null,
  ip_address: log.ip_address ?? null,
  created_at: log.createdAt ?? (log as unknown as { created_at: Date }).created_at,
})

const searchIdsOf = async (
  query: TAuditLogQuery,
  repo: mySqlAuditLogRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const text = query.search?.trim()
  return text ? repo.findEmployeeIds(text, transaction) : null
}

export const auditLogListUseCase = async (
  query: TAuditLogQuery,
  repo: mySqlAuditLogRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const paging = normalisePaging(query.page, query.pageSize)
  const { rows, count } = await repo.list(
    {
      where: buildAuditWhere(query, await searchIdsOf(query, repo, transaction)),
      offset: paging.offset,
      limit: paging.pageSize,
    },
    transaction,
  )
  return {
    count,
    page: paging.page,
    pageSize: paging.pageSize,
    rows: rows.map(toAuditRow),
  }
}

export const auditLogActionsUseCase = (
  repo: mySqlAuditLogRepoPort<Transaction>,
  transaction: Transaction,
) => repo.distinctActions(transaction)

export const auditLogExportUseCase = async (
  query: TAuditLogQuery,
  repo: mySqlAuditLogRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const { rows } = await repo.list(
    {
      where: buildAuditWhere(query, await searchIdsOf(query, repo, transaction)),
      offset: 0,
      limit: AUDIT_EXPORT_LIMIT,
    },
    transaction,
  )
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Audit')
  sheet.columns = [
    { header: 'Initiator', key: 'initiator', width: 28 },
    { header: 'Initiator ID', key: 'initiator_code', width: 14 },
    { header: 'Action', key: 'action', width: 34 },
    { header: 'Description', key: 'description', width: 50 },
    { header: 'Subject', key: 'subject', width: 28 },
    { header: 'Subject ID', key: 'subject_code', width: 14 },
    { header: 'Created Date', key: 'created_at', width: 22 },
  ]
  sheet.getRow(1).font = { bold: true }
  for (const log of rows) {
    const row = toAuditRow(log)
    sheet.addRow({
      initiator: row.initiator?.employee_name ?? '',
      initiator_code: row.initiator?.code ?? '',
      action: row.action,
      description: row.description ?? '',
      subject: row.subject?.employee_name ?? '',
      subject_code: row.subject?.code ?? '',
      created_at: row.created_at,
    })
  }
  return {
    fileName: 'audit-trail.xlsx',
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    row_count: rows.length,
  }
}
