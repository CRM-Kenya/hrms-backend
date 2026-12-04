import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/**
 * B103 - System Control
 * Administrator-maintained lookup values and reference data (HRMS.xlsx Admin Module: "Lookup Values, Reference Data & Templates Management"). One table for small drop-down lists whose values were not supplied: title, identity type, degree, grade, group type, clearance type, contract type, employment status, redeployment scope, region.
 */
@Table({
  tableName: 'm_hr_lookup',
  timestamps: true,
  underscored: true,
})
export class MHrLookup extends CommonModel {
  /** List identifier, e.g. identity_type, degree, grade, group_type, clearance_type, contract_type, region */
  @Column({ type: DataType.STRING(50), allowNull: false })
  lookup_type: string

  /** Stable value stored in business tables */
  @Column({ type: DataType.STRING(50), allowNull: false })
  code: string

  /** Display label */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** Display order */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  sort_order: number

  /** 1 = seeded value that cannot be deleted */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_system: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
