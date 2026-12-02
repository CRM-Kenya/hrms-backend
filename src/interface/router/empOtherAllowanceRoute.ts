import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { empOtherAllowanceSchema,empOtherAllowanceEditSchema } from '../validation/empOtherAllowanceSchema'
import {
    allowanceCreateController,
    allowanceEditController,
    allowanceListController,
    getSingleAllowanceController
} from '../controller/empOtherAllowanceController'

const routes = Router()
routes.get('/', allowanceListController)
routes.post('/', validation(empOtherAllowanceSchema), allowanceCreateController)
routes.get('/:id', getSingleAllowanceController)
routes.put('/:id', validation(empOtherAllowanceEditSchema), allowanceEditController)
export const empOtherAllowanceRoute = routes
