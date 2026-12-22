import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({
  tableName: 'inventory_suppliers',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class InventorySupplier extends CommonModel {
  @Column
  supplier_name: string

  @Column
  is_active: number
}
