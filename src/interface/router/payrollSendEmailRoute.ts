import { MODULE, requireAccessTo } from '@/application/utils/middlewares/requirePayrollAccess'
import { Router } from 'express'
import {
  bulkPayRollMailController,
  PayRollConformationMailController,
  payrollMailController,
} from '@/interface/controller/payrollMailController'

/** Payslip / payroll mails (`/send-email/*`); the other mails are served by crm-api */
const routes = Router()

routes.post('/payslip', requireAccessTo({ modules: [MODULE.PAYROLL] }), payrollMailController)
routes.post('/payslip-bulk', requireAccessTo({ modules: [MODULE.PAYROLL] }), bulkPayRollMailController)
routes.post('/payroll-conformation', requireAccessTo({ modules: [MODULE.PAYROLL] }), PayRollConformationMailController)

export const payrollSendEmailRoute = routes
