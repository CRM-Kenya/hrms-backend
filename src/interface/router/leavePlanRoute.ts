import { requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { fromListFilter, ownerOfRecord } from '@/application/utils/middlewares/recordAccessGuard'
import { Router } from 'express'
import {
  getLeavePlanController,
  getLeavePlanCountsController,
  leavePlanCreateController,
  leavePlanEditController,
  leavePlanListController,
} from '../controller/leavePlanController'
import upload from '@/application/utils/middlewares/multerMiddleware';
const uploads = upload.fields([
  { name: 'files', maxCount: 10 },
])

const routes = Router()
routes.get('/status-counts', getLeavePlanCountsController)
routes.get('/', requireAccessTo({ self: true, subject: fromListFilter, hr: true }), leavePlanListController)
routes.get('/:id', requireAccessTo({ self: true, supervisor: true, subject: ownerOfRecord('leavePlan'), hr: true }), getLeavePlanController)
routes.post('/',uploads, leavePlanCreateController)
routes.put('/:id',requireAccessTo({ supervisor: true, subject: ownerOfRecord('leavePlan'), hr: true }), uploads, leavePlanEditController)
export const leavePlanRoute = routes
