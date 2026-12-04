import { Router } from 'express'
import { apiDocs } from '@/infrastructure/webserver/express/apiDocs'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { errorResponse } from '@/infrastructure/helpers/response'
import { checkIdleTime } from '@/application/utils/middlewares/idleMiddleware'
import authorize from '@/application/utils/middlewares/authMiddleware'
import { leavePlanRoute } from '@/interface/router/leavePlanRoute'
import { leaveRequestRoute } from '@/interface/router/leaveRequestRoute'
import { empOtherDeductionRoute } from '@/interface/router/empOtherDeductionRoute'
import { empCsrDeductionRoute } from '@/interface/router/empCsrDeductionRoute'
import { empWelfareDeductionRoute } from '@/interface/router/empWelfareDeductionRoute'
import { empHelbDeductionRoute } from '@/interface/router/empHelbDeductionRoute'
import { empHfclDeductionRoute } from '@/interface/router/empHfclDeductionRoute'
import { empMhasibuSaccoDeductionRoute } from '@/interface/router/empMhasibuSaccoDeductionRoute'
import { empOtherAllowanceRoute } from '@/interface/router/empOtherAllowanceRoute'
import { empAdvanceRoute } from '@/interface/router/empAdvanceRoute'
import { empLoansRoute } from '@/interface/router/empLoansRoute'
import { empPayRollRoute } from '@/interface/router/empPayRollRoute'
import { payrollReportsRoute } from '@/interface/router/payrollReportsRoute'
import { empPayRollTimeSheetRoute } from '@/interface/router/empPayRollTimeSheetRoute'
import { settlementRoute } from '@/interface/router/empFinalSettlementRoute'
import { auditTrailMiddleware } from '@/application/services/audit/auditTrail'
import { hrmsRoute } from '@/interface/router/hrmsRoute'
import { hrmsMasterDropRoute, leaveCountsRoute, leaveRequestTypeRoute, leaveUploadsRoute } from '@/interface/router/leaveReferenceRoute'
import { employeeLeaveBalanceRoute } from '@/interface/router/employeeLeaveBalanceRoute'
import { payrollSendEmailRoute } from '@/interface/router/payrollSendEmailRoute'

/**
 * HRMS backend V1 routes (HRMS, leave, payroll).
 * Paths are identical to the ones exposed by crm-api before the split, so the frontend needs no changes:
 * crm-api forwards these paths to this service (see crm-api hrmsProxy).
 * */
export class V1Routes {
  protected basePath = '/v1'

  public path() {
    const router = Router()
    apiDocs(router)
    router.get(`${this.basePath}/health`, async (req, res) => {
      res.send({ status: 'Healthy' })
    })

    // HRIS > Audit: every successful change (POST / PUT / PATCH / DELETE) is stored in hr_audit_logs
    router.use(auditTrailMiddleware)

    router.use(`${this.basePath}/leave-plans`, checkIdleTime, authorize, leavePlanRoute)
    router.use(`${this.basePath}/leave-request`, checkIdleTime, authorize, leaveRequestRoute)
    router.use(`${this.basePath}/emp-other-deductions`, checkIdleTime, authorize, empOtherDeductionRoute)
    router.use(`${this.basePath}/emp-csr-deductions`, checkIdleTime, authorize, empCsrDeductionRoute)
    router.use(`${this.basePath}/emp-welfare-deductions`, checkIdleTime, authorize, empWelfareDeductionRoute)
    router.use(`${this.basePath}/emp-helb-deductions`, checkIdleTime, authorize, empHelbDeductionRoute)
    router.use(`${this.basePath}/emp-hfcl-deductions`, checkIdleTime, authorize, empHfclDeductionRoute)
    router.use(`${this.basePath}/emp-mhasibu-sacco-deductions`, checkIdleTime, authorize, empMhasibuSaccoDeductionRoute)
    router.use(`${this.basePath}/emp-other-allowance`, checkIdleTime, authorize, empOtherAllowanceRoute)
    router.use(`${this.basePath}/emp-advance`, checkIdleTime, authorize, empAdvanceRoute)
    router.use(`${this.basePath}/emp-loans`, checkIdleTime, authorize, empLoansRoute)
    router.use(`${this.basePath}/emp-payroll`, checkIdleTime, authorize, empPayRollRoute)
    router.use(`${this.basePath}/payroll-reports`, checkIdleTime, authorize, payrollReportsRoute)
    router.use(`${this.basePath}/emp-payroll-timesheet`, checkIdleTime, authorize, empPayRollTimeSheetRoute)
    router.use(`${this.basePath}/final-settlement`, checkIdleTime, authorize, settlementRoute)
    router.use(`${this.basePath}/hrms`, checkIdleTime, authorize, hrmsRoute)

    // /employee/:id/leave-balance* (employee screens, leave balance part is owned by HRMS)
    router.use(`${this.basePath}/employee`, checkIdleTime, authorize, employeeLeaveBalanceRoute)

    // leave request type master, leave attachments and dashboard leave totals (paths that crm-api forwards here)
    router.use(`${this.basePath}/master/leave-request-type`, checkIdleTime, authorize, leaveRequestTypeRoute)
    router.use(`${this.basePath}/master/drop`, checkIdleTime, authorize, hrmsMasterDropRoute)
    router.use(`${this.basePath}/uploads`, checkIdleTime, authorize, leaveUploadsRoute)
    router.use(`${this.basePath}/projects`, checkIdleTime, authorize, leaveCountsRoute)

    // payslip mails (/send-email/payslip, /payslip-bulk, /payroll-conformation)
    router.use(`${this.basePath}/send-email`, checkIdleTime, authorize, payrollSendEmailRoute)

    // Resource not found
    router.all('**', (req, res, next) => {
      const notFoundError = new HttpError({
        statusCode: StatusCodes.NOT_FOUND,
        message: { tag: `Resource not found: ${req.method} ${req.originalUrl}` },
      })
      errorResponse(notFoundError, req, res, next)
    })

    /**
     * Middleware to send response
     */
    router.use(errorResponse)

    return router
  }
}
