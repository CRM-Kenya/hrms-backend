import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Table,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import {
  Contract_Type,
  Gender,
  Payment_Type,
} from '@/infrastructure/configs/constants/enums'
import { Designation } from './Designation'
import { Department } from './Department'
import { Organization } from './Organization'
import { FollowUpEmployees } from './FollowUpEmployees'
import { EmpAdvances } from './EmpAdvances'
import { Employee_Salary_Details } from './Employee_Salary_Details'
import { EmpLoans } from './EmpLoans'
import { EmpOtherDeductions } from './EmpOtherDeductions'
import { EmpCsrDeductions } from './EmpCsrDeductions'
import { EmpWelfareDeductions } from './EmpWelfareDeductions'
import { EmpHelbDeductions } from './EmpHelbDeductions'
import { EmpHfclDeductions } from './EmpHfclDeductions'
import { EmpMhasibuSaccoDeductions } from './EmpMhasibuSaccoDeductions'
import { EmployeeBankDetails } from './EmployeeBankDetails'
import { TimesheetProject } from './TimesheetProject'
import { EmpPayRoll } from './EmpPayRoll'
import { MNationality } from './MNationality'
import { EmpPayrollTimeSheet } from './EmpPayrollTimeSheet'
import { MJobRoles } from './MJobRoles'
import { MOffices } from './MOffices'
import { MSeparationMaster } from './MSeparationMaster'
import { Employee_Dependent_Details } from './Employee_Dependent_Details'
import { EmployeeEducationQualification } from './EmployeeEducationQualification'
import { EmployeeExperience } from './EmployeeExperience'
import { EmployeeCertification } from './EmployeeCertification'
import { AssignEmployeeAttachment } from './AssignEmployeeAttachment'
import { MCountries } from './MCountries'
import { MState } from './MState'
import { MPaygrade } from './MPaygrade'

@Table({
  tableName: 'employees',
  schema: CRM_SCHEMA,
})
export class Employee extends CommonModel {
  @Column
  employee_name: string

  @Column
  emp_join_date?: Date

  @ForeignKey(() => Designation)
  @Column
  emp_designation_id?: number

  @ForeignKey(() => Department)
  @Column
  emp_department_id?: number

  @Column
  emp_contract_type?: Contract_Type

  @Column(DataType.DATEONLY)
  contract_start_date?: string

  @Column(DataType.DATEONLY)
  contract_end_date?: string

  @Column
  emp_direct_supervisor_id?: number
  @ForeignKey(() => Employee)
  @Column
  emp_direct_supervisor_name_id?: number

  @Column
  emp_per_gender?: Gender

  @Column
  is_active?: number

  @Column({ defaultValue: 1 })
  is_timesheet?: number

  @ForeignKey(() => MJobRoles)
  @Column
  job_role_id: number

  @ForeignKey(() => MSeparationMaster)
  @Column
  separation_master_id?: number

  @ForeignKey(() => MNationality)
  @Column
  emp_per_nationality_id?: number

  @Column
  emp_per_dob?: Date

  @Column
  emp_per_spouse_name?: string

  @Column
  emp_no_children?: string

  @Column
  emp_comm_tel_number?: string

  @Column({
    type: DataType.TEXT,
    unique: {
      name: 'uniqueEmail',
      msg: 'Email address already in use!',
    },
    validate: {
      isEmail: true,
    },
  })
  emp_comm_personal_email?: string

  @Column({
    type: DataType.TEXT,
    unique: {
      name: 'uniqueEmail',
      msg: 'Email address already in use!',
    },
    validate: {
      isEmail: true,
    },
  })
  emp_comm_business_email?: string

  @Column
  emp_comm_home_address?: string

  @Column
  emp_qualification?: string

  @Column
  emp_payment_method?: Payment_Type

  @ForeignKey(() => Organization)
  @Column
  emp_doc_sponsor_id?: number

