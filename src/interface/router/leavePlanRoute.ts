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
routes.get('/', leavePlanListController)
routes.get('/:id', getLeavePlanController)
routes.post('/',uploads, leavePlanCreateController)
routes.put('/:id',uploads, leavePlanEditController)
export const leavePlanRoute = routes
