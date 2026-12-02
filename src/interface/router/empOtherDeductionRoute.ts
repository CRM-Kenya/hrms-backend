import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { empOtherDeductionSchema,empOtherDeductionEditSchema } from '../validation/empOtherDeductionSchema'
import {
    deductionCreateController,
    deductionEditController,
    deductionListController,
    getSingleDeductionController,
    getSingleEmployeeLeavesController
} from '../controller/empOtherDeductionController'

const routes = Router()
routes.get('/', deductionListController)
routes.post('/', validation(empOtherDeductionSchema), deductionCreateController)
routes.get('/:id', getSingleDeductionController)
routes.get('/leaves/:emp_id', getSingleEmployeeLeavesController)
routes.put('/:id', validation(empOtherDeductionEditSchema), deductionEditController)
export const empOtherDeductionRoute = routes
