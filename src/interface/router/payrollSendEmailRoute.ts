import { Router } from 'express'
import {
  bulkPayRollMailController,
  PayRollConformationMailController,
  payrollMailController,
} from '@/interface/controller/payrollMailController'

/** Payslip / payroll mails (`/send-email/*`); the other mails are served by crm-api */
const routes = Router()

routes.post('/payslip', payrollMailController)
routes.post('/payslip-bulk', bulkPayRollMailController)
routes.post('/payroll-conformation', PayRollConformationMailController)

export const payrollSendEmailRoute = routes
