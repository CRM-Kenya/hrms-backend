import { Transaction } from "sequelize"
import { MySqlEmpOtherAllowanceRepoPort } from "@/application/port/mysql/mySqlEmpOtherAllowanceRepoPort"
import {PutApiV1EmpOtherAllowanceIdBody , PostApiV1EmpOtherAllowanceBody } from "@/domain/types/models/api.schemas";
import { EmpOtherAllowance } from "@/infrastructure/orm/sqlize/models/EmpOtherAllowance";

export const MySqlEmpOtherAllowanceRepository: MySqlEmpOtherAllowanceRepoPort<Transaction> = {
  create: async (input: PostApiV1EmpOtherAllowanceBody, transaction: Transaction) => {
    await EmpOtherAllowance.create(
      {
        ...input,
      },
      { transaction },
    )
  },
  edit: async (
    id: number,
    input: PutApiV1EmpOtherAllowanceIdBody,
    transaction: Transaction,
  ) => {
    const deduction = await EmpOtherAllowance.findOne({ where: { id } })
    if (deduction)
      await EmpOtherAllowance.update({ ...input }, { where: { id }, transaction })
    else await EmpOtherAllowance.create({ ...input }, { transaction })
  },

  list: async (options: {}) => {
    const deduction = await EmpOtherAllowance.findAndCountAll(options)
    return deduction
  }, 

  getSingleAllowance: async(id: number, include, transaction: Transaction) => {
    const data = await EmpOtherAllowance.findByPk(id, {
      include,
      transaction,
    })
    return data!
  },
}
