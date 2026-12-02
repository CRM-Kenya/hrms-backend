import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'
import { MEmployeeDocumentType } from '@/infrastructure/orm/sqlize/models/MEmployeeDocumentType'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

const DOCUMENT_ATTRIBUTES = [
  'id',
  'employee_id',
  'document_type_id',
  'path',
  'file_name',
  'verification_status',
  'verified_by',
  'verified_at',
  'verification_remarks',
  'created_at',
  'created_by',
]

// assign_employee_attachment has no automatic timestamps in its model
const stamp = () => ({ updated_at: new Date() })

export const MySqlEmployeeDocumentRepository: mySqlEmployeeDocumentRepoPort<Transaction> = {
  listByEmployee: async (employeeId: number, where: WhereOptions, transaction: Transaction) => {
    return AssignEmployeeAttachment.findAll({
      attributes: DOCUMENT_ATTRIBUTES,
      where: { ...where, employee_id: employeeId, is_active: 1 },
      include: [
        {
          model: MEmployeeDocumentType,
          as: 'document_type',
          attributes: ['id', 'name', 'code', 'category', 'allow_multiple', 'is_mandatory'],
        },
        { model: Employee, as: 'verifier', attributes: ['id', 'employee_name'] },
      ],
      order: [['id', 'DESC']],
      transaction,
    })
  },

  getSingle: async (employeeId: number, id: number, transaction: Transaction) => {
    return AssignEmployeeAttachment.findOne({
      attributes: DOCUMENT_ATTRIBUTES,
      where: { id, employee_id: employeeId, is_active: 1 },
      transaction,
    })
  },

  create: async (data: Record<string, unknown>, transaction: Transaction) => {
    return AssignEmployeeAttachment.create(data, { transaction })
  },

  edit: async (employeeId: number, id: number, data: Record<string, unknown>, transaction: Transaction) => {
    await AssignEmployeeAttachment.update(
      { ...data, ...stamp() },
      { where: { id, employee_id: employeeId }, transaction },
    )
  },

  deactivateByType: async (
    employeeId: number,
    documentTypeId: number,
    updatedBy: number | undefined,
    transaction: Transaction,
  ) => {
    await AssignEmployeeAttachment.update(
      { is_active: 0, updated_by: updatedBy ?? null, ...stamp() },
      { where: { employee_id: employeeId, document_type_id: documentTypeId, is_active: 1 }, transaction },
    )
  },

  countActiveByType: async (
    employeeId: number,
    documentTypeId: number,
    transaction: Transaction,
    excludeId?: number,
  ) => {
    const where: WhereOptions = {
      employee_id: employeeId,
      document_type_id: documentTypeId,
      is_active: 1,
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    }
    return AssignEmployeeAttachment.count({ where, transaction })
  },
}
