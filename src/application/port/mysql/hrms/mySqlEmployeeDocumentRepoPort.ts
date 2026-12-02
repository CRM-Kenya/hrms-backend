import { WhereOptions } from 'sequelize'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'

export type mySqlEmployeeDocumentRepoPort<T> = {
  /** Active documents of the employee with their document type and verifier */
  listByEmployee: (employeeId: number, where: WhereOptions, transaction: T) => Promise<AssignEmployeeAttachment[]>
  /** Active document that belongs to the employee */
  getSingle: (employeeId: number, id: number, transaction: T) => Promise<AssignEmployeeAttachment | null>
  create: (data: Record<string, unknown>, transaction: T) => Promise<AssignEmployeeAttachment>
  edit: (employeeId: number, id: number, data: Record<string, unknown>, transaction: T) => Promise<void>
  /** Deactivate the employee's active documents of a type (used when the type allows a single document) */
  deactivateByType: (
    employeeId: number,
    documentTypeId: number,
    updatedBy: number | undefined,
    transaction: T,
  ) => Promise<void>
  countActiveByType: (employeeId: number, documentTypeId: number, transaction: T, excludeId?: number) => Promise<number>
}
