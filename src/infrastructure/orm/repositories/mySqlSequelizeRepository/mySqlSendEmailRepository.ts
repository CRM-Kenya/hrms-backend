import { Transaction } from 'sequelize'
import { MySqlSendEmailRepoPort } from '@/application/port/mysql/mySqlSendEmailRepoPort'
import { Employee } from '../../sqlize/models/Employee'
import { SalesLead } from '../../sqlize/models/SalesLead'
import { Project } from '../../sqlize/models/Project'
import { Invoice } from '../../sqlize/models/Invoice'
import { MAttachment } from '../../sqlize/models/MAttachment'
import mime from 'mime'
import Receipt from '../../sqlize/models/Receipt'
import { Customer } from '../../sqlize/models/Customer'
import { Group } from '../../sqlize/models/Group'
import { MCountries } from '../../sqlize/models/MCountries'
import { MServiceLine } from '../../sqlize/models/MServiceLine'
import { MServiceType } from '../../sqlize/models/MServiceType'
import { Organization } from '../../sqlize/models/Organization'
import { Organization_Bank_Details } from '../../sqlize/models/Organization_Bank_Details'
import ReceiptDetail from '../../sqlize/models/ReceiptDetail'
import { MBanks } from '../../sqlize/models/MBanks'
import { MPayment_Types } from '../../sqlize/models/MPayment_Types'

export const MySqlSendEmailRepository: MySqlSendEmailRepoPort<Transaction> = {
  getEmailByEmpId: async (empId: number, transaction: Transaction) => {
    const employee = await Employee.findOne({
      where: { id: empId },
      attributes: ['emp_comm_business_email'],
      transaction,
    })
    return employee?.emp_comm_business_email ?? null
  },

  getSalesLeadByColumn: async (
    sales_lead_id: number,
    column_name: string,
    transaction: Transaction,
  ): Promise<string | null> => {
    const salesLead = (await SalesLead.findOne({
      where: { id: sales_lead_id },
      attributes: [column_name],
      transaction,
      raw: true,
    })) as { [key: string]: any } | null
    if (!salesLead) return null

    const employeeId = salesLead[column_name]

    if (!employeeId) return null

    const employee = await Employee.findOne({
      where: { id: employeeId },
      attributes: ['emp_comm_business_email'],
      transaction,
    })

    return employee?.emp_comm_business_email ?? null
  },

  getProjectByColumn: async (
    project_id: number,
    column_name: string,
    transaction: Transaction,
  ): Promise<string | null> => {
    const project = (await Project.findOne({
      where: { id: project_id },
      attributes: [column_name],
      transaction,
    })) as { [key: string]: any } | null

    if (!project) return null

    const employeeId = project[column_name]

    if (!employeeId) return null

    const employee = await Employee.findOne({
      where: { id: employeeId },
      attributes: ['emp_comm_business_email'],
      transaction,
    })

    return employee?.emp_comm_business_email ?? null
  },

  getInvoiceByColumn: async (
    invoice_id: number,
    column_name: string,
    transaction: Transaction,
  ): Promise<string | null> => {
    const invoice = (await Invoice.findOne({
      where: { id: invoice_id },
      attributes: ['project_id'],
      transaction,
    })) as { [key: string]: any } | null

    if (!invoice) return null

    const project = (await Project.findOne({
      where: { id: invoice.project_id },
      attributes: [column_name],
      transaction,
      raw: true,
    })) as { [key: string]: any } | null
    if (!project) return null

    const employeeId = project[column_name]

    if (!employeeId) return null

    const employee = await Employee.findOne({
      where: { id: employeeId },
      attributes: ['emp_comm_business_email'],
      transaction,
    })

    return employee?.emp_comm_business_email ?? null
  },

  getAttachmentsByIds: async (templateIds, transaction) => {
    const attachments = await MAttachment.findAll({
      where: { id: templateIds },
      attributes: ['name', 'path'],
      transaction,
      raw: true,
    })

    return attachments.map((att) => ({
      ...att,
      content_type: mime.lookup(att.path) || 'application/octet-stream',
    }))
  },
  getSingleReceipt: async (
    id: number,
    transaction: Transaction,
  ): Promise<Receipt> => {
    const receipt = await Receipt.findByPk(id, {
      include: [
        {
          model: ReceiptDetail,
          as: 'receiptDetails',
          attributes: { exclude: ['receipt_id'] },
          include: [
            {
              model: Customer,
              as: 'client',
              attributes: { exclude: ['created_at'] },
              include: [
                {
                  model: MCountries,
                  as: 'custCountry',
                  attributes: ['id', 'name', 'std_code'],
                },
                {
                  model: Group,
                  as: 'custGroup',
                  attributes: ['id', 'name', 'contact_name'],
                },
              ],
            },
            {
              model: MServiceLine,
              attributes: ['id', 'name'],
            },
            {
              model: MServiceType,
              attributes: ['id', 'name'],
            },
            {
              model: Invoice,
              as: 'invoice',
              attributes: { exclude: ['created_at'] },

              include: [
                {
                  model: Project,
                  attributes: { exclude: ['created_at'] },
                  include: [
                    {
                      model: Employee,
                      as: 'managerEmployee',
                      attributes: ['id', 'employee_name'],
                    },
                    {
                      model: Employee,
                      as: 'partnerInventory',
                      attributes: ['id', 'employee_name'],
                    },
                    {
                      model: Employee,
                      as: 'clientRelation',
                      attributes: ['id', 'employee_name'],
                    },
                    {
                      model: Customer,
                      as: 'clientDetail',
                      attributes: ['id', 'customer_name', 'cust_group_id'],
                      include: [
                        {
                          model: Group,
                          as: 'custGroup',
                          attributes: ['id', 'name', 'contact_name'],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          model: Customer,
          as: 'customer',
          attributes: { exclude: ['created_at'] },
          include: [
            {
              model: MCountries,
              as: 'custCountry',
              attributes: ['id', 'name', 'std_code'],
            },
          ],
        },
        {
          model: Organization,
          as: 'organization',
          attributes: { exclude: ['created_at'] },
          include: [
            {
              model: Organization_Bank_Details,
              attributes: { exclude: ['organization_id'] },
            },
            {
              model: MCountries,
              attributes: ['id', 'name', 'std_code'],
            },
          ],
        },
        {
          model: Employee,
          as: 'createdByEmployee',
          attributes: ['id', 'employee_name'],
        },
        {
          model: MBanks,
          attributes: ['id', 'name'],
          as: 'bank',
        },
        {
          model: MPayment_Types,
          attributes: ['id', 'name'],
          as: 'paymentType',
        },
      ],
      transaction,
    })
    if (!receipt) {
      throw new Error('Receipt not found')
    }
    return receipt
  },


}
