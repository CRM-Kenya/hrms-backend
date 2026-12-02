import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  Table,
  ForeignKey,
  BelongsTo,
  HasOne,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { User } from './User' // Import the User model
import { MCity } from './MCity' // Import the MCity model
import { MCountries } from './MCountries' // Import the MCountries model
import { MState } from './MState' // Import the MState model
import { Organization_Bank_Details } from './Organization_Bank_Details'
import { OrganizationServiceLine } from './OrganizationServiceLine'

@Table({
  tableName: 'organization',
  schema: CRM_SCHEMA,
})
export class Organization extends CommonModel {
  @Column
  public name: string

  @Column
  org_logo: string

  @Column
  public short_name: string

  @Column
  public cr_no: string

  @Column
  public tin: string

  @Column
  public org_address: string

  @Column
  public org_office_no: string

  @Column
  public org_building_no: string

  @ForeignKey(() => MCountries)
  @Column
  org_country_id?: number

  @BelongsTo(() => MCountries)
  public org_country: MCountries

  @ForeignKey(() => MState)
  @Column
  public org_state_id: number

  @BelongsTo(() => MState)
  public org_state: MState

  @ForeignKey(() => MCity)
  @Column
  public org_city_id: number

  @BelongsTo(() => MCity)
  public org_city: MCity

  @Column
  public org_road_no: string

  @Column
  public org_block_no: string

  @Column
  public org_area: string

  @Column
  public org_pobox: string

  @Column
  public tel_no: string

  @Column
  public fax: string

  @Column
  public is_active: number

  @ForeignKey(() => User)
  @Column
  public created_by: number
  @BelongsTo(() => User, { foreignKey: 'created_by', as: 'created_by_user' })
  public created_by_user: User

  @ForeignKey(() => User)
  @Column
  public updated_by: number
  // @BelongsTo(()=>User, { foreignKey: 'updated_by', as: 'updated_by_user' })
  // public updated_by_user:User

  @HasOne(() => Organization_Bank_Details)
  public bank_details: Organization_Bank_Details

  @HasOne(() => OrganizationServiceLine)
  public orgServiceLine: OrganizationServiceLine
}
