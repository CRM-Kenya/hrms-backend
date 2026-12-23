import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { HrReportAudit } from '@/infrastructure/orm/sqlize/models/HrReportAudit'
import type { HrReportDashboard } from '@/infrastructure/orm/sqlize/models/HrReportDashboard'
import type { HrReportDefinition } from '@/infrastructure/orm/sqlize/models/HrReportDefinition'
import type { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'
import type { HrReportSetting } from '@/infrastructure/orm/sqlize/models/HrReportSetting'

/** The tables the ReportsAnalytics use case reads and writes. */
export type TMySqlReportsAnalyticsDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  hrReportAudit: typeof HrReportAudit
  hrReportDashboard: typeof HrReportDashboard
  hrReportDefinition: typeof HrReportDefinition
  hrReportSchedule: typeof HrReportSchedule
  hrReportSetting: typeof HrReportSetting
}
