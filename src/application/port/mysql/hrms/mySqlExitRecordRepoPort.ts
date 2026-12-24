import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import type { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import type { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import type { Template } from '@/infrastructure/orm/sqlize/models/Template'

type TPage = { offset: number; limit: number; search?: string }

/** Certificate of Service templates and records, exit history, re-instatement and bulk upload of exits */
export type mySqlExitRecordRepoPort<T> = {
  /** The employee with designation, department and line manager */
  findEmployee: (id: number, transaction: T) => Promise<Employee | null>
  findEmployeeByCode: (code: string, transaction: T) => Promise<Employee | null>
  findEmployeeNames: (ids: number[], transaction: T) => Promise<Employee[]>
  /** Switches the employee off (re-instatement writes a plain update on purpose, without hooks on the instance) */
  reinstateEmployee: (employeeId: number, actorId: number, transaction: T) => Promise<void>

  /** A certificate template with its body and the signatory */
  findCertificateTemplate: (templateId: number, certificateType: string, transaction: T) => Promise<HrLetterTemplate | null>
  listCertificateTemplates: (certificateType: string, page: TPage, transaction: T) => Promise<{ rows: HrLetterTemplate[]; count: number }>
  createTemplate: (data: Record<string, unknown>, transaction: T) => Promise<Template>
  createLetterTemplate: (data: Record<string, unknown>, transaction: T) => Promise<HrLetterTemplate>

  listCertificates: (certificateType: string, page: TPage & { status?: string }, transaction: T) => Promise<{ rows: HrGeneratedLetter[]; count: number }>
  findCertificate: (id: number, certificateType: string, transaction: T) => Promise<HrGeneratedLetter | null>
  createCertificate: (data: Record<string, unknown>, transaction: T) => Promise<HrGeneratedLetter>
  /** Points the exited request(s) of an employee at the certificate */
  linkCertificateToExitedRequests: (employeeId: number, letterId: number, transaction: T) => Promise<void>
  linkCertificateToRequest: (requestId: number, letterId: number, transaction: T) => Promise<void>
  findPolicyCertificateDetail: (policyId: number, transaction: T) => Promise<HrExitPolicyDetail | null>

  findLastExit: (employeeId: number, transaction: T) => Promise<ExitRequest | null>
  findActiveExitMode: (id: number, transaction: T) => Promise<MSeparationMaster | null>
  findExitMode: (id: number, transaction: T) => Promise<MSeparationMaster | null>
  listExitModes: (transaction: T) => Promise<MSeparationMaster[]>
  createChangeLog: (data: Record<string, unknown>, transaction: T) => Promise<ExitRequestChangeLog>
  listReinstated: (page: TPage, transaction: T) => Promise<{ rows: ExitRequest[]; count: number }>
  countOpenExitRequests: (employeeId: number, transaction: T) => Promise<number>
  createExitRequest: (data: Record<string, unknown>, transaction: T) => Promise<ExitRequest>
}
