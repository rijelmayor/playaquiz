# DW AdSign Accounting Portal V15

## Scope

This version redesigns the Accounting portal only. Sales, Admin and Production components are not intentionally changed.

## Accounting rules

- Accepted quotations are the source of approved contract/revenue value.
- Superseded/draft/sent/rejected quotations are not treated as approved revenue.
- Customer payments come from `payments` where `status = received`.
- Actual production costs come from material, labor and delivery records; the portal does not use `fund_releases` for accounting calculations.
- Job-linked accounting expenses are treated separately from office/general expenses.
- Commission releases are treated as cash outflows; pending commission remains visible separately.
- Receivables are accepted contract value less received customer payments, never based on quotation status alone.
- Cash position is opening cash/bank plus collections less paid job costs, office expenses and commission payouts through the selected end date.

## Dashboard

- Current cash position
- Customer receivables
- Approved revenue
- Payments received
- Client/job expenses
- Office expenses
- Estimated period profit
- Pending commissions
- Collection trend graph
- Revenue/cost/profit graph
- Expense breakdown
- Receivables by client
- Financial snapshot with column totals

## Reports

- Financial Summary
- Customer Payments
- Receivables
- Expenses
- Job Profitability
- Commission
- Monthly Financial Performance

All reports have date filters and PDF download. The monthly PDF is a consolidated report containing monthly performance, job profitability, payments, expenses and commissions.

## PDF

API route: `/api/accounting/report`

The PDF uses the DW AdSign logo from `public/dwlogo.jpg` and the current company information from `quotation_settings`.
