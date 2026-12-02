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
routes.get('/all', getAllLeaveRequestController)
routes.get('/status-counts', getLeaveRequestCountsController)
routes.get('/', leaveRequestListController)
routes.get('/:id', getLeaveRequestController)
routes.post(
  '/',
  uploads,
  validation(leaveRequestSchema),
  leaveRequestCreateController,
)
routes.put(
  '/:id',
  uploads,
  validation(leaveRequestEditSchema),
  leaveRequestEditController,
)
export const leaveRequestRoute = routes
