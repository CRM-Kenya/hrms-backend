import { EmpPayRoll } from "@/infrastructure/orm/sqlize/models/EmpPayRoll"
import Receipt from "@/infrastructure/orm/sqlize/models/Receipt"

export type MySqlSendEmailRepoPort<T> = {
  getEmailByEmpId: (empId: number, transaction: T) => Promise<string | null>

  getSalesLeadByColumn: (
    sales_lead_id: number,
    column_name: string,
    transaction: T,
  ) => Promise<string | null>

   getProjectByColumn: (
    project_id: number,
    column_name: string,
    transaction: T,
  ) => Promise<string | null>

  getInvoiceByColumn: (
    invoice_id: number,
    column_name: string,
    transaction: T,
  ) => Promise<string | null>

  getAttachmentsByIds: (
  templateIds: number[],
  transaction: T
) => Promise<
  {
    name: string
    path: string
    content_type: string
  }[]
>
getSingleReceipt: (
    id: number,
    transaction: T,
  ) => Promise<Receipt>

// getSinglePayRolls: (
//     id: number,
//     transaction: T,
//   ) => Promise<EmpPayRoll>
}