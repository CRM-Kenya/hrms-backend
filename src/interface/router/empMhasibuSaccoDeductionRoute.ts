import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empMhasibuSaccoDeductionSchema,
  empMhasibuSaccoDeductionEditSchema,
} from '../validation/empMhasibuSaccoDeductionSchema'
import {
  empMhasibuSaccoDeductionCreateController,
  empMhasibuSaccoDeductionEditController,
  empMhasibuSaccoDeductionListController,
  getSingleEmpMhasibuSaccoDeductionController,
} from '../controller/empMhasibuSaccoDeductionController'

const routes = Router()
routes.get('/', empMhasibuSaccoDeductionListController)
routes.post(
  '/',
  validation(empMhasibuSaccoDeductionSchema),
  empMhasibuSaccoDeductionCreateController,
)
routes.get('/:id', getSingleEmpMhasibuSaccoDeductionController)
routes.put(
  '/:id',
  validation(empMhasibuSaccoDeductionEditSchema),
  empMhasibuSaccoDeductionEditController,
)
export const empMhasibuSaccoDeductionRoute = routes
