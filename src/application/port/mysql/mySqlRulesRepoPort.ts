import {
  PostApiV1RulesBody,
  PostApiV1RulesBodyDepartmentsItem,
  PostApiV1RulesBodyEmployeesItem,
  PostApiV1RulesBodyJobrolesItem,
  PutApiV1RulesIdBody,
  PutApiV1RulesIdBodyDepartmentsItem,
  PutApiV1RulesIdBodyEmployeesItem,
  PutApiV1RulesIdBodyJobrolesItem,
} from '@/domain/types/models/api.schemas'
import { Rule } from '@/infrastructure/orm/sqlize/models/Rule'

export type MySqlRulesRepoPort<T> = {
  create: (input: PostApiV1RulesBody, transaction: T) => Promise<number>
  createDepartmentRule: (
    departments: PostApiV1RulesBodyDepartmentsItem[],
    ruleID: number,
    transaction: T,
  ) => Promise<void>

  createJobRoleRule: (
    jobRoles: PostApiV1RulesBodyJobrolesItem[],
    ruleID: number,
    transaction: T,
  ) => Promise<void>

  createEmployeeRule: (
    employees: PostApiV1RulesBodyEmployeesItem[],
    ruleID: number,
    transaction: T,
  ) => Promise<void>

  getAllRules: (transaction: T) => Promise<Rule[]>

  updateRule: (
    id: number,
    input: PutApiV1RulesIdBody,
    transaction: T,
  ) => Promise<void>
  updateDepartmentRule: (
    id: number,
    input: PutApiV1RulesIdBodyDepartmentsItem[],
    transaction: T,
  ) => Promise<void>
  updateJobRoleRule: (
    id: number,
    input: PutApiV1RulesIdBodyJobrolesItem[],
    transaction: T,
  ) => Promise<void>
  updateEmployeeRule: (
    id: number,
    input: PutApiV1RulesIdBodyEmployeesItem[],
    transaction: T,
  ) => Promise<void>
  getRule: (
    id: number,
    type: string,
    transaction: T,
  ) => Promise<Rule | null>
  deleteRule: (id: number, transaction: T) => Promise<void> 

}
