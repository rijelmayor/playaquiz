import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/shared/PortalShell";
import { renderPortal } from "@/components/shared/renderPortal";
import { AccountingWorkspace, type AccountingCommission, type AccountingExpense, type AccountingJob, type AccountingPayment, type MonthlyPoint, type ProductionCost } from "@/components/accounting/AccountingWorkspace";

export default async function AccountingPortal() {
  return renderPortal("Accounting", async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("No signed-in session was found for this request.");
    const { data: accountingUser } = await supabase.from("users").select("user_id, name").eq("auth_id", session.user.id).single();
    if (!accountingUser) throw new Error("The signed-in account is not linked to an Accounting user record.");

    const [jobsResult, quotesResult, expensesResult, openingResult, settingsResult] = await Promise.all([
      supabase.from("jobs").select("job_id,job_name,created_at,status,quoted_value,final_value,client_id,clients(name),job_orders(job_order_id,actual_materials_cost,actual_labor_cost,actual_logistics_cost,production_stage),payments(payment_id,amount,status,type,paid_date,reference_no),job_commissions(commission_id,agent_id,amount,status,paid_date,users(name))").eq("cancelled", false),
      supabase.from("quotations").select("quotation_id,job_id,total,quotation_status,supersedes_quotation_id,created_at,version").eq("quotation_status", "accepted").order("version", { ascending: false }),
      supabase.from("accounting_expenses").select("expense_id,job_id,category,description,payee,amount,status,expense_date,reference_no,jobs(clients(name))").order("expense_date", { ascending: false }),
      supabase.from("accounting_opening_balances").select("period_start,cash_on_hand,bank_balance,opening_receivables,opening_payables").order("period_start", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("quotation_settings").select("company_name,company_address,company_contact,email_address").eq("id", 1).maybeSingle()
    ]);
    if (jobsResult.error) throw new Error(`Accounting jobs query failed: ${jobsResult.error.message}`);
    if (quotesResult.error) throw new Error(`Accepted quotation query failed: ${quotesResult.error.message}`);
    if (expensesResult.error) throw new Error(`Accounting expense query failed: ${expensesResult.error.message}`);
    if (openingResult.error) throw new Error(`Opening balance query failed: ${openingResult.error.message}`);

    const acceptedQuoteByJob = new Map<string, any>();
    for (const q of quotesResult.data ?? []) if (q.job_id && !acceptedQuoteByJob.has(q.job_id)) acceptedQuoteByJob.set(q.job_id, q);
    const jobIds = (jobsResult.data ?? []).map((j:any)=>j.job_id);
    const orders = (jobsResult.data ?? []).flatMap((j:any)=>(j.job_orders||[]));
    const orderIds = orders.map((o:any)=>o.job_order_id).filter(Boolean);

    const [materialsResult,laborResult,deliveriesResult,releasesResult] = await Promise.all([
      orderIds.length ? supabase.from("job_order_materials").select("material_id,job_order_id,material_name,actual_qty,actual_unit_cost,created_at,updated_at,status").in("job_order_id",orderIds) : Promise.resolve({data:[],error:null} as any),
      orderIds.length ? supabase.from("job_order_labor_logs").select("labor_log_id,job_order_id,worker_name,task,amount,work_date,created_at").in("job_order_id",orderIds) : Promise.resolve({data:[],error:null} as any),
      orderIds.length ? supabase.from("job_order_deliveries").select("delivery_id,job_order_id,actual_cost,created_at,delivered_at,status").in("job_order_id",orderIds) : Promise.resolve({data:[],error:null} as any),
      jobIds.length ? supabase.from("commission_releases").select("release_id,commission_id,job_id,agent_id,released_amount,released_at").in("job_id",jobIds) : Promise.resolve({data:[],error:null} as any)
    ]);
    if (materialsResult.error) throw new Error(`Material cost query failed: ${materialsResult.error.message}`);
    if (laborResult.error) throw new Error(`Labor cost query failed: ${laborResult.error.message}`);
    if (deliveriesResult.error) throw new Error(`Logistics cost query failed: ${deliveriesResult.error.message}`);
    if (releasesResult.error) throw new Error(`Commission release query failed: ${releasesResult.error.message}`);

    const jobByOrder = new Map<string, any>();
    for (const j of jobsResult.data ?? []) for (const o of j.job_orders ?? []) jobByOrder.set(o.job_order_id, j);
    const releaseByCommission = new Map<string,number>();
    for (const r of releasesResult.data ?? []) releaseByCommission.set(r.commission_id,(releaseByCommission.get(r.commission_id)||0)+Number(r.released_amount||0));

    const expenseRows: AccountingExpense[] = (expensesResult.data ?? []).map((e:any)=>({ expense_id:e.expense_id,job_id:e.job_id,client_name:e.jobs?.clients?.name||"Company expense",category:e.category,description:e.description,payee:e.payee,amount:Number(e.amount||0),status:e.status,expense_date:e.expense_date,reference_no:e.reference_no }));
    const postedExpenseByJob = new Map<string,number>();
    for(const e of expenseRows) if(e.job_id && e.status!=="void") postedExpenseByJob.set(e.job_id,(postedExpenseByJob.get(e.job_id)||0)+e.amount);

    const productionCosts: ProductionCost[] = [];
    for(const m of materialsResult.data ?? []) { const j=jobByOrder.get(m.job_order_id); const amount=Number(m.actual_qty||0)*Number(m.actual_unit_cost||0); if(j&&amount>0) productionCosts.push({id:m.material_id,job_id:j.job_id,client_name:j.clients?.name||"Unknown",category:"materials",description:m.material_name||"Material",amount,date:(m.updated_at||m.created_at||"").slice(0,10)}); }
    for(const l of laborResult.data ?? []) { const j=jobByOrder.get(l.job_order_id); const amount=Number(l.amount||0); if(j&&amount>0) productionCosts.push({id:l.labor_log_id,job_id:j.job_id,client_name:j.clients?.name||"Unknown",category:"labor",description:[l.worker_name,l.task].filter(Boolean).join(" — ")||"Labor",amount,date:(l.work_date||l.created_at||"").slice(0,10)}); }
    for(const d of deliveriesResult.data ?? []) { const j=jobByOrder.get(d.job_order_id); const amount=Number(d.actual_cost||0); if(j&&amount>0) productionCosts.push({id:d.delivery_id,job_id:j.job_id,client_name:j.clients?.name||"Unknown",category:"logistics",description:"Delivery / logistics",amount,date:(d.delivered_at||d.created_at||"").slice(0,10)}); }

    const jobs: AccountingJob[] = (jobsResult.data ?? []).map((j:any)=>{
      const q=acceptedQuoteByJob.get(j.job_id); const jo=j.job_orders?.[0]||{}; const contract=Number(q?.total ?? j.final_value ?? j.quoted_value ?? 0);
      const received=(j.payments||[]).filter((p:any)=>p.status==="received").reduce((s:number,p:any)=>s+Number(p.amount||0),0);
      const materials=jo.actual_materials_cost==null ? productionCosts.filter(p=>p.job_id===j.job_id&&p.category==="materials").reduce((s,p)=>s+p.amount,0) : Number(jo.actual_materials_cost||0);
      const labor=jo.actual_labor_cost==null ? productionCosts.filter(p=>p.job_id===j.job_id&&p.category==="labor").reduce((s,p)=>s+p.amount,0) : Number(jo.actual_labor_cost||0);
      const logistics=jo.actual_logistics_cost==null ? productionCosts.filter(p=>p.job_id===j.job_id&&p.category==="logistics").reduce((s,p)=>s+p.amount,0) : Number(jo.actual_logistics_cost||0);
      const commissions=(j.job_commissions||[]).filter((c:any)=>c.status!=="void").reduce((s:number,c:any)=>s+Number(c.amount||0),0);
      const released=(j.job_commissions||[]).reduce((s:number,c:any)=>s+(releaseByCommission.get(c.commission_id)||0),0);
      const other=postedExpenseByJob.get(j.job_id)||0; const cost=materials+labor+logistics+other+commissions; const profit=contract-cost;
      return {job_id:j.job_id,job_name:j.job_name||"Project",client_name:j.clients?.name||"Unknown",status:j.status,created_at:j.created_at,contract_value:contract,received,receivable:Math.max(0,contract-received),materials,labor,logistics,posted_expenses:other,commission:commissions,commission_released:released,actual_cost:cost,profit,margin:contract?profit/contract*100:0,production_stage:jo.production_stage||"—"};
    });

    const payments: AccountingPayment[]=(jobsResult.data??[]).flatMap((j:any)=>(j.payments||[]).map((p:any)=>({payment_id:p.payment_id,job_id:j.job_id,client_name:j.clients?.name||"Unknown",amount:Number(p.amount||0),type:p.type,paid_date:p.paid_date,reference_no:p.reference_no||null})));
    const commissions: AccountingCommission[]=(jobsResult.data??[]).flatMap((j:any)=>(j.job_commissions||[]).filter((c:any)=>c.status!=="void").map((c:any)=>({commission_id:c.commission_id,job_id:j.job_id,client_name:j.clients?.name||"Unknown",agent_name:c.users?.name||"Sales agent",amount:Number(c.amount||0),status:c.status,paid_date:c.paid_date||null})));

    const now=new Date(); const monthly: MonthlyPoint[]=[];
    for(let i=11;i>=0;i--){ const d=new Date(now.getFullYear(),now.getMonth()-i,1); const key=d.toISOString().slice(0,7); const monthJobs=jobs.filter(j=>j.created_at.slice(0,7)===key); const collectionValue=payments.filter(p=>(p.paid_date||"").slice(0,7)===key&&p.amount>0).reduce((s,p)=>s+p.amount,0); const client=productionCosts.filter(p=>p.date.slice(0,7)===key).reduce((s,p)=>s+p.amount,0)+expenseRows.filter(e=>e.job_id&&e.status!=="void"&&e.expense_date.slice(0,7)===key).reduce((s,e)=>s+e.amount,0); const office=expenseRows.filter(e=>!e.job_id&&e.status!=="void"&&e.expense_date.slice(0,7)===key).reduce((s,e)=>s+e.amount,0); const comm=commissions.filter(c=>(c.paid_date||"").slice(0,7)===key&&c.status==="paid").reduce((s,c)=>s+c.amount,0); const revenue=monthJobs.reduce((s,j)=>s+j.contract_value,0); monthly.push({month:key,revenue,collections:collectionValue,clientExpenses:client,officeExpenses:office,commissions:comm,profit:revenue-client-comm}); }

    const opening=openingResult.data ? {period_start:openingResult.data.period_start,cash_on_hand:Number(openingResult.data.cash_on_hand||0),bank_balance:Number(openingResult.data.bank_balance||0),opening_receivables:Number(openingResult.data.opening_receivables||0),opening_payables:Number(openingResult.data.opening_payables||0)} : null;
    return <PortalShell active="/accounting" eyebrow="Accounting portal" title="Financial control center" roleLabel="Accounting" personName={accountingUser.name}>
      <AccountingWorkspace jobs={jobs} payments={payments} expenses={expenseRows} productionCosts={productionCosts} commissions={commissions} openingBalance={opening} monthly={monthly} company={{name: settingsResult.data?.company_name || "Delight Works Advertising Signages", address: settingsResult.data?.company_address || "", contact: settingsResult.data?.company_contact || "", email: settingsResult.data?.email_address || ""}}/>
    </PortalShell>;
  });
}
