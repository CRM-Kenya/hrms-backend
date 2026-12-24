import { joi } from '@/infrastructure/helpers/validator'

const optionalId = joi.number().integer().positive().optional().allow(null)

const workflowStep = joi.object({
  approver_type: joi.string().valid('reporting_line', 'admin_role', 'employee').required(),
  reporting_line_type: joi.when('approver_type', {
    is: 'reporting_line',
    then: joi.string().valid('line_manager', 'hod', 'partner', 'director', 'ceo').required(),
    otherwise: joi.string().optional().allow(null, ''),
  }),
  department_id: optionalId,
  designation_id: optionalId,
  job_role_id: optionalId,
  employee_id: joi.when('approver_type', {
    is: 'employee',
    then: joi.number().integer().positive().required(),
    otherwise: optionalId,
  }),
  is_optional: joi.number().valid(0, 1).optional(),
})

const workflowFields = {
  /** the organization of a new record (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
  name: joi.string().trim().max(150).required(),
  steps: joi.array().items(workflowStep).min(1).max(10).required(),
  comment_required: joi.number().valid(0, 1).optional(),
  auto_reroute_enabled: joi.number().valid(0, 1).optional(),
  maker_checker_enabled: joi.number().valid(0, 1).optional(),
  is_active: joi.number().valid(0, 1).optional(),
}

export const workflowCreateSchema = joi.object(workflowFields)

export const workflowEditSchema = joi.object({
  id: joi.number().required(),
  ...workflowFields,
})
