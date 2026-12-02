import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  HasOne,
  Table,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Group } from './Group'
import { Currency } from './Currency'
import { MCompanyType } from './MCompanyType'
import { MIndustryType } from './MIndustryType'
import { MCountries } from './MCountries'
import { Employee } from './Employee'
import { Customer_Contact_Details } from './Customer_Contact_Details'
import { DataTypes } from 'sequelize'
import { MCity } from './MCity'
import { SalesLead } from './SalesLead'
import { Project } from './Project'
import ReceiptDetail from './ReceiptDetail'
import { CustomerOnboarding } from './CustomerOnboarding'
import { CustomerServiceLine } from './CustomerServiceLine'

@Table({
  tableName: 'customers',
  schema: CRM_SCHEMA,
})
export class Customer extends CommonModel {
  @Column
  cust_cr_no: string

  @Column
  cust_cr_issue_date: Date

  @Column
  cust_code: string
  @Column
  customer_name: string
  @ForeignKey(() => Group)
  @Column
  cust_group_id: number
  @ForeignKey(() => Currency)
  @Column
  cust_curr_id: number
  @Column
  is_active: number
  @ForeignKey(() => Employee)
  @Column
  cust_client_rel_id: number
  @ForeignKey(() => Customer)
  @Column
  cust_client_rel_cust_id: number
  @ForeignKey(() => MCompanyType)
  @Column
  cust_comp_type_id: number
  @ForeignKey(() => MIndustryType)
  @Column
  cust_industry_id: number

  @Column
  cust_approved_by: string

  @Column
  block_customer: number

  @Column
  cust_block_reason: string

  @Column({
    type: DataTypes.TEXT,
    unique: true,
  })
  cust_email: string

  @Column
  cust_tel_number: string

  @Column
  cust_pobox: string

  @Column
  cust_website: string
  @ForeignKey(() => MCountries)
  @Column
  cust_country_id: number

  @ForeignKey(() => MCity)
  @Column
  cust_city_id: number

  @Column
  cust_address: string

  @Column
  cust_vd_ledger: string

  @Column
  cust_vd_vat_reg_no: string

  @Column
  year_end_month: string

  @Column(DataType.STRING(250))
  corporate_tax_rate: string

  @Column
  cust_recurring: string

  @Column({
    type: DataType.DECIMAL(10, 7),
    allowNull: true,
  })
  latitude: number

  @Column({
    type: DataType.DECIMAL(10, 7),
    allowNull: true,
  })
  longitude: number

  @BelongsTo(() => Group)
  public custGroup: Group
  @BelongsTo(() => Currency)
  public custCurrency: Currency
  @BelongsTo(() => MCompanyType)
  public custCompType: MCompanyType
  @BelongsTo(() => MIndustryType)
  public custIndType: MIndustryType
  @BelongsTo(() => MCountries)
  public custCountry: MCountries
  @BelongsTo(() => MCity)
  public custCity: MCity
  @BelongsTo(() => Employee, {
    foreignKey: 'cust_client_rel_id',
    as: 'clientRelation',
  })
  public clientRelation: Employee

  @BelongsTo(() => Customer, {
    foreignKey: 'cust_client_rel_cust_id',
    as: 'clientRelationCustomer',
  })
  public clientRelationCustomer: Customer

  @HasMany(() => Customer_Contact_Details)
  public contactDetails: Customer_Contact_Details[]

  @HasMany(() => SalesLead)
  public salesLeads: SalesLead[]

  @HasMany(() => Project)
  public projects: Project[]

  @HasMany(() => CustomerOnboarding, { foreignKey: 'customer_id' })
  public customerOnboardings: CustomerOnboarding[]

  @HasMany(() => CustomerServiceLine, { foreignKey: 'customer_id' })
  public customerServiceLines: CustomerServiceLine[]

  // @HasMany(() => SalesLead, {
  //   as: 'salesLeads',
  // })

  // public salesLeads: SalesLead

  // @HasMany(() => Invoice, {
  //   as: 'invoice',
  // })
  // public invoice: Invoice

  @HasMany(() => ReceiptDetail, { foreignKey: 'client_id' })
  public receiptDetails: ReceiptDetail[]
}
