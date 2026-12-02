import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { CommonModel } from '@/infrastructure/orm/sqlize/commonModel'
import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { Salutation } from '@/infrastructure/configs/constants/enums'
import { MClientCategory } from './MClientCategory'
import { MIndustryType } from './MIndustryType'
import { MNationality } from './MNationality'
import { MCountries } from './MCountries'
import { MState } from './MState'
import { MCity } from './MCity'
import { ContactDesignation } from './ContactDesignation'

@Table({
  tableName: 'contacts',
  schema: CRM_SCHEMA,
})
export class Contact extends CommonModel {
  @ForeignKey(() => MNationality)
  @Column({ field: 'nationality_id' })
  public nationality_id?: number
  @Column
  public salutation: Salutation
  @Column
  public first_name: string
  @Column
  public middle_name?: string
  @Column
  public last_name?: string
  @ForeignKey(() => MCountries)
  @Column({ field: 'country_id' })
  public country_id?: number
  @Column
  public mobile_number?: string
  @Column
  public email?: string
  @Column
  public cd_company_name: string
  @ForeignKey(() => MClientCategory)
  @Column({ field: 'cd_client_category_id' })
  public cd_client_category_id: number
  @ForeignKey(() => MIndustryType)
  @Column({ field: 'cd_industry_id' })
  public cd_industry_id?: number
  @Column
  public cd_cr: number
  @Column
  public cd_cr_no?: string
  @Column
  public cd_cr_issue_date?: Date
  @Column
  public is_active?: number
  @Column
  public cd_department?: string
  @Column
  public cd_tel_number?: string
  @Column
  public cd_website?: string
  @Column
  public ad_address?: string
  @Column
  public ad_pobox?: string
  @Column
  public code: string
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
  @ForeignKey(() => MCountries)
  @Column({ field: 'ad_country_id' })
  public ad_country_id?: number
  @ForeignKey(() => MState)
  @Column({ field: 'ad_state_id' })
  public ad_state_id?: number
  @ForeignKey(() => MCity)
  @Column({ field: 'ad_city_id' })
  public ad_city_id?: number
  @Column({ field: 'designation_id' })
  public designation_id?: number
  @BelongsTo(() => MClientCategory)
  public clientCategory: MClientCategory
  @BelongsTo(() => MIndustryType)
  public industryType: MIndustryType
  @BelongsTo(() => MNationality)
  public nationality: MNationality
  @BelongsTo(() => MCountries)
  public country: MCountries
  public ad_country: MCountries
  @BelongsTo(() => MState)
  public state: MState
  @BelongsTo(() => MCity)
  public city: MCity
  @BelongsTo(() => ContactDesignation, {
    foreignKey: 'designation_id',
    as: 'designation',
  })
  public designation: ContactDesignation
}