  @Column
  emp_emer_relation?: string

  @Column
  emp_emer_relation_name?: string

  @Column
  emp_emer_relation_contact_no?: string

  @Column
  emp_basic_salary?: string

  @Column
  final_settlement_date?: Date

  @Column({
    type: DataType.STRING,
    unique: {
      name: 'uniqueCode',
      msg: 'Code already in use!',
    },
  })
  code: string

  @Column
  profile_image: string

  @Column
  emp_gross_salary?: string
  name:string

  @Column
  kra_pin?: string

  @Column
  national_id?: string

  @Column
  shif?: string

  @Column
  pension_number?: string

  @Column
  mhasibu_sacco?: string

  @Column
  nssf?: string

  @Column
  is_disabled?: string

  @Column
  nearest_bus_stop?: string

  @Column
  nearest_land_mark?: string

  @ForeignKey(() => MOffices)
  @Column
  office_id?: number

  @BelongsTo(() => Employee, {
    foreignKey: 'emp_direct_supervisor_name_id',
    as: 'empSupervisorName',
  })
  public empSupervisorName: Employee
  @BelongsTo(() => Designation)
  public empDesignation: Designation

  @BelongsTo(() => MJobRoles)
  public employeeJobRoles: MJobRoles

  @BelongsTo(() => MNationality)
  public empNationality: MNationality

  @BelongsTo(() => Department)
  public empDepartment: Department
  @BelongsTo(() => Organization)
  public empOrganization: Organization
  @HasMany(() => FollowUpEmployees)
  followups!: FollowUpEmployees[]

  @HasMany(() => EmpAdvances)
  empAdvances!: EmpAdvances[]

  @HasMany(() => Employee_Salary_Details)
  salaryDetails!: Employee_Salary_Details[]

  @HasMany(() => EmployeeBankDetails)
  bankDetails!: EmployeeBankDetails[]

  @HasMany(() => EmpLoans)
  empLoans!: EmpLoans[]

  @HasMany(() => EmpOtherDeductions)
  otherDeductions!: EmpOtherDeductions[]

  @HasMany(() => EmpCsrDeductions, { foreignKey: 'employee_id' })
  csrDeductions!: EmpCsrDeductions[]

  @HasMany(() => EmpWelfareDeductions, { foreignKey: 'employee_id' })
  welfareDeductions!: EmpWelfareDeductions[]

  @HasMany(() => EmpHelbDeductions, { foreignKey: 'employee_id' })
  helbDeductions!: EmpHelbDeductions[]

  @HasMany(() => EmpHfclDeductions, { foreignKey: 'employee_id' })
  hfclDeductions!: EmpHfclDeductions[]

  @HasMany(() => EmpMhasibuSaccoDeductions, { foreignKey: 'employee_id' })
  mhasibuSaccoDeductions!: EmpMhasibuSaccoDeductions[]

  @HasMany(() => EmpPayRoll)
  empPayRoll!: EmpPayRoll[]

  @HasMany(() => EmpPayrollTimeSheet)
  empTimeSheet!: EmpPayrollTimeSheet[]

  @HasMany(() => TimesheetProject, { foreignKey: 'employee_id' })
  timesheetProject!: TimesheetProject[]

  @HasMany(() => Employee_Dependent_Details, { foreignKey: 'employee_id' })
  dependentDetails!: Employee_Dependent_Details[]

  @HasMany(() => EmployeeEducationQualification, { foreignKey: 'employee_id' })
  educationQualifications!: EmployeeEducationQualification[]

  @HasMany(() => EmployeeExperience, { foreignKey: 'employee_id' })
  experiences!: EmployeeExperience[]

  @HasMany(() => EmployeeCertification, { foreignKey: 'employee_id' })
  certifications!: EmployeeCertification[]

  @HasMany(() => AssignEmployeeAttachment, { foreignKey: 'employee_id' })
  attachments!: AssignEmployeeAttachment[]

