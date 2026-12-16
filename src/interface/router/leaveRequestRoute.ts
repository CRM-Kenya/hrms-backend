import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { fromListFilter, ownerOfRecord } from '@/application/utils/middlewares/recordAccessGuard'
import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  getAllLeaveRequestController,
  getLeaveRequestController,
  getLeaveRequestCountsController,
  leaveRequestCreateController,
  leaveRequestEditController,
  leaveRequestListController,
} from '../controller/leaveRequestController'
import { leaveRequestEditSchema, leaveRequestSchema } from '../validation/leaveRequestSchema'
import upload from '@/application/utils/middlewares/multerMiddleware'
const uploads = upload.fields([{ name: 'files', maxCount: 10 }])

const routes = Router()
routes.get('/all', requireAccessTo({ self: true, supervisor: true, subject: fromListFilter, hr: true, modules: [MODULE.TIMESHEET_APPROVAL_PAGE] }), getAllLeaveRequestController)
routes.get('/status-counts', getLeaveRequestCountsController)
routes.get('/', requireAccessTo({ self: true, subject: fromListFilter, hr: true }), leaveRequestListController)
routes.get('/:id', requireAccessTo({ self: true, supervisor: true, subject: ownerOfRecord('leaveRequest'), hr: true }), getLeaveRequestController)
routes.post(
  '/',
  uploads,
  validation(leaveRequestSchema),
  leaveRequestCreateController,
)
routes.put(
  '/:id',
  requireAccessTo({ supervisor: true, subject: ownerOfRecord('leaveRequest'), hr: true }),
  uploads,
  validation(leaveRequestEditSchema),
  leaveRequestEditController,
)
export const leaveRequestRoute = routes
