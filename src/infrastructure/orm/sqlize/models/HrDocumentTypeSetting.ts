import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/**
 * HRIS > Employee Settings > Documents.
 * HRMS-owned settings of a document type (the type itself lives in the CRM table m_employee_document_type):
 * description, copies required, accepted formats, template file and expiry.
 */
@Table({
  tableName: 'hr_document_type_settings',
  timestamps: true,
  underscored: true,
})
export class HrDocumentTypeSetting extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false, unique: true })
  document_type_id: number

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  copies_required: number

  /** Comma separated, lower case, no dots: pdf,png,jpg */
  @Column({ type: DataType.STRING(100), allowNull: true })
  accepted_formats: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  expires: number

  /** Storage key of the optional template file employees can download */
  @Column({ type: DataType.STRING(500), allowNull: true })
  template_path: string | null
}
