import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  empWelfareDeductionSchema,
  empWelfareDeductionEditSchema,
} from '../validation/empWelfareDeductionSchema'
import {
  empWelfareDeductionCreateController,
  empWelfareDeductionEditController,
  empWelfareDeductionListController,
  getSingleEmpWelfareDeductionController,
} from '../controller/empWelfareDeductionController'

const routes = Router()
routes.get('/', empWelfareDeductionListController)
routes.post('/', validation(empWelfareDeductionSchema), empWelfareDeductionCreateController)
routes.get('/:id', getSingleEmpWelfareDeductionController)
routes.put('/:id', validation(empWelfareDeductionEditSchema), empWelfareDeductionEditController)
export const empWelfareDeductionRoute = routes
