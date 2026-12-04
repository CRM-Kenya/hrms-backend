import { AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript'

/**
 * B106 - HRMS Settings
 * Generic attachment table for new HR records (resignation letter, requisition documents, signed copies, clearance proof, announcement files). Follows the existing assign_*_attachment naming but is shared instead of one table per module.
 */
@Table({
  tableName: 'assign_hr_attachment',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class AssignHrAttachment extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Business table name */
  @Column({ type: DataType.STRING(50), allowNull: false })
  entity_type: string

  /** Record id */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  entity_id: number

  /** Stored file path */
  @Column({ type: DataType.TEXT, allowNull: false })
  path: string

  /** Original file name */
  @Column({ type: DataType.STRING(255), allowNull: true })
  file_name: string | null

  /** e.g. resignation_letter, proof, signed_copy */
  @Column({ type: DataType.STRING(50), allowNull: true })
  attachment_purpose: string | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null
}
