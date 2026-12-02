import { MySqlRulesRepoPort } from '@/application/port/mysql/mySqlRulesRepoPort'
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
import { Op, Transaction } from 'sequelize'
import { Rule } from '../../sqlize/models/Rule'
import { RuleAccess } from '../../sqlize/models/RuleAccess'
import { sequelize } from '../../sqlize'
import { Module } from '../../sqlize/models/Module'

export const MySqlRulesRepository: MySqlRulesRepoPort<Transaction> = {
  create: async (input: PostApiV1RulesBody, transaction: Transaction) => {
    const createdRule = await Rule.create(
      {
        ...input,
      },
      { transaction },
    )
    return createdRule.id
  },

  createDepartmentRule: async (
    department: PostApiV1RulesBodyDepartmentsItem[],
    ruleID: number,
    transaction: Transaction,
  ) => {
    for (const id of department.map(d => d.department_id)) {
      await RuleAccess.create(
        {
          department_id: id,
          rule_id: ruleID,
        },
        { transaction },
      )
    }
  },

  createJobRoleRule: async (
    jobRole: PostApiV1RulesBodyJobrolesItem[],
    ruleID: number,
    transaction: Transaction,
  ) => {
    for (const { job_role_id, department_id } of jobRole) {
      await RuleAccess.create(
        {
          job_role_id: job_role_id,
          department_id: department_id,
          rule_id: ruleID,
        },
        { transaction },
      )
    }
  },

  createEmployeeRule: async (
    employee: PostApiV1RulesBodyEmployeesItem[],
    ruleID: number,
    transaction: Transaction,
  ) => {
    for (const { employee_id, job_role_id, department_id } of employee) {
      await RuleAccess.create(
        {
          employee_id: employee_id,
          job_role_id: job_role_id,
          department_id: department_id,
          rule_id: ruleID,
        },
        { transaction },
      )
    }
  },

  getAllRules: async (transaction: Transaction) => {
    const rules = await Rule.findAll({
      attributes: [
        'id',
        'module_id',
        'access_type',
        'lead_owner',
        'client_relation',
        'project_incharge',
        'project_partner',
        'lead_creator',
        'lead_source',
        'reporting_manager',
        [
          sequelize.fn('JSON_ARRAYAGG', sequelize.col('rules.department_id')),
          'departments',
        ],
        [
          sequelize.fn('JSON_ARRAYAGG', sequelize.col('rules.job_role_id')),
          'jobroles',
        ],
        [
          sequelize.fn('JSON_ARRAYAGG', sequelize.col('rules.employee_id')),
          'employees',
        ],
        [sequelize.col('module.name'), 'module_name'],
      ],
      include: [
        {
          model: RuleAccess,
          attributes: [],
          all: true,
        },
        {
          model: Module,
          attributes: [],
        },
      ],
      group: ['Rule.id'],
      transaction,
    })
    return rules.map((rule) => {
      const ruleAccess: RuleAccess[] = rule.dataValues.departments.map((item: any, index: number) => {
        return {
          department_id: item,
          job_role_id: rule.dataValues.jobroles[index],
          employee_id: rule.dataValues.employees[index],
        }
      })
      rule.dataValues.departments = ruleAccess
        .filter((item) => item.department_id !== null
          && item.job_role_id === null
          && item.employee_id === null)
        .map((item) => ({
          department_id: item.department_id,
        }))
      rule.dataValues.jobroles = ruleAccess
        .filter((item) => item.job_role_id !== null
          && item.employee_id === null)
        .map((item) => ({
          department_id: item.department_id,
          job_role_id: item.job_role_id,
        }))
      rule.dataValues.employees = ruleAccess
        .filter((item) => item.employee_id !== null)
        .map((item) => ({
          department_id: item.department_id,
          job_role_id: item.job_role_id,
          employee_id: item.employee_id,
        }))
      return rule
    })
  },

  updateRule: async (
    id: number,
    input: PutApiV1RulesIdBody,
    transaction: Transaction,
  ) => {
    const rule = await Rule.findOne({ where: { id } })
    if (rule) await Rule.update({ ...input }, { where: { id }, transaction })
    else await Rule.create({ ...input }, { transaction })
  },

  updateDepartmentRule: async (
    id: number,
    input: PutApiV1RulesIdBodyDepartmentsItem[],
    transaction: Transaction,
  ) => {
    await RuleAccess.destroy({
      where: {
        rule_id: id, [Op.and]: [
          { department_id: { [Op.ne]: null } },
          { job_role_id: { [Op.is]: null } },
          { employee_id: { [Op.is]: null } }]
      },
      transaction,
    })
    for (const { department_id } of input) {
      await RuleAccess.create(
        {
          department_id,
          rule_id: id,
        },
        { transaction },
      )
    }
  },

  updateJobRoleRule: async (
    id: number,
    input: PutApiV1RulesIdBodyJobrolesItem[],
    transaction: Transaction,
  ) => {
    await RuleAccess.destroy({
      where: {
        rule_id: id, [Op.and]: [
          { job_role_id: { [Op.ne]: null } },
          { employee_id: { [Op.is]: null } }]
      },
      transaction,
    })
    for (const { job_role_id, department_id } of input) {
      await RuleAccess.create(
        {
          job_role_id,
          department_id,
          rule_id: id,
        },
        { transaction },
      )
    }
  },

  updateEmployeeRule: async (
    id: number,
    input: PutApiV1RulesIdBodyEmployeesItem[],
    transaction: Transaction,
  ) => {
    await RuleAccess.destroy({
      where: {
        rule_id: id, employee_id: { [Op.ne]: null }
      },
      transaction,
    })
    for (const { employee_id, job_role_id, department_id } of input) {
      await RuleAccess.create(
        {
          employee_id,
          job_role_id,
          department_id,
          rule_id: id,
        },
        { transaction },
      )
    }
  },

  getRule: async (id: number, type: string, transaction: Transaction) => {
    const rule = await Rule.findOne({
      where: { module_id: id, access_type: type },
      attributes: [
        'id',
        'module_id',
        'access_type',
        'lead_owner',
        'client_relation',
        'project_incharge',
        'project_partner',
        'lead_creator',
        'lead_source',
        'team_member',
        'reporting_manager',
      ],
      transaction,
    })
    if (rule) {
      const ruleAccess = await RuleAccess.findAll({
        where: {
          rule_id: rule.dataValues.id,
        },
        transaction,
      })
      rule.dataValues.departments = ruleAccess
        .filter((item) => item.department_id !== null
          && item.job_role_id === null
          && item.employee_id === null)
        .map((department) => ({
          department_id: department.department_id
        }))

      rule.dataValues.jobRoles = ruleAccess
        .filter((item) => item.job_role_id !== null
          && item.employee_id === null)
        .map((item) => ({
          department_id: item.department_id,
          job_role_id: item.job_role_id,
        }))

      rule.dataValues.employees = ruleAccess
        .filter((item) => item.employee_id !== null)
        .map((item) => ({
          department_id: item.department_id,
          job_role_id: item.job_role_id,
          employee_id: item.employee_id,
        }))

    }

    return rule || null
  },

  deleteRule: async (id: number, transaction: Transaction) => {
    await Rule.destroy({ where: { id }, transaction })
  },
}
