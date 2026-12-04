import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  deleteLeaveAttachmentController,
  getLeavePlanFilesController,
  getLeaveReqFilesController,
  getTotalLeaveController,
  hrmsMasterDropController,
  leaveRequestTypeCreateController,
  leaveRequestTypeEditController,
  leaveRequestTypeGetController,
  leaveRequestTypeListController,
} from '@/interface/controller/leaveReferenceController'
import { leaveRequestTypeSchema } from '@/interface/validation/leaveRequestTypeSchema'

/** master/leave-request-type */
export const leaveRequestTypeRoute = Router()
leaveRequestTypeRoute.post('/', leaveRequestTypeCreateController)
leaveRequestTypeRoute.get('/', leaveRequestTypeListController)
leaveRequestTypeRoute.get('/:id', leaveRequestTypeGetController)
leaveRequestTypeRoute.put('/:id', validation(leaveRequestTypeSchema), leaveRequestTypeEditController)

/** uploads/leave-plans/:id, uploads/leave-request/:id */
export const leaveUploadsRoute = Router()
leaveUploadsRoute.get('/leave-plans/:leave_plan_id', getLeavePlanFilesController)
leaveUploadsRoute.get('/leave-request/:leave_request_id', getLeaveReqFilesController)
leaveUploadsRoute.delete('/delete/:id', deleteLeaveAttachmentController)

/** projects/total-leave-counts */
export const leaveCountsRoute = Router()
leaveCountsRoute.get('/total-leave-counts', getTotalLeaveController)

/** master/drop/:master (leave-status, leave-request-type) */
export const hrmsMasterDropRoute = Router()
hrmsMasterDropRoute.get('/:master', hrmsMasterDropController)
