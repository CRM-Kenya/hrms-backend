# hrms-backend

GT-Kenya HRMS backend: HRMS (`/api/v1/hrms/*`), leave (`leave-plans`, `leave-request`, `/employee/:id/leave-balance*`) and payroll (`emp-*`, `payroll-reports`, `final-settlement`, payslip mails) APIs.
Same layering and stack as `crm-api` (Express + sequelize-typescript, MySQL). Employee master data code stays in `crm-api`.

- Database: `DB_NAME` (HRMS-owned tables) and `CRM_DB_NAME` (employee, customer, contact and shared master tables owned by crm-api; the models for those tables are references with `schema = CRM_DB_NAME`)
- Connection: `DB_HOST`, `DB_USER`, `DB_PWD`, `DB_PORT` in `.env`
- Auth: same JWT as crm-api (login stays in crm-api)
- Frontend: unchanged. crm-api forwards the HRMS paths to this service (`HRMS_API_URL` in crm-api `.env`)

```
npm install
npm run start:dev   # http://localhost:3006
npm run build && npm start
```
