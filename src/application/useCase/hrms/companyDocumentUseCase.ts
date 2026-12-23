import { Transaction } from 'sequelize'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import type { HrCompanyFolder } from '@/infrastructure/orm/sqlize/models/HrCompanyFolder'
import type { HrCompanyDocument } from '@/infrastructure/orm/sqlize/models/HrCompanyDocument'
import { mySqlCompanyDocumentDataRepository as companyDocumentData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCompanyDocumentDataRepository'
import { isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import dayjs from 'dayjs'
import { Op } from 'sequelize'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { visibleOrganizationIds } from '@/application/useCase/hrms/performanceOrganization'

/** folder the files are stored in (uploads/<folder>/<folder id>/...) */
export const COMPANY_DOCUMENT_FOLDER = 'company-documents'

type TDoc = HrCompanyDocument & { updated_at?: Date; created_at?: Date }

/** a document is due for review within this many days (or already late) */
const REVIEW_WINDOW_DAYS = 30

const shapeDoc = (d: TDoc, acknowledged: Set<number>) => ({
  id: d.id,
  title: d.title,
  url: d.path,
  file_name: d.file_name,
  file_size: d.file_size,
  updated_at: d.updated_at ?? d.created_at ?? null,
  requires_acknowledgement: Number(d.requires_acknowledgement) === 1,
  acknowledged: acknowledged.has(d.id),
  review_date: d.review_date ?? null,
  review_due: Boolean(d.review_date) && dayjs(d.review_date).diff(dayjs(), 'day') <= REVIEW_WINDOW_DAYS,
})

/**
 * The folders of the person's organizations (an employee's own, an HR admin's assigned ones) and the shared ones, with their
 * documents. A restricted folder is only for its departments / employees; an HR admin sees every folder of the organizations.
 */
export const companyFoldersUseCase = async (actorId: number, transaction: Transaction) => {
  const organizationIds = await visibleOrganizationIds(actorId)
  const hr = await isHrAdmin(actorId, transaction)
  const folders = await companyDocumentData.hrCompanyFolder.findAll({
    where: { is_active: 1, [Op.or]: [{ organization_id: null }, ...(organizationIds.length ? [{ organization_id: organizationIds }] : [])] },
    include: [{ model: companyDocumentData.hrCompanyDocument, as: 'documents', where: { is_active: 1 }, required: false }],
    order: [
      ['sort_order', 'ASC'],
      ['id', 'ASC'],
      [{ model: companyDocumentData.hrCompanyDocument, as: 'documents' }, 'title', 'ASC'],
    ],
    transaction,
  })
  const targets = await companyDocumentData.hrCompanyFolderTarget.findAll({ where: { folder_id: folders.map((f) => f.id) }, raw: true, transaction })
  const me = await companyDocumentData.employee.findByPk(actorId, { attributes: ['id', 'emp_department_id'], transaction })
  const mine = (folderId: number, visibility: string) => {
    const rows = targets.filter((t) => t.folder_id === folderId)
    if (visibility === 'departments') return rows.some((t) => t.target_type === 'department' && Number(t.target_id) === Number(me?.emp_department_id))
    return rows.some((t) => t.target_type === 'employee' && Number(t.target_id) === actorId)
  }
  const acks = await companyDocumentData.hrCompanyDocumentAck.findAll({ where: { employee_id: actorId }, attributes: ['document_id'], raw: true, transaction })
  const acknowledged = new Set(acks.map((a) => Number(a.document_id)))
  return folders
    .filter((f) => hr || f.visibility === 'everyone' || !f.visibility || mine(f.id, f.visibility))
    .map((f) => ({
      id: f.id,
      key: String(f.id),
      name: f.name,
      description: f.description,
      organization_id: f.organization_id ?? null,
      visibility: f.visibility ?? 'everyone',
      department_ids: targets.filter((t) => t.folder_id === f.id && t.target_type === 'department').map((t) => Number(t.target_id)),
      employee_ids: targets.filter((t) => t.folder_id === f.id && t.target_type === 'employee').map((t) => Number(t.target_id)),
      documents: (f.documents ?? []).map((d) => shapeDoc(d as TDoc, acknowledged)),
    }))
}

const ensureFolder = async (id: number, transaction: Transaction) => {
  const folder = await companyDocumentData.hrCompanyFolder.findOne({ where: { id, is_active: 1 }, transaction })
  if (!folder) throw notFoundError('Folder', id)
  return folder
}

const ensureUniqueName = async (name: string, exceptId: number | null, organizationId: number | null, transaction: Transaction) => {
  const same = await companyDocumentData.hrCompanyFolder.findAll({ where: { is_active: 1, organization_id: organizationId }, attributes: ['id', 'name'], transaction })
  if (same.some((f) => f.id !== exceptId && f.name.trim().toLowerCase() === name.trim().toLowerCase())) {
    throw conflictError('A folder with this name already exists')
  }
}

/** The departments / employees a restricted folder is for; a restricted folder needs at least one */
const saveTargets = async (
  folderId: number,
  input: { visibility?: 'everyone' | 'departments' | 'employees'; department_ids?: number[]; employee_ids?: number[] },
  transaction: Transaction,
) => {
  const rows =
    input.visibility === 'departments'
      ? (input.department_ids ?? []).map((id) => ({ folder_id: folderId, target_type: 'department' as const, target_id: id }))
      : input.visibility === 'employees'
        ? (input.employee_ids ?? []).map((id) => ({ folder_id: folderId, target_type: 'employee' as const, target_id: id }))
        : []
  if (input.visibility && input.visibility !== 'everyone' && !rows.length) {
    throw badRequestError(input.visibility === 'departments' ? 'Choose at least one department' : 'Choose at least one employee')
  }
  await companyDocumentData.hrCompanyFolderTarget.destroy({ where: { folder_id: folderId }, transaction })
  if (rows.length) await companyDocumentData.hrCompanyFolderTarget.bulkCreate(rows, { transaction })
}

export const companyFolderSaveUseCase = async (
  id: number | null,
  input: { name: string; description?: string | null; organization_id?: number | null; visibility?: 'everyone' | 'departments' | 'employees'; department_ids?: number[]; employee_ids?: number[] },
  actorId: number,
  transaction: Transaction,
) => {
  const name = input.name.trim()
  if (!name) throw badRequestError('Enter the folder name')
  const description = input.description?.trim() || null
  if (id) {
    const folder = await ensureFolder(id, transaction)
    await ensureUniqueName(name, id, folder.organization_id ?? null, transaction)
    await folder.update({ name, description, ...(input.visibility ? { visibility: input.visibility } : {}), updated_by: actorId }, { transaction })
    if (input.visibility) await saveTargets(id, input, transaction)
    return { id }
  }
  const organizationId = chooseOrganization(input.organization_id)
  await ensureUniqueName(name, null, organizationId, transaction)
  const last = await companyDocumentData.hrCompanyFolder.max<number, HrCompanyFolder>('sort_order', { where: { is_active: 1 }, transaction })
  const created = await companyDocumentData.hrCompanyFolder.create({ name, description, organization_id: organizationId, visibility: input.visibility ?? 'everyone', sort_order: (Number(last) || 0) + 1, is_active: 1, created_by: actorId } as never, { transaction })
  if (input.visibility) await saveTargets(created.id, input, transaction)
  return { id: created.id }
}

/** Removing a folder takes its documents with it */
export const companyFolderDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const folder = await ensureFolder(id, transaction)
  await companyDocumentData.hrCompanyDocument.update({ is_active: 0, updated_by: actorId } as never, { where: { folder_id: id, is_active: 1 }, transaction })
  await folder.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { success: true }
}

export const companyDocumentCreateUseCase = async (
  folderId: number,
  input: { title: string; path: string; file_name: string; file_size: number; requires_acknowledgement?: boolean; review_date?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  await ensureFolder(folderId, transaction)
  const title = input.title.trim()
  if (!title) throw badRequestError('Enter the document title')
  const created = await companyDocumentData.hrCompanyDocument.create(
    { folder_id: folderId, title, path: input.path, file_name: input.file_name, file_size: input.file_size, requires_acknowledgement: input.requires_acknowledgement ? 1 : 0, review_date: input.review_date || null, is_active: 1, created_by: actorId } as never,
    { transaction },
  )
  return { id: created.id }
}

export const companyDocumentRenameUseCase = async (id: number, title: string, actorId: number, transaction: Transaction) => {
  const doc = await companyDocumentData.hrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  await ensureFolder(doc.folder_id, transaction)
  if (!title.trim()) throw badRequestError('Enter the document title')
  await doc.update({ title: title.trim(), updated_by: actorId }, { transaction })
  return { success: true }
}

export const companyDocumentDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const doc = await companyDocumentData.hrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  await ensureFolder(doc.folder_id, transaction)
  await doc.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { success: true }
}

/** The employee confirms they read a document (only one they can see and that asks for it) */
export const companyDocumentAcknowledgeUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const doc = await companyDocumentData.hrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  const visible = (await companyFoldersUseCase(actorId, transaction)).some((f) => f.id === doc.folder_id)
  if (!visible) throw notFoundError('Document', id)
  if (Number(doc.requires_acknowledgement) !== 1) throw badRequestError('This document does not need to be acknowledged')
  const existing = await companyDocumentData.hrCompanyDocumentAck.findOne({ where: { document_id: id, employee_id: actorId }, transaction })
  if (!existing) await companyDocumentData.hrCompanyDocumentAck.create({ document_id: id, employee_id: actorId } as never, { transaction })
  return { success: true }
}

