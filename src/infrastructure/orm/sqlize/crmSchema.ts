/**
 * Database (schema) that owns the CRM tables (employee, customer, contact and the shared masters).
 * Models of those tables are only references in hrms-backend: they point at this schema, they are not copied
 * into the HRMS database. Read at class definition time, so the env must be loaded first (`-r dotenv-safe/config`).
 */
export const CRM_SCHEMA = process.env['CRM_DB_NAME'] as string
