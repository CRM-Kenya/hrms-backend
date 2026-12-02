import { Transaction } from "sequelize"
import { MySqlEmpAdvanceRepoPort } from "@/application/port/mysql/mySqlEmpAdvanceRepoPort"
import {PutApiV1EmpAdvanceIdBody , PostApiV1EmpAdvanceBody } from "@/domain/types/models/api.schemas";
import { EmpAdvances } from "@/infrastructure/orm/sqlize/models/EmpAdvances";

export const MySqlEmpAdvanceRepository: MySqlEmpAdvanceRepoPort<Transaction> = {
  create: async (input: PostApiV1EmpAdvanceBody, transaction: Transaction) => {
    await EmpAdvances.create(
      {
        ...input,
      },
      { transaction },
    )
  },
  edit: async (
    id: number,
    input: PutApiV1EmpAdvanceIdBody,
    transaction: Transaction,
  ) => {
    const deduction = await EmpAdvances.findOne({ where: { id } })
    if (deduction)
      await EmpAdvances.update({ ...input }, { where: { id }, transaction })
    else await EmpAdvances.create({ ...input }, { transaction })
  },

  list: async (options: {}) => {
    const deduction = await EmpAdvances.findAndCountAll(options)
    return deduction
  }, 

  getSingleAdvances: async(id: number, include, transaction: Transaction) => {
    const data = await EmpAdvances.findByPk(id, {
      include,
      transaction,
    })
    return data!
  },
}
