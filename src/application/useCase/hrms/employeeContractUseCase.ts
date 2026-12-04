import { Transaction } from 'sequelize'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import {
  mySqlEmployeeContractRepoPort,
  TEmployeeContractUpdate,
} from '@/application/port/mysql/hrms/mySqlEmployeeContractRepoPort'
import { Contract_Type } from '@/infrastructure/configs/constants/enums'

type TContractColumnKey = 'code' | 'contract_start_date' | 'contract_end_date' | 'emp_contract_type'

const CONTRACT_DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']

export const EMPLOYEE_CONTRACT_TEMPLATE_FILE_NAME = 'bulk-upload-contract-plan-template.csv'

export const EMPLOYEE_CONTRACT_BULK_COLUMNS: TBulkUploadColumn<TContractColumnKey>[] = [
  {
    key: 'code',
    header: 'Employee_Code (Staff ID)',
    aliases: ['Employee Code', 'Staff ID', 'Employee_Code'],
    required: true,
  },
  {
    key: 'contract_start_date',
    header: 'Contract start date (DD/MM/YYYY)',
    aliases: ['Contract start date', 'Start date'],
    required: true,
  },
  {
    key: 'contract_end_date',
    header: 'Contract end date (DD/MM/YYYY)',
    aliases: ['Contract end date', 'End date'],
    required: true,
  },
  {
    key: 'emp_contract_type',
    header: 'Contract Type',
    aliases: ['Type'],
    required: true,
  },
]

const header = (key: TContractColumnKey) =>
  EMPLOYEE_CONTRACT_BULK_COLUMNS.find((column) => column.key === key)!.header

export const employeeContractBulkTemplateUseCase = () => ({
  fileName: EMPLOYEE_CONTRACT_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(EMPLOYEE_CONTRACT_BULK_COLUMNS),
})

/**
 * Updates contract type, contract start date and contract end date of employees from a CSV / XLSX file.
 * Employees are matched by employee code. Invalid rows are reported and skipped, valid rows are updated.
 */
export const employeeContractBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; updatedBy?: number },
  employeeContractRepo: mySqlEmployeeContractRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, EMPLOYEE_CONTRACT_BULK_COLUMNS)

  // Employee codes are compared case-insensitively, same as the database collation
  const rowsByCode = new Map<string, number[]>()
  for (const row of rows) {
    const code = bulkCell.text(row.values.code, header('code'))
    if (!code) continue
    const codeRows = rowsByCode.get(code.toLowerCase()) ?? []
    codeRows.push(row.rowNumber)
    rowsByCode.set(code.toLowerCase(), codeRows)
  }

  const employees = await employeeContractRepo.findByCodes([...rowsByCode.keys()], transaction)
  const employeeIdByCode = new Map(employees.map((employee) => [employee.code.toLowerCase(), employee.id]))

  const contractTypes = Object.values(Contract_Type)

  const mapRow = (row: TBulkUploadRow<TContractColumnKey>) => {
    const { values } = row
    const code = bulkCell.text(values.code, header('code'), true)!
    const codeKey = code.toLowerCase()

    // A code repeated in the file is ambiguous, so none of its rows are applied
    const codeRows = rowsByCode.get(codeKey)!
    if (codeRows.length > 1) {
      throw new BulkUploadRowError(
        `Employee code is repeated in the file (rows ${codeRows.join(', ')})`,
        header('code'),
        code,
      )
    }

    const employeeId = employeeIdByCode.get(codeKey)
    if (!employeeId) {
      throw new BulkUploadRowError('Employee not found for this employee code', header('code'), code)
    }

    const contractType = bulkCell.enum(values.emp_contract_type, header('emp_contract_type'), contractTypes, true)!
    const startDate = bulkCell.date(
      values.contract_start_date,
      header('contract_start_date'),
      CONTRACT_DATE_FORMATS,
      true,
    )!
    const endDate = bulkCell.date(values.contract_end_date, header('contract_end_date'), CONTRACT_DATE_FORMATS)

    if (endDate && endDate < startDate) {
      throw new BulkUploadRowError(
        'Contract end date must be on or after contract start date',
        header('contract_end_date'),
        values.contract_end_date,
      )
    }

    const data: TEmployeeContractUpdate = {
      emp_contract_type: contractType,
      contract_start_date: startDate,
      contract_end_date: endDate,
      updated_by: options.updatedBy,
    }
    return { employeeId, data }
  }

  return processBulkUpload({
    rows,
    mapRow,
    persistRow: ({ data }) => employeeContractRepo.updateContract(data.employeeId, data.data, transaction),
    dryRun: options.dryRun,
  })
}

