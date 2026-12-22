import { Transaction } from 'sequelize'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { HrCompanyFolder } from '@/infrastructure/orm/sqlize/models/HrCompanyFolder'
import { HrCompanyDocument } from '@/infrastructure/orm/sqlize/models/HrCompanyDocument'
import { Op } from 'sequelize'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { visibleOrganizationIds } from '@/application/useCase/hrms/performanceOrganization'

/** folder the files are stored in (uploads/<folder>/<folder id>/...) */
export const COMPANY_DOCUMENT_FOLDER = 'company-documents'

type TDoc = HrCompanyDocument & { updated_at?: Date; created_at?: Date }

const shapeDoc = (d: TDoc) => ({
  id: d.id,
  title: d.title,
  url: d.path,
  file_name: d.file_name,
  file_size: d.file_size,
  updated_at: d.updated_at ?? d.created_at ?? null,
})

/** The folders of the person's organizations (an employee's own, an HR admin's assigned ones) and the shared ones, with their documents */
export const companyFoldersUseCase = async (actorId: number, transaction: Transaction) => {
  const organizationIds = await visibleOrganizationIds(actorId)
  const folders = await HrCompanyFolder.findAll({
    where: { is_active: 1, [Op.or]: [{ organization_id: null }, ...(organizationIds.length ? [{ organization_id: organizationIds }] : [])] },
    include: [{ model: HrCompanyDocument, as: 'documents', where: { is_active: 1 }, required: false }],
    order: [
      ['sort_order', 'ASC'],
      ['id', 'ASC'],
      [{ model: HrCompanyDocument, as: 'documents' }, 'title', 'ASC'],
    ],
    transaction,
  })
  return folders.map((f) => ({
    id: f.id,
    key: String(f.id),
    name: f.name,
    description: f.description,
    organization_id: f.organization_id ?? null,
    documents: (f.documents ?? []).map((d) => shapeDoc(d as TDoc)),
  }))
}

const ensureFolder = async (id: number, transaction: Transaction) => {
  const folder = await HrCompanyFolder.findOne({ where: { id, is_active: 1 }, transaction })
  if (!folder) throw notFoundError('Folder', id)
  return folder
}

const ensureUniqueName = async (name: string, exceptId: number | null, organizationId: number | null, transaction: Transaction) => {
  const same = await HrCompanyFolder.findAll({ where: { is_active: 1, organization_id: organizationId }, attributes: ['id', 'name'], transaction })
  if (same.some((f) => f.id !== exceptId && f.name.trim().toLowerCase() === name.trim().toLowerCase())) {
    throw conflictError('A folder with this name already exists')
  }
}

export const companyFolderSaveUseCase = async (
  id: number | null,
  input: { name: string; description?: string | null; organization_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  const name = input.name.trim()
  if (!name) throw badRequestError('Enter the folder name')
  const description = input.description?.trim() || null
  if (id) {
    const folder = await ensureFolder(id, transaction)
    await ensureUniqueName(name, id, folder.organization_id ?? null, transaction)
    await folder.update({ name, description, updated_by: actorId }, { transaction })
    return { id }
  }
  const organizationId = chooseOrganization(input.organization_id)
  await ensureUniqueName(name, null, organizationId, transaction)
  const last = await HrCompanyFolder.max<number, HrCompanyFolder>('sort_order', { where: { is_active: 1 }, transaction })
  const created = await HrCompanyFolder.create({ name, description, organization_id: organizationId, sort_order: (Number(last) || 0) + 1, is_active: 1, created_by: actorId } as never, { transaction })
  return { id: created.id }
}

/** Removing a folder takes its documents with it */
export const companyFolderDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const folder = await ensureFolder(id, transaction)
  await HrCompanyDocument.update({ is_active: 0, updated_by: actorId } as never, { where: { folder_id: id, is_active: 1 }, transaction })
  await folder.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { success: true }
}

export const companyDocumentCreateUseCase = async (
  folderId: number,
  input: { title: string; path: string; file_name: string; file_size: number },
  actorId: number,
  transaction: Transaction,
) => {
  await ensureFolder(folderId, transaction)
  const title = input.title.trim()
  if (!title) throw badRequestError('Enter the document title')
  const created = await HrCompanyDocument.create(
    { folder_id: folderId, title, path: input.path, file_name: input.file_name, file_size: input.file_size, is_active: 1, created_by: actorId } as never,
    { transaction },
  )
  return { id: created.id }
}

export const companyDocumentRenameUseCase = async (id: number, title: string, actorId: number, transaction: Transaction) => {
  const doc = await HrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  await ensureFolder(doc.folder_id, transaction)
  if (!title.trim()) throw badRequestError('Enter the document title')
  await doc.update({ title: title.trim(), updated_by: actorId }, { transaction })
  return { success: true }
}

export const companyDocumentDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const doc = await HrCompanyDocument.findOne({ where: { id, is_active: 1 }, transaction })
  if (!doc) throw notFoundError('Document', id)
  await ensureFolder(doc.folder_id, transaction)
  await doc.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { success: true }
}
