import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
/** a record the screens own: a few fields are checked, the rest is kept as sent */
const record = (keys: Record<string, ReturnType<typeof joi.any>> = {}) => joi.object({ id: joi.any().strip(), ...keys }).unknown(true)
const title = joi.string().trim().min(1).max(500)
const cycleRef = joi.alternatives(joi.string().pattern(/^\d+$/), joi.number().integer().positive())

export const idSchema = joi.object({ id: id.required() })
export const kindIdSchema = joi.object({ id: id.required() })
export const listQuerySchema = joi.object({ cycle_id: id.optional(), employee_id: id.optional() })
export const keySchema = joi.object({ key: joi.string().pattern(/^[a-z0-9_]{1,60}$/).required(), value: joi.any().required() })

const idList = joi.array().items(id).max(2000)
/** who an appraisal cycle is for (see performanceParticipants.ts) */
export const participantsSchema = joi.object({
  mode: joi.string().valid('all', 'selected').required(),
  department_ids: idList.optional(),
  designation_ids: idList.optional(),
  group_ids: idList.optional(),
  employee_ids: idList.optional(),
  excluded_employee_ids: idList.optional(),
  joined_before: joi.string().allow(null, '').max(10).optional(),
  /** preview only: the organization of the cycle */
  organization_id: id.allow(null).optional(),
})

export const cycleSchema = record({
  title: title.required(),
  start_date: joi.string().max(10).required(),
  end_date: joi.string().max(10).required(),
})
export const cyclePatchSchema = record()

export const objectiveRowsSchema = joi.object({ rows: joi.array().items(record({ title: title.required(), scope: joi.string().valid('employee', 'paygroup', 'jobrole', 'company', 'department').required(), owner: joi.string().max(100).required() })).min(1).max(2000).required() })
export const sharedCopySchema = joi.object({ id: id.required(), cycle_id: id.required() })
export const objectiveCopyToSchema = joi.object({ id: id.required(), to_scope: joi.string().valid('employee', 'department').required(), to_owner: joi.alternatives(joi.string().pattern(/^\d+$/), id).required() })
export const objectiveStatusSchema = joi.object({ id: id.required(), status: joi.string().valid('active', 'draft').required() })

export const backlogSchema = record({ title: title.required(), framework: joi.string().valid('BSC', 'OKR').required(), kind: joi.string().max(30).required() })
export const backlogPatchSchema = record({ active: joi.boolean().optional() })

export const achievementSchema = record({ cycle_id: cycleRef.required(), employee_id: cycleRef.required(), category: joi.string().allow('').max(200).optional() })
export const achievementStatusSchema = joi.object({ id: id.required(), status: joi.string().valid('Pending', 'Verified', 'Rejected').required() })

export const pipSchema = record({ cycle_id: cycleRef.required(), employee_id: cycleRef.required(), reason: joi.string().trim().min(1).max(500).required(), start_date: joi.string().max(10).required(), end_date: joi.string().max(10).required() })
export const pipStatusSchema = joi.object({ id: id.required(), status: joi.string().valid('Active', 'Completed', 'Cancelled').required() })

export const reviewSchema = record({ cycle_id: cycleRef.required(), employee_id: cycleRef.required(), period: joi.string().trim().min(1).max(200).required() })
export const reviewPatchSchema = joi.object({ id: id.required(), status: joi.string().valid('Not started', 'In progress', 'Completed').optional(), score: joi.number().min(0).max(1000).allow(null).optional(), reviewer: joi.string().allow('').max(200).optional() })

export const scoreRowsSchema = joi.object({
  rows: joi.array().items(record({ objective: title.required(), score: joi.number().min(0).max(100000).required() })).min(1).max(2000).required(),
})

export const bulkLogSchema = joi.object({ action_type: joi.string().trim().min(1).max(200).required(), errors: joi.array().items(joi.object().unknown(true)).max(2000).required() })

export const myObjectivesSchema = joi.object({
  state: joi.string().valid('draft', 'pending').default('draft'),
  items: joi.array().items(record({ cycle_id: cycleRef.required(), title: title.required(), perspective: joi.string().allow('').max(200).optional() })).min(1).max(100).required(),
})
export const myObjectivePatchSchema = joi.object({ id: id.required() }).unknown(true)
export const submitSchema = joi.object({ cycle_id: id.required() })
export const duplicateSchema = joi.object({ from_cycle_id: id.required(), to_cycle_id: id.required() })
export const requestStatusSchema = joi.object({ id: joi.string().pattern(/^\d+-\d+$/).required(), status: joi.string().valid('PENDING', 'APPROVED', 'DECLINED').required() })

export const myAchievementSchema = record({
  cycle_id: cycleRef.required(),
  title: title.required(),
  direction: joi.string().valid('given', 'received').required(),
  employee_id: cycleRef.optional(),
})

export const appraisalSubmitSchema = joi.object({ cycle_id: id.required() })
export const teamRatingSchema = joi.object({ id: id.required(), rating: joi.number().integer().min(1).max(5).required(), comment: joi.string().trim().allow('').max(1000).optional() })
export const appraisalCompleteSchema = joi.object({ id: id.required(), comment: joi.string().trim().allow('').max(2000).optional(), potential: joi.number().integer().min(1).max(5).optional() })
export const potentialSchema = joi.object({ id: id.required(), potential: joi.number().integer().min(1).max(5).required() })
export const rerouteSchema = joi.object({ id: id.required(), reviewer_id: id.required() })
export const nominationSchema = joi.object({ cycle_id: id.required(), evaluator_id: id.required() })
export const evaluationCreateSchema = joi.object({ cycle_id: id.required(), kind: joi.string().valid('peer', 'upward').required(), employee_id: id.required(), evaluator_id: id.required() })
export const evaluationCompleteSchema = joi.object({ id: id.required(), rating: joi.number().integer().min(1).max(5).required(), comment: joi.string().trim().allow('').max(2000).optional() })
export const reviewTaskSchema = joi.object({ id: id.required(), score: joi.number().min(0).max(100000).required() })
export const cycleQuerySchema = joi.object({ cycle_id: id.optional() })
export const nineBoxQuerySchema = joi.object({ cycle_id: id.required() })
export const decisionSchema = joi.object({ id: id.required(), action: joi.string().valid('approve', 'return').required(), comment: joi.string().trim().allow('').max(2000).optional(), recommendation_id: joi.string().max(60).optional() })
export const rejectSchema = joi.object({ id: id.required(), comment: joi.string().trim().min(1).max(2000).required() })

export const reportSchema = joi.object({ cycle_id: id.required() })

/** B302: the moderation committee outcome of a completed appraisal, and the employee attestation */
export const calibrateSchema = joi.object({
  id: id.required(),
  outcome: joi.string().valid('confirmed', 'adjusted').required(),
  final_score: joi.number().min(0).max(100000).when('outcome', { is: 'adjusted', then: joi.required(), otherwise: joi.forbidden() }),
  comment: joi.string().trim().min(1).max(2000).required(),
})
export const attestSchema = joi.object({ id: id.required(), response: joi.string().valid('agree', 'disagree').required(), comment: joi.string().trim().allow('').max(2000).optional() })
