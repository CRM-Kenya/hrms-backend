import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { MCountries } from './MCountries'
import { CommonModelMasters } from '../commonModel'
import { Customer } from './Customer'
import { ContactDesignation } from './ContactDesignation'

@Table({
  tableName: 'customer_contact_details',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Customer_Contact_Details extends CommonModelMasters {
  @Column
  contact_name: string

  @ForeignKey(() => Customer)
  @Column
  customer_id: number

  @Column
  contact_id: number

  @Column
  department_name: string

  @ForeignKey(() => ContactDesignation)
  @Column
  designation_id: number

  @ForeignKey(() => MCountries)
  @Column
  cust_cont_country_id: number

  @Column
  tel_no: string

  @Column
  mob_no: string

  @Column
  fax: string

  @Column
  email_id: string

  @Column
  is_default: number

  @Column
  is_for_finance: number

  @Column
  is_for_gt_client: number

  @Column
  is_for_client_contact: number

  @Column
  is_for_project: number

  @BelongsTo(() => MCountries)
  public custContactCountry: MCountries

  @BelongsTo(() => Customer, 'customer_id')
  public customer: Customer

  @BelongsTo(() => ContactDesignation, {
    foreignKey: 'designation_id',
    as: 'designation',
  })
  public designation: ContactDesignation
}
