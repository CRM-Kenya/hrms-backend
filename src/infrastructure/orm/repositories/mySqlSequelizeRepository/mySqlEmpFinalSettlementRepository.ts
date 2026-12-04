import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { MySqlEmpFinalSettlementRepoPort } from '@/application/port/mysql/mySqlEmpFinalSettlementRepoPort'
import {
  PostApiV1FinalSettlementBody,
  PostApiV1FinalSettlementBodyAllowancesItem,
  PostApiV1FinalSettlementBodyRecruitmentExpensesItem,
  PutApiV1FinalSettlementIdBody,
  PutApiV1FinalSettlementIdBodyAllowancesItem,
  PutApiV1FinalSettlementIdBodyRecruitmentExpensesItem,
} from '@/domain/types/models/api.schemas'
import { Sequelize, Transaction } from 'sequelize'
import { EmpFinalSettlementAllowance } from '../../sqlize/models/EmpFinalSettlementAllowance'
import { EmpSettlementRecruitmentExpenses } from '../../sqlize/models/EmpSettlementRecruitmentExpenses'
import { EmpFinalSettlement } from '../../sqlize/models/EmpFinalSettlement'
import { Employee } from '../../sqlize/models/Employee'

export const MySqlEmpFinalSettlementRepository: MySqlEmpFinalSettlementRepoPort<Transaction> =
{
  create: async (
    input: PostApiV1FinalSettlementBody,
    transaction: Transaction,
  ) => {
    const created = await EmpFinalSettlement.create(
      {
        ...input,
      },
      { transaction },
    )
    return created.id
  },

  createAllowance: async (
    allowances: PostApiV1FinalSettlementBodyAllowancesItem[],
    final_settlement_id: number,
    transaction: Transaction,
  ) => {
    for (const paymentTerm of allowances) {
      await EmpFinalSettlementAllowance.create(
        {
          ...paymentTerm,
          final_settlement_id: final_settlement_id,
        },
        { transaction },
      )
    }
  },

  createRecruitmentExpenses: async (
    revisionDetails: PostApiV1FinalSettlementBodyRecruitmentExpensesItem[],
    final_settlement_id: number,
    transaction: Transaction,
  ) => {
    for (const revisionDetail of revisionDetails) {
      await EmpSettlementRecruitmentExpenses.create(
        {
          ...revisionDetail,
          final_settlement_id: final_settlement_id,
        },
        { transaction },
      )
    }
  },

  list: async (options: {}) => {
    const proposal = await EmpFinalSettlement.findAndCountAll({
      ...options,
      distinct: true,
    })
    return proposal
  },
  //   getAll: async (transaction: Transaction) => {
  //     return EmpFinalSettlement.findAll({ transaction })
  //   },
  getSingle: async (id: number, include: any, transaction: Transaction) => {
    const settlement = await EmpFinalSettlement.findByPk(id, {
      include,
      transaction,
    })

    const allowanceDetails = await EmpFinalSettlementAllowance.findAll({
      where: { final_settlement_id: id },
      transaction,
    })

    const recruitmentExpenses =
      await EmpSettlementRecruitmentExpenses.findAll({
        where: { final_settlement_id: id },
        transaction,
      })

    return {
      settlement,
      allowanceDetails,
      recruitmentExpenses,
    }
  },

  update: async (
    id: number,
    input: PutApiV1FinalSettlementIdBody,
    transaction: Transaction,
  ) => {
    const proposal = await EmpFinalSettlement.findOne({ where: { id } })
    if (proposal)
      await EmpFinalSettlement.update(
        { ...input },
        { where: { id }, transaction },
      )
  },
  updateAllowance: async (
    id: number,
    input: PutApiV1FinalSettlementIdBodyAllowancesItem[],
    transaction: Transaction,
  ) => {
    await EmpFinalSettlementAllowance.destroy({
      where: { final_settlement_id: id },
      transaction,
    })
    for (const detail of input) {
      await EmpFinalSettlementAllowance.create(
        {
          ...detail,
          final_settlement_id: id,
        },
        { transaction },
      )
    }
  },
  updateRecruitmentExpenses: async (
    id: number,
    input: PutApiV1FinalSettlementIdBodyRecruitmentExpensesItem[],
    transaction: Transaction,
  ) => {
    await EmpSettlementRecruitmentExpenses.destroy({
      where: { final_settlement_id: id },
      transaction,
    })
    for (const detail of input) {
      await EmpSettlementRecruitmentExpenses.create(
        {
          ...detail,
          final_settlement_id: id,
        },
        { transaction },
      )
    }
  },
  empWorkingDays: async (
    transaction: Transaction,
    emp_id: number,
    start_date: string,
    end_date: string,
  ) => {
   
    const startDay = `${start_date} 00:00:00`
    const endDay = `${end_date} 23:59:59`      
    const result = await Employee.findOne({
      where: { id: emp_id },
      attributes: [
        'id',
        // 🔹 Total working days (excluding weekends & holidays)
        [
          Sequelize.literal(`
          (SELECT COUNT(*) FROM (
            SELECT DATE_ADD('${startDay}', INTERVAL t.n DAY) AS work_date
            FROM (
              SELECT a.N + b.N * 10 AS n
              FROM 
                (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
                 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) a,
                (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
                 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) b
            ) t
            WHERE DATE_ADD('${startDay}', INTERVAL t.n DAY) BETWEEN '${startDay}' AND '${endDay}'
          ) all_days
          WHERE DAYOFWEEK(work_date) NOT IN (6, 7)
            AND work_date NOT IN (
              SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
              WHERE holiday_from BETWEEN '${startDay}' AND '${endDay}'
            )
          )
        `),
          'total_working_days',
        ],

        [
          Sequelize.literal(`
        ( 
          (SELECT COUNT(DISTINCT ts_project_date.project_date)
            FROM ${CRM_SCHEMA}.ts_project_date
            INNER JOIN ${CRM_SCHEMA}.timesheet_project
              ON ts_project_date.timesheet_id = timesheet_project.id
            WHERE timesheet_project.status_id = '3'
              AND ts_project_date.project_date BETWEEN '${startDay}' AND '${endDay}'
              AND DAYOFWEEK(ts_project_date.project_date) NOT IN (6, 7)
              AND ts_project_date.project_date NOT IN (
                  SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
                  WHERE holiday_from BETWEEN '${startDay}' AND '${endDay}'
              )
              AND timesheet_project.employee_id = Employee.id
          )
          -
          (
            (
              (SELECT IFNULL(SUM(leave_plans.leave_days), 0) 
               FROM leave_plans 
               WHERE leave_plans.emp_id = Employee.id 
                 AND leave_plans.status_id = '3'
                 AND leave_plans.from_date >= '${startDay}' 
                 AND leave_plans.to_date <= '${endDay}')
              +
              (SELECT IFNULL(SUM(leave_request.total_days), 0) 
               FROM leave_request 
               WHERE leave_request.emp_id = Employee.id 
                 AND leave_request.status_id = '3'
                 AND leave_request.from_date >= '${startDay}' 
                 AND leave_request.to_date <= '${endDay}')
            )
            -
            (
              (SELECT IFNULL(SUM(leave_plans.leave_days), 0)
               FROM leave_plans
               WHERE emp_id = Employee.id AND status_id = '3' AND req_id = '4'
                 AND from_date >= '${startDay}' AND to_date <= '${endDay}')
              +
              (SELECT IFNULL(SUM(leave_request.total_days), 0)
               FROM leave_request
               WHERE emp_id = Employee.id AND status_id = '3' AND req_type_id = '4'
                 AND from_date >= '${startDay}' AND to_date <= '${endDay}')
            )
          )
        )
      `),
          'presant_days',
        ],
      ],
      transaction,
      raw: true,
    })

    return result
  },
}
