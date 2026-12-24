import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import type { MRedeploymentReason } from '@/infrastructure/orm/sqlize/models/MRedeploymentReason'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the RedeploymentRequest use case reads and writes. */
export type TMySqlRedeploymentRequestDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  employeeRedeploymentRequest: typeof EmployeeRedeploymentRequest
  mJobRoles: typeof MJobRoles
  mOffices: typeof MOffices
  mRedeploymentReason: typeof MRedeploymentReason
  organization: typeof Organization
}
