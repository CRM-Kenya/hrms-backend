import type { HrWhistleblowingAction } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingAction'
import type { HrWhistleblowingHandler } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingHandler'
import type { HrWhistleblowingReport } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingReport'

export type TWbFilters = { page: number; pageSize: number; search?: string; status?: string; category?: string; priority?: string; organizationIds: number[] }
export type TWbEmployee = { id: number; code: string | null; employee_name: string; is_active: number; emp_doc_sponsor_id: number | null }

/** B306 Whistleblowing: confidential reports, their timeline and the designated case handlers */
export type mySqlWhistleblowingRepoPort<T> = {
  /** organizations whose reports the employee may work on (empty: not a designated handler) */
  handlerOrganizationIds: (employeeId: number, transaction: T) => Promise<number[]>
  handlerIdsOf: (organizationId: number | null, transaction: T) => Promise<number[]>
  handlerPage: (page: number, pageSize: number, transaction: T) => Promise<{ rows: HrWhistleblowingHandler[]; count: number }>
  findHandler: (id: number, transaction: T) => Promise<HrWhistleblowingHandler | null>
  findHandlerRow: (employeeId: number, organizationId: number, transaction: T) => Promise<HrWhistleblowingHandler | null>
  createHandler: (values: Partial<HrWhistleblowingHandler>, transaction: T) => Promise<HrWhistleblowingHandler>
  findEmployee: (id: number, transaction: T) => Promise<TWbEmployee | null>

  reportPage: (filters: TWbFilters, transaction: T) => Promise<{ rows: HrWhistleblowingReport[]; count: number }>
  statusTotals: (organizationIds: number[], transaction: T) => Promise<{ status: string; n: number }[]>
  findReport: (id: number, organizationIds: number[], transaction: T) => Promise<HrWhistleblowingReport | null>
  findReportByTracking: (hash: string, transaction: T) => Promise<HrWhistleblowingReport | null>
  reportsOfReporter: (employeeId: number, transaction: T) => Promise<HrWhistleblowingReport[]>
  createReport: (values: Partial<HrWhistleblowingReport>, transaction: T) => Promise<HrWhistleblowingReport>

  actionsOf: (reportId: number, onlyVisible: boolean, transaction: T) => Promise<HrWhistleblowingAction[]>
  findAction: (id: number, transaction: T) => Promise<HrWhistleblowingAction | null>
  createAction: (values: Partial<HrWhistleblowingAction>, transaction: T) => Promise<HrWhistleblowingAction>
}
