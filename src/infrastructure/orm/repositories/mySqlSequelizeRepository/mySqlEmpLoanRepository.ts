import { Transaction } from "sequelize"
import { MySqlEmpLoanRepoPort } from "@/application/port/mysql/mySqlEmpLoanRepoPort"
import {PutApiV1EmpLoansIdBody , PostApiV1EmpLoansBody, PostApiV1EmpLoansBodyWardrobeLoanItem } from "@/domain/types/models/api.schemas";
import { EmpLoans } from "@/infrastructure/orm/sqlize/models/EmpLoans";
import { WardrobeLoanPayment } from "../../sqlize/models/WardrobeLoanPayment";

export const MySqlEmpLoanRepository: MySqlEmpLoanRepoPort<Transaction> = {
  create: async (input: PostApiV1EmpLoansBody, transaction: Transaction) => {
    await EmpLoans.create(
      {
        ...input,
      },
      { transaction },
    )
  },
  edit: async (
    id: number,
    input: PutApiV1EmpLoansIdBody,
    transaction: Transaction,
  ) => {
    const deduction = await EmpLoans.findOne({ where: { id } })
    if (deduction)
      await EmpLoans.update({ ...input }, { where: { id }, transaction })
    else await EmpLoans.create({ ...input }, { transaction })
  },

  list: async (options: {}) => {
    const deduction = await EmpLoans.findAndCountAll(options)
    return deduction
  }, 

  getSingleLoans: async(id: number, include, transaction: Transaction) => {
    const data = await EmpLoans.findByPk(id, {
      include,
      transaction,
    })
    return data!
  },
  createAdvanceDetails: async (
    advanceDetails: PostApiV1EmpLoansBodyWardrobeLoanItem[],
      created_by: number,
      transaction: Transaction,
    ) => {
      for (const salaryDetail of advanceDetails) {
        await WardrobeLoanPayment.create(
          {
            amount: salaryDetail.amount,
            employee_id: salaryDetail.employee_id,
            remaining_amt: salaryDetail.remaining_amt,
            remaining_installment: salaryDetail.remaining_installment,
            effective_month: salaryDetail.effective_month,
            effective_date: salaryDetail.effective_date, 
            wardrobe_loan_id: salaryDetail.wardrobe_loan_id,
            created_by: created_by,
          }, 
          { transaction },
        )
      }
    },
}
