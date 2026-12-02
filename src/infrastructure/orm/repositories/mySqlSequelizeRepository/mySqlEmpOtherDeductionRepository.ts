import { Op, Transaction, Sequelize } from 'sequelize'
import { MySqlEmpOtherDeductionRepoPort } from '@/application/port/mysql/mySqlEmpOtherDeductionRepoPort'
import {
  PutApiV1EmpOtherDeductionsIdBody,
  PostApiV1EmpOtherDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import { LeavePlan } from '../../sqlize/models/LeavePlan'
import { LeaveRequest } from '../../sqlize/models/LeaveRequest'
import { Employee } from '../../sqlize/models/Employee'
import e from 'express'
import { LeaveEntitlements } from '../../sqlize/models/LeaveEntitlements'
import { MLeaveRequestType } from '../../sqlize/models/MLeaveRequestType'
import { getWorkingDaysBetween } from '@/application/utils/common/dateUtils'
import { getFiscalYear } from '@/application/utils/common/date'

export const MySqlEmpOtherDeductionRepository: MySqlEmpOtherDeductionRepoPort<Transaction> =
  {
    create: async (
      input: PostApiV1EmpOtherDeductionsBody,
      transaction: Transaction,
    ) => {
      await EmpOtherDeductions.create(
        {
          ...input,
        },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpOtherDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpOtherDeductions.findOne({ where: { id } })
      if (deduction)
        await EmpOtherDeductions.update(
          { ...input },
          { where: { id }, transaction },
        )
      else await EmpOtherDeductions.create({ ...input }, { transaction })
    },

    list: async (options: {}) => {
      const deduction = await EmpOtherDeductions.findAndCountAll(options)
      return deduction
    },

    getSingleDeductions: async (
      id: number,
      include,
      transaction: Transaction,
    ) => {
      const data = await EmpOtherDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },

    getSingleEmployeeLeaves: async (
      emp_id: number,
      include,
      transaction: Transaction,
      start_date: string,
      end_date: string,
    ) => {
      const startDate = new Date(start_date)
      const endDate = new Date(end_date)
      const workingDays = getWorkingDaysBetween(startDate, endDate)
      const fiscalYear = getFiscalYear(start_date)

      const employee = await Employee.findOne({
        where: { id: emp_id },
        attributes: [
          'id',
          'employee_name',
          'code',
          'emp_join_date',
          'emp_gross_salary',
        ],
        include,
        transaction,
      })

      const grossSalary = Number(employee?.emp_gross_salary) || 0

      const totalLeaves = await LeaveEntitlements.findAll({
        attributes: [
          'leave_type_id',
          [Sequelize.fn('SUM', Sequelize.col('days')), 'total_days'],
        ],
        include: [
          {
            model: MLeaveRequestType,
            as: 'leaveType',
            attributes: ['id', 'name'],
          },
        ],
        group: ['leave_type_id', 'leaveType.id'],
        transaction,
      })

      const usedLeaves = await LeavePlan.findAll({
        attributes: [
          'req_id',
          [Sequelize.fn('SUM', Sequelize.col('leave_days')), 'used_leave_days'],
        ],
        include: [
          {
            model: MLeaveRequestType,
            as: 'requestType',
            attributes: ['id', 'name'],
          },
        ],
        where: {
          emp_id: emp_id,
          status_id: 3,
          from_date: { [Op.gte]: start_date },
          to_date: { [Op.lte]: end_date },
        },
        group: ['req_id'],
        transaction,
      })

      const usedLeavesRequest = await LeaveRequest.findAll({
        attributes: [
          'req_type_id',
          [Sequelize.fn('SUM', Sequelize.col('total_days')), 'used_leave_days'],
        ],
        include: [
          {
            model: MLeaveRequestType,
            as: 'requestType',
            attributes: ['id', 'name'],
          },
        ],
        where: {
          emp_id: emp_id,
          status_id: 3,
          from_date: { [Op.gte]: start_date },
          to_date: { [Op.lte]: end_date },
        },
        group: ['req_type_id'],
        transaction,
      })

      const usedLeavesPerYear = await LeavePlan.findAll({
        attributes: [
          'req_id',
          [Sequelize.fn('SUM', Sequelize.col('leave_days')), 'used_leave_days'],
        ],
        where: {
          emp_id: emp_id,
          status_id: 3,
          from_date: { [Op.gte]: fiscalYear.fiscalStartDate },
          to_date: { [Op.lte]: fiscalYear.fiscalEndDate },
        },
        group: ['req_id'],
        transaction,
      })

      const usedLeavesRequestPerYear = await LeaveRequest.findAll({
        attributes: [
          'req_type_id',
          [Sequelize.fn('SUM', Sequelize.col('total_days')), 'used_leave_days'],
        ],
        where: {
          emp_id: emp_id,
          status_id: 3,
          from_date: { [Op.gte]: fiscalYear.fiscalStartDate },
          to_date: { [Op.lte]: fiscalYear.fiscalEndDate },
        },
        group: ['req_type_id'],
        transaction,
      })
      const perDaySalary = grossSalary / workingDays

      const getUsedLeaveDays = (leave: any): number => {
        const usedLeaveDays = leave.get('used_leave_days')
        return typeof usedLeaveDays === 'number' ? usedLeaveDays : 0
      }

      const totalUsedLeavesThisMonth =
        usedLeaves.reduce(
          (total, leave) => total + getUsedLeaveDays(leave),
          0,
        ) +
        usedLeavesRequest.reduce(
          (total, leave) => total + getUsedLeaveDays(leave),
          0,
        )
      const leaveBalances = totalLeaves.map((totalLeave) => {
        const totalLeaveDays = Number(totalLeave.get('total_days')) || 0
        const usedLeaveDaysFromPlan = usedLeavesPerYear.find(
          (usedLeave) =>
            usedLeave.get('req_id') === totalLeave.get('leave_type_id'),
        )
        const usedLeaveDaysFromRequest = usedLeavesRequestPerYear.find(
          (usedLeave) =>
            usedLeave.get('req_type_id') === totalLeave.get('leave_type_id'),
        )
        const totalUsedLeaveDays =
          (usedLeaveDaysFromPlan
            ? getUsedLeaveDays(usedLeaveDaysFromPlan)
            : 0) +
          (usedLeaveDaysFromRequest
            ? getUsedLeaveDays(usedLeaveDaysFromRequest)
            : 0)
        const leaveBalance = totalLeaveDays - totalUsedLeaveDays

        return {
          leave_type_id: totalLeave.get('leave_type_id'),
          leave_type_name: totalLeave.leaveType
            ? totalLeave.leaveType.name
            : null,
          total_leaves: totalLeaveDays,
          used_leaves: totalUsedLeaveDays,
          leave_balance: leaveBalance,
        }
      })

      return {
        employee,
        grossSalary,
        workingDays,
        perDaySalary,
        totalUsedLeavesThisMonth,
        leaveBalances,
        usedLeaves,
        usedLeavesRequest,
      }
    },
  }
