import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empHfclDeductionSchema,
  empHfclDeductionEditSchema,
} from '../validation/empHfclDeductionSchema'
import {
  empHfclDeductionCreateController,
  empHfclDeductionEditController,
  empHfclDeductionListController,
  getSingleEmpHfclDeductionController,
} from '../controller/empHfclDeductionController'

const routes = Router()
routes.get('/', empHfclDeductionListController)
routes.post('/', validation(empHfclDeductionSchema), empHfclDeductionCreateController)
routes.get('/:id', getSingleEmpHfclDeductionController)
routes.put('/:id', validation(empHfclDeductionEditSchema), empHfclDeductionEditController)
export const empHfclDeductionRoute = routes