  @BelongsTo(() => MOffices)
  public office: MOffices

  @BelongsTo(() => MSeparationMaster)
  public separationMaster: MSeparationMaster

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Place Of Birth */
  @Column({ type: DataType.STRING(100), allowNull: true })
  place_of_birth: string | null

  /** Marital Status */
  @Column({ type: DataType.ENUM('single', 'married', 'divorced', 'widowed', 'separated'), allowNull: true })
  marital_status: 'single' | 'married' | 'divorced' | 'widowed' | 'separated' | null

  /** Mother's Maiden Name */
  @Column({ type: DataType.STRING(100), allowNull: true })
  mother_maiden_name: string | null

  /** Spouse's Phone Number */
  @Column({ type: DataType.STRING(20), allowNull: true })
  spouse_phone_number: string | null

  /** Blood Group (app enum `Blood_Group`) */
  @Column({ type: DataType.STRING(5), allowNull: true })
  blood_group: string | null

  /** Identity Type (National ID, Passport ... list pending clarification) */
  @Column({ type: DataType.STRING(30), allowNull: true })
  identity_type: string | null

  /** Identity Number */
  @Column({ type: DataType.STRING(50), allowNull: true })
  identity_number: string | null

  /** Resident Status */
  @Column({ type: DataType.ENUM('resident', 'non_resident'), allowNull: true })
  resident_status: 'resident' | 'non_resident' | null

  /** Person With Disability (Yes/No) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_person_with_disability: number

  /** Disability ID (when Person With Disability = Yes) */
  @Column({ type: DataType.STRING(50), allowNull: true })
  disability_id: string | null

  /** Allergies */
  @Column({ type: DataType.TEXT, allowNull: true })
  allergies: string | null

  /** Origin: Country Of Origin */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  origin_country_id: number | null

  /** Origin: County */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  origin_state_id: number | null

  /** Alternate Phone */
  @Column({ type: DataType.STRING(20), allowNull: true })
  alternate_phone_number: string | null

  /** Set when the phone "Verify" action succeeds */
  @Column({ type: DataType.DATE, allowNull: true })
  phone_verified_at: Date | null

  /** Current paygrade (pay group is derived from emp_designation_id) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  paygrade_id: number | null

  /** Confirmation status used by every policy ("confirmed / unconfirmed / both") */
  @Column({ type: DataType.ENUM('unconfirmed', 'confirmed'), allowNull: false, defaultValue: 'unconfirmed' })
  employment_status: 'unconfirmed' | 'confirmed'

  /** Date the employee was confirmed */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  confirmation_date: string | null

  @BelongsTo(() => MCountries, 'origin_country_id')
  origin_country: MCountries

  @BelongsTo(() => MState, 'origin_state_id')
  origin_state: MState

  @BelongsTo(() => MPaygrade, 'paygrade_id')
  paygrade: MPaygrade

  // Profile extras (HRIS): social links, title, tags, health cover, pay group, login-details flag, remarks, partner
  @Column({ type: DataType.STRING(255), allowNull: true })
  facebook_url?: string | null

  @Column({ type: DataType.STRING(255), allowNull: true })
  twitter_url?: string | null

  @Column({ type: DataType.STRING(255), allowNull: true })
  linkedin_url?: string | null

  @Column({ type: DataType.STRING(255), allowNull: true })
  instagram_url?: string | null

  @Column({ type: DataType.STRING(20), allowNull: true })
  title?: string | null

  @Column({ type: DataType.JSON, allowNull: true })
  employee_tags?: string[] | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  corporate_health_benefits?: number

  @Column({ type: DataType.STRING(100), allowNull: true })
  pay_group?: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  send_login_details?: number

  @Column({ type: DataType.TEXT, allowNull: true })
  remarks?: string | null

  /** Partner responsible for the employee (employees.id) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  partner_employee_id?: number | null
}
