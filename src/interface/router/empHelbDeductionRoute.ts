import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empHelbDeductionSchema,
  empHelbDeductionEditSchema,
} from '../validation/empHelbDeductionSchema'
import {
  empHelbDeductionCreateController,
  empHelbDeductionEditController,
  empHelbDeductionListController,
  getSingleEmpHelbDeductionController,
} from '../controller/empHelbDeductionController'

const routes = Router()
routes.get('/', empHelbDeductionListController)
routes.post('/', validation(empHelbDeductionSchema), empHelbDeductionCreateController)
routes.get('/:id', getSingleEmpHelbDeductionController)
routes.put('/:id', validation(empHelbDeductionEditSchema), empHelbDeductionEditController)
export const empHelbDeductionRoute = routes