/** HR: who of the folder's audience acknowledged the document and who did not */
export const companyDocumentAcknowledgementsUseCase = async (id: number, transaction: Transaction) => {
  const doc = await companyDocumentData.hrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  const folder = await ensureFolder(doc.folder_id, transaction)
  const targets = await companyDocumentData.hrCompanyFolderTarget.findAll({ where: { folder_id: folder.id }, raw: true, transaction })
  const where: Record<string, unknown> = { is_active: 1 }
  if (folder.organization_id) where['emp_doc_sponsor_id'] = folder.organization_id
  if (folder.visibility === 'departments') where['emp_department_id'] = targets.filter((t) => t.target_type === 'department').map((t) => t.target_id)
  if (folder.visibility === 'employees') where['id'] = targets.filter((t) => t.target_type === 'employee').map((t) => t.target_id)
  const audience = await companyDocumentData.employee.findAll({ where, attributes: ['id', 'code', 'employee_name'], order: [['employee_name', 'ASC']], transaction })
  const acks = await companyDocumentData.hrCompanyDocumentAck.findAll({ where: { document_id: id }, raw: true, transaction })
  const when = new Map(acks.map((a) => [Number(a.employee_id), a.acknowledged_at]))
  const rows = audience.map((e) => ({ employee_id: e.id, code: e.code, employee_name: e.employee_name, acknowledged: when.has(e.id), acknowledged_at: when.get(e.id) ?? null }))
  return { document_id: id, title: doc.title, total: rows.length, acknowledged: rows.filter((r) => r.acknowledged).length, rows }
}

/** HR: documents whose review date is within the next 30 days or already past */
export const companyDocumentsReviewDueUseCase = async (transaction: Transaction) => {
  const docs = await companyDocumentData.hrCompanyDocument.findAll({
    where: { is_active: 1, review_date: { [Op.lte]: dayjs().add(REVIEW_WINDOW_DAYS, 'day').format('YYYY-MM-DD') } },
    include: [{ model: companyDocumentData.hrCompanyFolder, as: 'folder', where: { is_active: 1 }, attributes: ['id', 'name'] }],
    order: [['review_date', 'ASC']],
    transaction,
  })
  return docs.map((d) => ({ id: d.id, title: d.title, folder: d.folder?.name ?? null, review_date: d.review_date, overdue: dayjs(d.review_date).isBefore(dayjs(), 'day') }))
}
