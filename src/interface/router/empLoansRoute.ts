import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
    loansCreateController,
    loansEditController,
    loansListController,
    getSingleLoansController
} from '../controller/empLoanController'
import { empLoansEditSchema, empLoansSchema } from '../validation/empLoansSchema'

const routes = Router()
routes.get('/', loansListController)
routes.post('/', validation(empLoansSchema), loansCreateController)
routes.get('/:id', getSingleLoansController)
routes.put('/:id', validation(empLoansEditSchema), loansEditController)
export const empLoansRoute = routes
