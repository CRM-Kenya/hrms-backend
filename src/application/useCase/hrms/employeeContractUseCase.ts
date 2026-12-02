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
