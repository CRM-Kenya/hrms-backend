import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { QueryTypes, Sequelize, Transaction } from 'sequelize'
import { sequelize } from '../../sqlize'
import {
  PutApiV1EmpPayrollTimesheetIdBody,
  PostApiV1EmpPayrollTimesheetBody,
} from '@/domain/types/models/api.schemas'
import { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'
import dayjs from 'dayjs'
import { Employee } from '../../sqlize/models/Employee'
import { countPayrollWorkingDays, fetchHolidaySet } from './payrollWorkingDays'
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
      const startDate: string = options.start_date
      const endDate: string = options.end_date
      const employees = await Employee.findAndCountAll({
        ...options,
        attributes: [
          'id',
          'employee_name',
          'emp_comm_business_email',
          'code',
          'emp_join_date',
          [Sequelize.literal(`'${effectiveMonth}'`), 'effectiveMonth'],
        ],
        distinct: true,
      })

      // hours and leave of all the employees of this page in a few grouped queries,
      // instead of one set of correlated sub-selects (with a day-number table each) per employee row
      const ids = employees.rows.map((row) => Number(row.id))
      if (!ids.length) return employees
      const q = <T>(sql: string, replacements: unknown[]) =>
        sequelize.query(sql, { replacements, transaction: options.transaction, type: QueryTypes.SELECT }) as Promise<T[]>
      const hoursOf = `FLOOR(tsd.hours / 10000) + FLOOR((tsd.hours % 10000) / 100) / 60`
      const [hours, plans, holidays] = await Promise.all([
        q<{ employee_id: number; total: string; approved: string; approved_since_join: string }>(
          `SELECT tp.employee_id,
             ROUND(IFNULL(SUM(${hoursOf}), 0), 1) AS total,
             ROUND(IFNULL(SUM(CASE WHEN tp.status_id = '3' THEN ${hoursOf} ELSE 0 END), 0), 1) AS approved,
             ROUND(IFNULL(SUM(CASE WHEN tp.status_id = '3' AND tsd.project_date >= GREATEST(e.emp_join_date, ?) THEN ${hoursOf} ELSE 0 END), 0), 1) AS approved_since_join
           FROM ${CRM_SCHEMA}.ts_project_date AS tsd
           INNER JOIN ${CRM_SCHEMA}.timesheet_project AS tp ON tsd.timesheet_id = tp.id
           INNER JOIN ${CRM_SCHEMA}.employees AS e ON e.id = tp.employee_id
           WHERE tp.employee_id IN (?) AND tsd.project_date BETWEEN ? AND ?
           GROUP BY tp.employee_id`,
          [startDate, ids, startDate, endDate],
        ),
        q<{ emp_id: number; from_date: string; to_date: string }>(
          `SELECT emp_id, DATE_FORMAT(from_date, '%Y-%m-%d') AS from_date, DATE_FORMAT(to_date, '%Y-%m-%d') AS to_date
           FROM leave_plans WHERE status_id = '3' AND from_date <= ? AND to_date >= ? AND emp_id IN (?)`,
          [endDate, startDate, ids],
        ),
        fetchHolidaySet(startDate, endDate, options.transaction),
      ])
      const hoursBy = new Map(hours.map((r) => [Number(r.employee_id), r]))
      const planBy = new Map<number, { from: string; to: string }[]>()
      for (const plan of plans) {
        const list = planBy.get(Number(plan.emp_id)) ?? []
        list.push({ from: plan.from_date, to: plan.to_date })
        planBy.set(Number(plan.emp_id), list)
      }

      for (const row of employees.rows) {
        const id = Number(row.id)
        const join = row.emp_join_date ? dayjs(row.emp_join_date).format('YYYY-MM-DD') : null
        // working days run from the later of the join date and the period start (no join date: none)
        const from = join ? (join > startDate ? join : startDate) : null
        let workingDays = 0
        if (from) {
          const off = new Set<string>()
          for (const plan of planBy.get(id) ?? []) {
            if (plan.to < from) continue
            // a plan covers at most 30 days, like the old day-number table
            for (let n = 0, d = dayjs(plan.from); n < 30 && !d.isAfter(dayjs(plan.to), 'day'); n++, d = d.add(1, 'day')) {
              off.add(d.format('YYYY-MM-DD'))
            }
          }
          workingDays = countPayrollWorkingDays(from, endDate, new Set([...holidays, ...off]))
        }
        const h = hoursBy.get(id)
        const workingHrs = workingDays * 8
        Object.assign(row.dataValues, {
          total_hrs: Number(h?.total ?? 0),
          total_working_hrs: workingHrs,
          total_approved_hrs: Number(h?.approved ?? 0),
          total_eligible_hrs: Math.round((workingHrs - Number(h?.approved_since_join ?? 0)) * 10) / 10,
        })
        delete (row.dataValues as Record<string, unknown>).emp_join_date
      }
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
