import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ServiceLineIncharge } from '@/infrastructure/orm/sqlize/models/ServiceLineIncharge'
import { DepartmentEmployees } from '@/infrastructure/orm/sqlize/models/DepartmentEmployees'

/**
 * Read-only reference to the CRM employee master (employee code and data are owned by crm-api).
 * HRMS only needs the few lookups below.
 */
export interface MySqlEmployeeRepoPort<T> {
  getEmployeeName: (id: number, transaction: T) => Promise<Employee | null>
  getEmployeeDepartmentHead: (department_id: number, transaction: T) => Promise<ServiceLineIncharge[]>
  getEmployeeDepartmentIncharge: (department_id: number, transaction: T) => Promise<DepartmentEmployees[]>
}
