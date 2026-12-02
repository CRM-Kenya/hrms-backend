export const payrollHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Grant Thornton Payslip</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; }
    table { width: 100%; border-collapse: collapse; }
    .payslip { width: 100%; max-width: 680px; margin: 0 auto; padding: 16px 14px; font-size: 11px; line-height: 1.35; }
    .header { margin-bottom: 4px; text-align: center; }
    .logo { display: block; width: 180px; max-width: 100%; height: auto; margin: 0 auto 8px; }
    .organization-name { font-size: 13px; font-weight: 700; line-height: 17px; text-transform: uppercase; }
    .organization-detail { font-size: 11px; line-height: 15px; }
    .divider { border: 0; border-top: 1px solid #000; margin: 8px 0; }
    .columns { display: flex; gap: 20px; }
    .column { flex: 1; min-width: 0; }
    .employee-row { display: flex; gap: 8px; margin-bottom: 2px; }
    .employee-label { min-width: 95px; }
    .employee-value { font-weight: 700; }
    th, td { padding: 2px 0; }
    th { font-weight: 700; }
    .panel-title { text-align: left; }
    .money { width: {{money_column_width}}; text-align: right; white-space: nowrap; }
    .usd-col { display: {{usd_col_display}}; }
    .money-table tbody tr:nth-child(odd) { background: #f2f2f2; }
    .bold { font-weight: 700; }
    .summary-columns { margin: 20px 0; }
    .summary-box { padding: 4px 0; border-top: 1px solid #000; border-bottom: 1px solid #000; }
    .footer { margin-top: 8px; color: #666; font-size: 10px; font-style: italic; text-align: center; }

    @media print {
      @page { size: A4; margin: 12mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }

    @media (max-width: 600px) {
      .columns { display: block; }
      .column + .column { margin-top: 16px; }
    }
  </style>
</head>
<body>
  <main class="payslip">
    <header class="header">
      <img class="logo" src="{{org_logo_url}}" alt="Company Logo">
      <div class="organization-name">{{organization_name}}</div>
      <div class="organization-detail">{{company_address_line}}</div>
      <div class="organization-detail">{{company_phone}}</div>
    </header>

    <hr class="divider">

    <section class="columns">
      <div class="column">
        <div class="employee-row"><span class="employee-label">Name</span><span class="employee-value">{{employee_name}}</span></div>
        <div class="employee-row"><span class="employee-label">Job Title</span><span class="employee-value">{{job_title}}</span></div>
        <div class="employee-row"><span class="employee-label">Employee ID</span><span class="employee-value">{{employee_id}}</span></div>
        <div class="employee-row"><span class="employee-label">PIN</span><span class="employee-value">{{pin}}</span></div>
        <div class="employee-row"><span class="employee-label">SHIF</span><span class="employee-value">{{shif}}</span></div>
        <div class="employee-row"><span class="employee-label">NSSF</span><span class="employee-value">{{nssf}}</span></div>
      </div>
      <div class="column">
        <div class="employee-row"><span class="employee-label">Dept. / Region</span><span class="employee-value">{{department}}</span></div>
        <div class="employee-row"><span class="employee-label">Payment Mode</span><span class="employee-value">{{payment_mode}}</span></div>
        <div class="employee-row"><span class="employee-label">Bank Name</span><span class="employee-value">{{bank_name}}</span></div>
        <div class="employee-row"><span class="employee-label">Bank Branch</span><span class="employee-value">{{bank_branch}}</span></div>
        <div class="employee-row"><span class="employee-label">Bank Acc</span><span class="employee-value">{{bank_account}}</span></div>
        <div class="employee-row"><span class="employee-label">Payroll Month</span><span class="employee-value">{{payroll_month}}</span></div>
      </div>
    </section>

    <hr class="divider">

    <section class="columns">
      <div class="column">
        <table class="money-table">
          <thead>
            <tr>
              <th class="panel-title">EARNINGS/BENEFITS</th>
              <th class="money">KES</th>
              <th class="money usd-col">{{usd_currency_header}}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Basic Pay</td>
              <td class="money bold">{{basic_pay_kes}}</td>
              <td class="money bold usd-col">{{basic_pay_usd}}</td>
            </tr>
            {{additional_earnings_rows}}
          </tbody>
        </table>
      </div>

      <div class="column">
        <table class="money-table">
          <thead>
            <tr>
              <th class="panel-title">DEDUCTIONS</th>
              <th class="money">KES</th>
              <th class="money usd-col">{{usd_currency_header}}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>P.A.Y.E.</td>
              <td class="money bold">{{paye_kes}}</td>
              <td class="money bold usd-col">{{paye_usd}}</td>
            </tr>
            <tr>
              <td>N.S.S.F.</td>
              <td class="money">{{nssf_kes}}</td>
              <td class="money usd-col">{{nssf_usd}}</td>
            </tr>
            <tr>
              <td>Housing Levy</td>
              <td class="money">{{housing_levy_kes}}</td>
              <td class="money usd-col">{{housing_levy_usd}}</td>
            </tr>
            <tr>
              <td>S.H.I.F.</td>
              <td class="money">{{shif_kes}}</td>
              <td class="money usd-col">{{shif_usd}}</td>
            </tr>
            {{additional_deduction_rows}}
            <tr>
              <td class="bold">Total Deductions</td>
              <td class="money bold">{{total_deductions_kes}}</td>
              <td class="money bold usd-col">{{total_deductions_usd}}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="columns summary-columns">
      <div class="column summary-box">
        <table>
          <tbody>
            <tr>
              <td class="bold">Gross Pay</td>
              <td class="money bold">{{gross_pay_kes}}</td>
              <td class="money bold usd-col">{{gross_pay_usd}}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="column summary-box">
        <table>
          <tbody>
            <tr>
              <td class="bold">Net Pay</td>
              <td class="money bold">{{net_pay_kes}}</td>
              <td class="money bold usd-col">{{net_pay_usd}}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="columns">
      <div class="column">
        <table class="money-table">
          <thead>
            <tr>
              <th class="panel-title">EMPLOYER'S CONTRIBUTIONS</th>
              <th class="money">KES</th>
              <th class="money usd-col">{{usd_currency_header}}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>N.S.S.F.</td>
              <td class="money">{{org_nssf_kes}}</td>
              <td class="money usd-col">{{org_nssf_usd}}</td>
            </tr>
            <tr>
              <td>Housing Levy</td>
              <td class="money">{{org_housing_kes}}</td>
              <td class="money usd-col">{{org_housing_usd}}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="column">
        <table class="money-table">
          <thead>
            <tr>
              <th class="panel-title">OTHER INFORMATION</th>
              <th class="money">KES</th>
              <th class="money usd-col">{{usd_currency_header}}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Forex Rate</td>
              <td class="money">{{other_info_forex_kes}}</td>
              <td class="money usd-col">{{other_info_forex_usd}}</td>
            </tr>
            <tr>
              <td>Housing Levy (Relief)</td>
              <td class="money">{{relief_housing_kes}}</td>
              <td class="money usd-col">{{relief_housing_usd}}</td>
            </tr>
            <tr>
              <td>S.H.I.F. (Relief)</td>
              <td class="money">{{relief_shif_kes}}</td>
              <td class="money usd-col">{{relief_shif_usd}}</td>
            </tr>
            <tr>
              <td>N.S.S.F. (Relief)</td>
              <td class="money">{{relief_nssf_kes}}</td>
              <td class="money usd-col">{{relief_nssf_usd}}</td>
            </tr>
            <tr>
              <td>Tax Relief</td>
              <td class="money">{{tax_relief_kes}}</td>
              <td class="money usd-col">{{tax_relief_usd}}</td>
            </tr>
            <tr>
              <td class="bold">Gross Taxable</td>
              <td class="money bold">{{gross_taxable_kes}}</td>
              <td class="money bold usd-col">{{gross_taxable_usd}}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <hr class="divider">
    <footer class="footer">This is a system generated payslip</footer>
  </main>
</body>
</html>`
