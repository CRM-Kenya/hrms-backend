import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
    advanceCreateController,
    advanceEditController,
    advanceListController,
    getSingleAdvanceController
} from '../controller/empAdvanceController'
import { empAdvanceEditSchema, empAdvanceSchema } from '../validation/empAdvanceSchema'

const routes = Router()
routes.get('/', advanceListController)
routes.post('/', validation(empAdvanceSchema), advanceCreateController)
routes.get('/:id', getSingleAdvanceController)
routes.put('/:id', validation(empAdvanceEditSchema), advanceEditController)
export const empAdvanceRoute = routes
