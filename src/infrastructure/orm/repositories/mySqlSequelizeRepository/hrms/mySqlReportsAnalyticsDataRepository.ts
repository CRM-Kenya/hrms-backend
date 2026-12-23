import { TMySqlReportsAnalyticsDataRepoPort } from '@/application/port/mysql/hrms/mySqlReportsAnalyticsDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { HrReportAudit } from '@/infrastructure/orm/sqlize/models/HrReportAudit'
import { HrReportDashboard } from '@/infrastructure/orm/sqlize/models/HrReportDashboard'
import { HrReportDefinition } from '@/infrastructure/orm/sqlize/models/HrReportDefinition'
import { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'
import { HrReportSetting } from '@/infrastructure/orm/sqlize/models/HrReportSetting'

export const mySqlReportsAnalyticsDataRepository: TMySqlReportsAnalyticsDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  hrReportAudit: HrReportAudit,
  hrReportDashboard: HrReportDashboard,
  hrReportDefinition: HrReportDefinition,
  hrReportSchedule: HrReportSchedule,
  hrReportSetting: HrReportSetting,
}
