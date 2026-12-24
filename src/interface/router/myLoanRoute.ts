import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import * as c from '../controller/hrms/myLoanController'
import * as s from '../validation/hrms/loanSchema'

// Self Service > My Loans (B201), mounted at /api/v1/hrms/my-loans for any signed-in employee: they only reach their own loans
export const myLoanRoute = Router()

myLoanRoute.get('/policies', c.myLoanPolicies)
myLoanRoute.get('/calculate', c.myLoanCalculate)
myLoanRoute.get('/guarantors', c.myLoanGuarantors)
myLoanRoute.get('/requests', c.myLoanList)
myLoanRoute.post('/requests', validation(s.myLoanApplySchema), c.myLoanApply)
myLoanRoute.get('/requests/:id', c.myLoanGet)
myLoanRoute.get('/requests/:id/schedule', c.myLoanSchedule)
myLoanRoute.get('/requests/:id/liquidation', c.myLoanLiquidationQuote)
myLoanRoute.get('/statement', c.myLoanStatement)
myLoanRoute.post('/requests/:id/cancel', c.myLoanCancel)
myLoanRoute.get('/requests/:id/offer', c.myLoanOffer)
myLoanRoute.post('/requests/:id/offer-response', validation(s.myLoanOfferResponseSchema), c.myLoanOfferResponse)
