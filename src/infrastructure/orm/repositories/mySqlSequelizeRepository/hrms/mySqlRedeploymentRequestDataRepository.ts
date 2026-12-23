import { TMySqlRedeploymentRequestDataRepoPort } from '@/application/port/mysql/hrms/mySqlRedeploymentRequestDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MRedeploymentReason } from '@/infrastructure/orm/sqlize/models/MRedeploymentReason'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlRedeploymentRequestDataRepository: TMySqlRedeploymentRequestDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
  employeeRedeploymentRequest: EmployeeRedeploymentRequest,
  mJobRoles: MJobRoles,
  mOffices: MOffices,
  mRedeploymentReason: MRedeploymentReason,
  organization: Organization,
}
