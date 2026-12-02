import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empCsrDeductionSchema,
  empCsrDeductionEditSchema,
} from '../validation/empCsrDeductionSchema'
import {
  empCsrDeductionCreateController,
  empCsrDeductionEditController,
  empCsrDeductionListController,
  getSingleEmpCsrDeductionController,
} from '../controller/empCsrDeductionController'

const routes = Router()
routes.get('/', empCsrDeductionListController)
routes.post('/', validation(empCsrDeductionSchema), empCsrDeductionCreateController)
routes.get('/:id', getSingleEmpCsrDeductionController)
routes.put('/:id', validation(empCsrDeductionEditSchema), empCsrDeductionEditController)
export const empCsrDeductionRoute = routes
