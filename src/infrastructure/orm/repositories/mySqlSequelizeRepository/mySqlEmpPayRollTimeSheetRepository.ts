import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Op, Sequelize, Transaction } from 'sequelize'
import {
  PutApiV1EmpPayrollTimesheetIdBody,
  PostApiV1EmpPayrollTimesheetBody,
} from '@/domain/types/models/api.schemas'
import { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'
import dayjs from 'dayjs'
import { Employee } from '../../sqlize/models/Employee'
import { MySqlEmpPayRollTimeSheetRepoPort } from '@/application/port/mysql/mySqlEmpPayRollTimeSheetRepoPort'

export const MySqlEmpPayRollTimeSheetRepository: MySqlEmpPayRollTimeSheetRepoPort<Transaction> =
  {
    create: async (
      input: PostApiV1EmpPayrollTimesheetBody,
      transaction: Transaction,
    ) => {
      await EmpPayrollTimeSheet.create(
        {
          ...input,
        },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpPayrollTimesheetIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpPayrollTimeSheet.findOne({ where: { id } })
      if (deduction)
        await EmpPayrollTimeSheet.update(
          { ...input },
          { where: { id }, transaction },
        )
      else await EmpPayrollTimeSheet.create({ ...input }, { transaction })
    },

    list: async (options: {}) => {
      const deduction = await EmpPayrollTimeSheet.findAndCountAll(options)
      return deduction
    },

    getSinglePayRollTimeSheet: async (
      id: number,
      include,
      transaction: Transaction,
    ) => {
      const data = await EmpPayrollTimeSheet.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },

    employeePayrollTimeSheetReport: async (options: any) => {
      const effectiveMonth = dayjs(options.end_date).format('MMM-YYYY')
      //const year = dayjs(options.start_date).format('YYYY')
      const employees = await Employee.findAndCountAll({
        ...options,
        attributes: [
          'id',
          'employee_name',
          'emp_comm_business_email',
          'code',
          [Sequelize.literal(`'${effectiveMonth}'`), 'effectiveMonth'],

          [
            // Total hours recorded by employee
            Sequelize.literal(`
    (SELECT ROUND(IFNULL(SUM(
      FLOOR(tsd.hours / 10000) +
      FLOOR((tsd.hours % 10000) / 100) / 60
    ), 0), 1)
      FROM ${CRM_SCHEMA}.ts_project_date AS tsd
      INNER JOIN ${CRM_SCHEMA}.timesheet_project AS tp 
        ON tsd.timesheet_id = tp.id
      WHERE tp.employee_id = Employee.id
        AND tsd.project_date BETWEEN '${options.start_date}' AND '${options.end_date}'
    )
  `),
            'total_hrs',
          ],

          // Total working hours = working days (excluding weekends and holidays) × 8
          [
            Sequelize.literal(`
(
  SELECT COUNT(*)
  FROM (
    SELECT DATE_ADD(GREATEST(Employee.emp_join_date, '${options.start_date}'), INTERVAL t.n DAY) AS work_date
    FROM (
      SELECT a.N + b.N * 10 AS n
      FROM 
        (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
         UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) a,
        (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
         UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) b
    ) t
    WHERE DATE_ADD(GREATEST(Employee.emp_join_date, '${options.start_date}'), INTERVAL t.n DAY)
          BETWEEN GREATEST(Employee.emp_join_date, '${options.start_date}') AND '${options.end_date}'
  ) all_days
  WHERE DAYOFWEEK(work_date) NOT IN (6, 7)
    AND work_date NOT IN (
      SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
      WHERE holiday_from BETWEEN GREATEST(Employee.emp_join_date, '${options.start_date}') AND '${options.end_date}'
    )
    AND work_date NOT IN (
      SELECT DATE_ADD(lp.from_date, INTERVAL n DAY)
      FROM leave_plans lp
      JOIN (
        SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
        UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
        UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14
        UNION ALL SELECT 15 UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19
        UNION ALL SELECT 20 UNION ALL SELECT 21 UNION ALL SELECT 22 UNION ALL SELECT 23 UNION ALL SELECT 24
        UNION ALL SELECT 25 UNION ALL SELECT 26 UNION ALL SELECT 27 UNION ALL SELECT 28 UNION ALL SELECT 29
      ) nums ON DATE_ADD(lp.from_date, INTERVAL nums.n DAY) BETWEEN lp.from_date AND lp.to_date
      WHERE lp.emp_id = Employee.id
        AND lp.status_id = '3'
        AND lp.from_date <= '${options.end_date}' 
        AND lp.to_date >= GREATEST(Employee.emp_join_date, '${options.start_date}')
    )
) * 8
`),
            'total_working_hrs',
          ],

          // Total approved hours
          [
            Sequelize.literal(`
    (SELECT ROUND(IFNULL(SUM(
      FLOOR(tsd.hours / 10000) +
      FLOOR((tsd.hours % 10000) / 100) / 60
    ), 0), 1)
 FROM ${CRM_SCHEMA}.ts_project_date AS tsd
      INNER JOIN ${CRM_SCHEMA}.timesheet_project AS tp 
        ON tsd.timesheet_id = tp.id
      WHERE tp.employee_id = Employee.id
        AND tp.status_id = '3'
        AND tsd.project_date BETWEEN '${options.start_date}' AND '${options.end_date}'
            )
  `),
            'total_approved_hrs',
          ],

          // Total eligible hours = working hours - approved hours
          [
            Sequelize.literal(`
(
  (
    SELECT COUNT(*)
    FROM (
      SELECT DATE_ADD(GREATEST(Employee.emp_join_date, '${options.start_date}'), INTERVAL t.n DAY) AS work_date
      FROM (
        SELECT a.N + b.N * 10 AS n
        FROM 
          (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
           UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) a,
          (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
           UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) b
      ) t
      WHERE DATE_ADD(GREATEST(Employee.emp_join_date, '${options.start_date}'), INTERVAL t.n DAY)
            BETWEEN GREATEST(Employee.emp_join_date, '${options.start_date}') AND '${options.end_date}'
    ) all_days
    WHERE DAYOFWEEK(work_date) NOT IN (6, 7)
      AND work_date NOT IN (
        SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
        WHERE holiday_from BETWEEN GREATEST(Employee.emp_join_date, '${options.start_date}') AND '${options.end_date}'
      )
      AND work_date NOT IN (
        SELECT DATE_ADD(lp.from_date, INTERVAL n DAY)
        FROM leave_plans lp
        JOIN (
          SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
          UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
          UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14
          UNION ALL SELECT 15 UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19
          UNION ALL SELECT 20 UNION ALL SELECT 21 UNION ALL SELECT 22 UNION ALL SELECT 23 UNION ALL SELECT 24
          UNION ALL SELECT 25 UNION ALL SELECT 26 UNION ALL SELECT 27 UNION ALL SELECT 28 UNION ALL SELECT 29
        ) nums ON DATE_ADD(lp.from_date, INTERVAL nums.n DAY) BETWEEN lp.from_date AND lp.to_date
        WHERE lp.emp_id = Employee.id
          AND lp.status_id = '3'
          AND lp.from_date <= '${options.end_date}' 
          AND lp.to_date >= GREATEST(Employee.emp_join_date, '${options.start_date}')
      )
  ) * 8
)
-
(
  SELECT ROUND(IFNULL(SUM(
    FLOOR(tsd.hours / 10000) +
    FLOOR((tsd.hours % 10000) / 100) / 60
  ), 0), 1)
  FROM ${CRM_SCHEMA}.ts_project_date AS tsd
  INNER JOIN ${CRM_SCHEMA}.timesheet_project AS tp 
    ON tsd.timesheet_id = tp.id
  WHERE tp.employee_id = Employee.id
    AND tp.status_id = '3'
    AND tsd.project_date BETWEEN GREATEST(Employee.emp_join_date, '${options.start_date}') AND '${options.end_date}'
)
`),
            'total_eligible_hrs',
          ],
        ],

        distinct: true,
      })
      return employees
    },
    getRunSinglePayRollTimeSheet: async (
      effective_month: string,
      include,
      transaction: Transaction,
    ) => {
      const data = await EmpPayrollTimeSheet.findOne({
        where: { effective_month },
        include,
        transaction,
      })
      return data!
    },
  }
