import { joi } from '@/infrastructure/helpers/validator'

export const assignAdminHrmsAccessCreateSchema = joi.object({
  employee_id: joi.number().integer().positive().required(),
  organization_id: joi.number().integer().positive().allow(null),
  roles_id: joi.number().integer().positive().required(),
})

export const assignAdminHrmsAccessEditSchema = joi.object({
  id: joi.number().required(),
  employee_id: joi.number().integer().positive().required(),
  organization_id: joi.number().integer().positive().allow(null),
  roles_id: joi.number().integer().positive().required(),
})

/** PUT /hrms/admin-access/admins/:employee_id (employee_id comes from the path) */
export const hrmsAdminSaveSchema = joi.object({
  employee_id: joi.number().integer().positive().required(),
  assignments: joi
    .array()
    .items(
      joi.object({
        organization_id: joi.number().integer().positive().required(),
        role_ids: joi.array().items(joi.number().integer().positive()).unique().required(),
      }),
    )
    .unique('organization_id')
    .required(),
})