// ---------------------------------------------------------------------------------------------
// Bulk extend employee contracts
// ---------------------------------------------------------------------------------------------

type TExtendColumnKey = 'code' | 'contract_end_date' | 'reason' | 'approval_workflow' | 'letter_template'

export const EMPLOYEE_CONTRACT_EXTEND_TEMPLATE_FILE_NAME = 'bulk-extend-employee-contracts-template.csv'

export const EMPLOYEE_CONTRACT_EXTEND_COLUMNS: TBulkUploadColumn<TExtendColumnKey>[] = [
  { key: 'code', header: 'Staff ID', aliases: ['Employee Code', 'Employee_Code'], required: true },
  {
    key: 'contract_end_date',
    header: 'Contract End Date (DD/MM/YYYY)',
    aliases: ['Contract End Date', 'New end date'],
    required: true,
  },
  { key: 'reason', header: 'Reason', required: true },
  {
    key: 'approval_workflow',
    header: 'Approval Workflow (Y/N)',
    aliases: ['Approval Workflow'],
    required: true,
  },
  { key: 'letter_template', header: 'Letter Template', required: true },
]

const extendHeader = (key: TExtendColumnKey) => EMPLOYEE_CONTRACT_EXTEND_COLUMNS.find((c) => c.key === key)!.header

export const employeeContractExtendTemplateUseCase = () => ({
  fileName: EMPLOYEE_CONTRACT_EXTEND_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(EMPLOYEE_CONTRACT_EXTEND_COLUMNS),
})

/**
 * Extends the contract end date of employees from a CSV / XLSX file. Employees are matched by Staff ID.
 * Approval Workflow = Y creates a pending extension request, N applies the new end date at once.
 * Only contracts that have an end date can be extended, and the new end date must be later than the current one.
 */
export const employeeContractExtendUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; updatedBy: number },
  employeeContractRepo: mySqlEmployeeContractRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, EMPLOYEE_CONTRACT_EXTEND_COLUMNS)

  const rowsByCode = new Map<string, number[]>()
  for (const row of rows) {
    const code = bulkCell.text(row.values.code, extendHeader('code'))
    if (!code) continue
    const codeRows = rowsByCode.get(code.toLowerCase()) ?? []
    codeRows.push(row.rowNumber)
    rowsByCode.set(code.toLowerCase(), codeRows)
  }

  const periods = await employeeContractRepo.findPeriodsByCodes([...rowsByCode.keys()], transaction)
  const periodByCode = new Map(periods.map((p) => [p.code.toLowerCase(), p]))

  const mapRow = (row: TBulkUploadRow<TExtendColumnKey>) => {
    const { values } = row
    const code = bulkCell.text(values.code, extendHeader('code'), true)!
    const codeRows = rowsByCode.get(code.toLowerCase())!
    if (codeRows.length > 1) {
      throw new BulkUploadRowError(
        `Staff ID is repeated in the file (rows ${codeRows.join(', ')})`,
        extendHeader('code'),
        code,
      )
    }

    const period = periodByCode.get(code.toLowerCase())
    if (!period) throw new BulkUploadRowError('Employee not found for this Staff ID', extendHeader('code'), code)

    const newEnd = bulkCell.date(
      values.contract_end_date,
      extendHeader('contract_end_date'),
      CONTRACT_DATE_FORMATS,
      true,
    )!
    if (!period.contract_end_date) {
      throw new BulkUploadRowError(
        'This contract is open ended, so it has no end date to extend',
        extendHeader('code'),
        code,
      )
    }
    if (newEnd <= period.contract_end_date) {
      throw new BulkUploadRowError(
        `Contract End Date must be later than the current end date (${period.contract_end_date})`,
        extendHeader('contract_end_date'),
        values.contract_end_date,
      )
    }

    const reason = bulkCell.text(values.reason, extendHeader('reason'), true)!
    const workflow = bulkCell.enum(values.approval_workflow, extendHeader('approval_workflow'), ['Y', 'N'], true)!
    const letterTemplate = bulkCell.text(values.letter_template, extendHeader('letter_template'), true)!

    return {
      employeeId: period.id,
      proposedEndDate: newEnd,
      details: `${reason}\nLetter template: ${letterTemplate}`,
      status: (workflow === 'Y' ? 'pending' : 'effected') as 'pending' | 'effected',
      createdBy: options.updatedBy,
    }
  }

  return processBulkUpload({
    rows,
    mapRow,
    persistRow: ({ data }) => employeeContractRepo.createExtension(data, transaction),
    dryRun: options.dryRun,
  })
}
