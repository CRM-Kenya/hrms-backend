import { joi } from '@/infrastructure/helpers/validator'

/** POST /hrms/company-documents/folders and PUT /hrms/company-documents/folders/:id */
export const companyFolderSchema = joi.object({
  id: joi.number().optional(),
  name: joi.string().trim().min(1).max(150).required(),
  description: joi.string().trim().max(255).optional().allow('', null),
  /** the organization of a new folder (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
})

/** PUT /hrms/company-documents/documents/:id */
export const companyDocumentRenameSchema = joi.object({
  id: joi.number().required(),
  title: joi.string().trim().min(1).max(200).required(),
})
