import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, BookOpen, Video, FileText, ClipboardList, Users, FileCheck,
  BarChart3, Menu, X, GraduationCap, Wallet, Bell, ShieldCheck, Clipboard,
  Settings, Download, Layers, CreditCard, RefreshCw, AlertCircle, CheckCircle2,
  ShoppingBag, Package, Plus, Pencil, Trash2, Search
} from "lucide-react";

const adminSections = [
  { id:"overview",label:"Overview",icon:LayoutDashboard },{ id:"academic",label:"Academic Structure",icon:BookOpen },
  { id:"videos",label:"Video Lectures",icon:Video },{ id:"materials",label:"Study Materials",icon:FileText },
  { id:"mcqs",label:"MCQ Management",icon:ClipboardList },{ id:"students",label:"Student Management",icon:Users },
  { id:"exams",label:"Exams",icon:FileCheck },{ id:"performance",label:"Performance",icon:BarChart3 },
  { id:"analytics",label:"Analytics",icon:Layers },{ id:"subscriptions",label:"Subscriptions",icon:CreditCard },
   { id:"shop",label:"HOLOS Shop",icon:ShoppingBag },
  { id:"payments",label:"Payments & Revenue",icon:Wallet },{ id:"notifications",label:"Notifications",icon:Bell },
  { id:"approvals",label:"Content Approval",icon:ShieldCheck },{ id:"activity",label:"Activity Logs",icon:Clipboard },
  { id:"reports",label:"Reports & Export",icon:Download },{ id:"settings",label:"System Settings",icon:Settings }
];
const titles={analytics:"Analytics Dashboard",subscriptions:"Subscription Management",payments:"Payments & Revenue",notifications:"Notifications Centre",approvals:"Content Approval",activity:"Admin Activity Logs",reports:"Reports & Export",settings:"System Settings"};
const descriptions={
 payments:"No payment transaction table or payment gateway is configured in this project. Revenue is intentionally not estimated.",
 activity:"Historical admin actions are not currently captured in a dedicated audit table. No fabricated activity is displayed.",
 settings:"Core Supabase credentials and security settings are managed outside the client app. Backup/restore is not enabled from this screen."
};
function Panel({children}){return <div className="admin-feature-card">{children}</div>}
function Stat({label,value,sub}){return <div className="admin-stat"><span>{label}</span><strong>{value}</strong><small>{sub||"Live Supabase data"}</small></div>}
function csvDownload(name, rows){
 if(!rows.length)return;
 const keys=Object.keys(rows[0]); const quote=v=>`"${String(v??"").replaceAll('"','""')}"`;
 const csv=[keys.map(quote).join(","),...rows.map(r=>keys.map(k=>quote(r[k])).join(","))].join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})); const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
function LiveAnalytics({supabase}){
 const [data,setData]=useState(null),[error,setError]=useState(""),[membershipWarning,setMembershipWarning]=useState(""),[busy,setBusy]=useState(true);
 async function load(){setBusy(true);setError("");setMembershipWarning("");try{
  const specs=[["students",supabase.from("profiles").select("id",{count:"exact",head:true})],["courses",supabase.from("courses").select("id",{count:"exact",head:true})],["subjects",supabase.from("subjects").select("id",{count:"exact",head:true})],["mcqs",supabase.from("mcqs").select("id",{count:"exact",head:true})],["exams",supabase.from("exams").select("id",{count:"exact",head:true})],["memberships",supabase.rpc("admin_list_memberships")]];
  const results=await Promise.all(specs.map(async([k,q])=>[k,await q]));
  const next={};for(const[k,r]of results){if(k==="memberships"&&r.error){next[k]={count:null,data:[]};setMembershipWarning(r.error.message);continue;}if(r.error){if(k==="exams"){next[k]={count:0,data:[]};continue;}throw r.error;}next[k]={count:r.count??(r.data||[]).length,data:r.data||[]};}
  setData(next);
 }catch(e){setError(e.message||"Unable to load analytics. Check table names and Supabase permissions.");}finally{setBusy(false)}}
 useEffect(()=>{load()},[]);
 if(busy)return <Panel>Loading live analytics…</Panel>;
 if(error)return <Panel><p className="admin-error"><AlertCircle size={18}/>{error}</p><button className="admin-action" onClick={load}><RefreshCw size={16}/> Retry</button></Panel>;
 const active=data.memberships.count===null?"—":(data.memberships.data||[]).filter(x=>x.status==="active").length;
 return <><div className="admin-feature-intro"><Layers/><h2>Analytics Dashboard</h2><p>Counts are fetched from your connected Supabase database. No sample figures are used.</p><button className="admin-action" onClick={load}><RefreshCw size={16}/> Refresh</button></div>{membershipWarning&&<p className="admin-error">Membership statistics unavailable: {membershipWarning}. Apply the included admin-memberships-access.sql migration in Supabase.</p>}<div className="admin-stats-grid"><Stat label="Registered accounts" value={data.students.count}/><Stat label="Courses" value={data.courses.count}/><Stat label="Subjects" value={data.subjects.count}/><Stat label="MCQs" value={data.mcqs.count}/><Stat label="Exams" value={data.exams.count}/><Stat label="Active memberships" value={active}/></div></>;
}
function Subscriptions({supabase}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const [duration,setDuration]=useState("1"),[history,setHistory]=useState([]),[historyError,setHistoryError]=useState("");
 async function load(){setBusy(true);setError("");const {data,error}=await supabase.rpc("admin_list_memberships");if(error)setError(error.message);else setRows(data||[]);setBusy(false)}
 async function loadHistory(){const {data,error}=await supabase.rpc("admin_list_subscription_history");if(error)setHistoryError(error.message);else{setHistory(data||[]);setHistoryError("")}}
 useEffect(()=>{load();loadHistory()},[]);
 async function change(id,patch){setError("");const {error}=await supabase.rpc("admin_update_membership_v6",{p_membership_id:id,p_plan:patch.plan??null,p_status:patch.status??null,p_duration_months:patch.duration??null});if(error)setError(error.message);else{await load();await loadHistory()}}
 return <><div className="admin-feature-intro"><CreditCard/><h2>Subscription Management</h2><p>Manage Free, Premium and Pro memberships, validity and status. Online payments and automatic renewals remain disabled until a verified payment gateway is deployed.</p><button className="admin-action" onClick={()=>{load();loadHistory()}}><RefreshCw size={16}/> Refresh</button></div><Panel>{error&&<p className="admin-error">{error}</p>}<label className="admin-form">Plan duration for new assignments<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></label>{busy?"Loading memberships…":rows.length===0?"No membership records found.":<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Plan</th><th>Status</th><th>Valid until</th><th>Actions</th></tr></thead><tbody>{rows.map(r=>{const expired=r.valid_until&&new Date(r.valid_until)<new Date();return <tr key={r.id}><td>{r.full_name||r.user_id.slice(0,8)}</td><td><select aria-label="Subscription plan" value={r.plan} onChange={e=>change(r.id,{plan:e.target.value,duration:Number(duration)})}><option value="free">Free</option><option value="premium">Premium</option><option value="pro">Pro</option></select></td><td>{expired?"expired":r.status}</td><td>{r.valid_until?new Date(r.valid_until).toLocaleDateString():"—"}</td><td><button className="admin-action" onClick={()=>change(r.id,{status:r.status==="active"?"inactive":"active"})}>{r.status==="active"?"Deactivate":"Activate"}</button></td></tr>})}</tbody></table></div>}</Panel><Panel><h3>Subscription History</h3>{historyError&&<p className="admin-error">{historyError} (Run migration 006_v6_subscriptions.sql.)</p>}{history.length===0?"No subscription changes recorded yet.":<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Student ID</th><th>Action</th><th>Plan</th><th>Validity</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{new Date(h.created_at).toLocaleString()}</td><td>{h.user_id}</td><td>{h.action}</td><td>{h.plan||"—"}</td><td>{h.valid_until?new Date(h.valid_until).toLocaleDateString():"—"}</td></tr>)}</tbody></table></div>}</Panel></>;
}
function Notifications({supabase,userId}){
 const [rows,setRows]=useState([]),[title,setTitle]=useState(""),[message,setMessage]=useState(""),[important,setImportant]=useState(false),[published,setPublished]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){const {data,error}=await supabase.from("announcements").select("id,title,message,is_important,is_published,created_at").order("created_at",{ascending:false});if(error)setError(error.message);else{setRows(data||[]);setError("")}}
 useEffect(()=>{load()},[]);
 async function save(e){e.preventDefault();setBusy(true);const {error}=await supabase.from("announcements").insert({title:title.trim(),message:message.trim(),announcement_type:"general",is_important:important,is_published:published,created_by:userId});if(error)setError(error.message);else{await supabase.rpc("admin_record_activity",{p_action:"announcement_created",p_entity_type:"announcement",p_details:{title:title.trim(),published}});setTitle("");setMessage("");setImportant(false);await load()}setBusy(false)}
 async function toggle(r){const {error}=await supabase.from("announcements").update({is_published:!r.is_published}).eq("id",r.id);if(error)setError(error.message);else{await supabase.rpc("admin_record_activity",{p_action:r.is_published?"announcement_unpublished":"announcement_published",p_entity_type:"announcement",p_entity_id:r.id});load()}}
 return <><div className="admin-feature-intro"><Bell/><h2>Notifications & Announcements</h2><p>Create announcements using the existing announcements table. Published announcements are visible through the student announcements area.</p></div><Panel><form className="admin-form" onSubmit={save}><label>Title<input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Message<textarea required rows="4" value={message} onChange={e=>setMessage(e.target.value)}/></label><label className="admin-check"><input type="checkbox" checked={important} onChange={e=>setImportant(e.target.checked)}/> Mark as important</label><label className="admin-check"><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/> Publish immediately</label><button className="admin-action" disabled={busy}>{busy?"Saving…":"Create announcement"}</button></form>{error&&<p className="admin-error">{error}</p>}<h3>Existing announcements</h3>{rows.map(r=><div className="admin-row" key={r.id}><div><b>{r.title}</b><small>{r.is_published?"Published":"Draft"} · {new Date(r.created_at).toLocaleString()}</small><p>{r.message}</p></div><button className="admin-action" onClick={()=>toggle(r)}>{r.is_published?"Unpublish":"Publish"}</button></div>)}</Panel></>;
}
function ContentApproval({supabase}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState("");
 async function load(){setBusy(true);const {data,error}=await supabase.from("notes").select("id,title,is_published,is_premium,created_at").order("created_at",{ascending:false});if(error)setError(error.message);else{setRows(data||[]);setError("")}setBusy(false)}
 useEffect(()=>{load()},[]);
 async function toggle(r){const {error}=await supabase.from("notes").update({is_published:!r.is_published}).eq("id",r.id);if(error)setError(error.message);else{await supabase.rpc("admin_record_activity",{p_action:r.is_published?"note_unpublished":"note_published",p_entity_type:"note",p_entity_id:r.id});load()}}
 return <><div className="admin-feature-intro"><ShieldCheck/><h2>Content Approval</h2><p>Review legacy PDF notes and publish/unpublish them. Video and LMS material approval remains in their existing managers.</p></div><Panel>{error&&<p className="admin-error">{error}</p>}{busy?"Loading content…":rows.length===0?"No PDF notes found.":rows.map(r=><div className="admin-row" key={r.id}><div><b>{r.title}</b><small>{r.is_published?"Published":"Draft"} · {r.is_premium?"Premium":"Free"}</small></div><button className="admin-action" onClick={()=>toggle(r)}>{r.is_published?"Unpublish":"Approve & publish"}</button></div>)}</Panel></>;
}
function Reports({supabase}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function exportTable(table,columns,file){setBusy(true);setError("");let data,error;if(table==="memberships"){({data,error}=await supabase.rpc("admin_list_memberships"));if(data)data=data.map(({id,user_id,plan,status,valid_until,created_at})=>({user_id,plan,status,valid_until,created_at}));}else{({data,error}=await supabase.from(table).select(columns).limit(5000));}if(error)setError(error.message);else if(data?.length)csvDownload(file,data);else setError("No records available to export.");setBusy(false)}
 return <><div className="admin-feature-intro"><Download/><h2>Reports & Export</h2><p>Export current database records as CSV files that open in Excel.</p></div><Panel><div className="admin-export-grid"><button className="admin-action" disabled={busy} onClick={()=>exportTable("profiles","id,full_name,role,created_at","holos-students.csv")}>Export students CSV</button><button className="admin-action" disabled={busy} onClick={()=>exportTable("memberships","user_id,plan,status,valid_until,created_at","holos-memberships.csv")}>Export memberships CSV</button><button className="admin-action" disabled={busy} onClick={()=>exportTable("courses","id,name,slug,is_active","holos-courses.csv")}>Export courses CSV</button><button className="admin-action" disabled={busy} onClick={()=>exportTable("mcqs","id,chapter_id,question,is_published,is_premium,created_at","holos-mcqs.csv")}>Export MCQs CSV</button><button className="admin-action" disabled={busy} onClick={()=>exportTable("announcements","id,title,message,is_published,is_important,created_at","holos-announcements.csv")}>Export announcements CSV</button></div>{busy&&<p>Preparing export…</p>}{error&&<p className="admin-error">{error}</p>}<p className="admin-muted">Exports are limited to the first 5,000 rows per file and respect Supabase Row Level Security.</p></Panel></>;
}
function ActivityLogs({supabase}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState("");
 async function load(){setBusy(true);setError("");const {data,error}=await supabase.rpc("admin_list_activity_logs");if(error)setError(error.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[]);
 return <><div className="admin-feature-intro"><Clipboard/><h2>Admin Activity Logs</h2><p>Recorded administrator actions from the time audit logging is enabled. Earlier actions cannot be reconstructed.</p><button className="admin-action" onClick={load}><RefreshCw size={16}/> Refresh</button></div><Panel>{error?<p className="admin-error">{error}. Apply migration 004_admin_activity_logs.sql in Supabase, then refresh.</p>:busy?"Loading activity…":rows.length===0?"No admin actions have been recorded yet.":<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.action}</td><td>{r.entity_type||"—"}</td><td>{typeof r.details==="object"?JSON.stringify(r.details):String(r.details||"—")}</td></tr>)}</tbody></table></div>}</Panel></>;
}
function SystemSettings({supabase}){
 const defaults={platform_name:"HOLOS MedEdu",tagline:"Simplifying Medical Sciences",support_email:"",maintenance_mode:false,free_plan_label:"Free",premium_plan_label:"Premium",pro_plan_label:"Pro"};
 const [form,setForm]=useState(defaults),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function load(){setBusy(true);setError("");const {data,error}=await supabase.rpc("admin_get_platform_settings");if(error)setError(error.message);else if(data&&typeof data==="object")setForm({...defaults,...data});setBusy(false)}
 useEffect(()=>{load()},[]);
 async function save(e){e.preventDefault();setSaving(true);setMessage("");setError("");const {error}=await supabase.rpc("admin_save_platform_settings",{p_settings:form});if(error)setError(error.message);else{setMessage("Settings saved successfully.");await supabase.rpc("admin_record_activity",{p_action:"platform_settings_updated",p_entity_type:"platform_settings",p_details:{maintenance_mode:form.maintenance_mode}})}setSaving(false)}
 function exportSettings(){const blob=new Blob([JSON.stringify(form,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="holos-platform-settings.json";a.click();URL.revokeObjectURL(url)}
 if(busy)return <Panel>Loading platform settings…</Panel>;
 return <><div className="admin-feature-intro"><Settings/><h2>System Settings</h2><p>Owner-only platform configuration. Secrets and Supabase credentials are intentionally excluded.</p><button className="admin-action" onClick={load}><RefreshCw size={16}/> Refresh</button></div><Panel><form className="admin-form" onSubmit={save}><label>Platform name<input value={form.platform_name} onChange={e=>setForm({...form,platform_name:e.target.value})} required/></label><label>Tagline<input value={form.tagline} onChange={e=>setForm({...form,tagline:e.target.value})}/></label><label>Support email<input type="email" value={form.support_email} onChange={e=>setForm({...form,support_email:e.target.value})}/></label><h3>Subscription plan labels</h3><label>Free plan<input value={form.free_plan_label} onChange={e=>setForm({...form,free_plan_label:e.target.value})}/></label><label>Premium plan<input value={form.premium_plan_label} onChange={e=>setForm({...form,premium_plan_label:e.target.value})}/></label><label>Pro plan<input value={form.pro_plan_label} onChange={e=>setForm({...form,pro_plan_label:e.target.value})}/></label><label className="admin-check"><input type="checkbox" checked={!!form.maintenance_mode} onChange={e=>setForm({...form,maintenance_mode:e.target.checked})}/> Maintenance mode flag (does not block student access until app-wide enforcement is implemented)</label><div className="admin-actions"><button className="admin-action" disabled={saving}>{saving?"Saving…":"Save settings"}</button><button type="button" className="admin-action" onClick={exportSettings}>Export settings JSON</button></div>{message&&<p className="admin-success">{message}</p>}{error&&<p className="admin-error">{error}</p>}</form></Panel></>;
}
function PaymentsFoundation({supabase}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const [query,setQuery]=useState(""),[status,setStatus]=useState("all");
 async function load(){
  setBusy(true);setError("");
  try{
   const {data,error}=await supabase.rpc("admin_list_payment_transactions");
   if(error)throw error;
   setRows(Array.isArray(data)?data:[]);
  }catch(e){setError(e?.message||"Unable to load payment transactions.");}
  finally{setBusy(false);}
 }
 useEffect(()=>{load()},[]);
 const filtered=useMemo(()=>rows.filter(r=>{
  const matchesStatus=status==="all"||r.status===status;
  const needle=query.trim().toLowerCase();
  const matchesQuery=!needle||[r.user_id,r.provider_payment_id,r.provider_order_id,r.id,r.currency].some(v=>String(v||"").toLowerCase().includes(needle));
  return matchesStatus&&matchesQuery;
 }),[rows,query,status]);
 const captured=rows.filter(x=>x.status==="captured");
 const revenue=captured.reduce((n,x)=>n+Number(x.amount||0),0);
 const pending=rows.filter(x=>["created","authorized"].includes(x.status)).length;
 const failed=rows.filter(x=>x.status==="failed").length;
 const refunded=rows.filter(x=>x.status==="refunded").length;
 function exportRows(){
  if(!filtered.length)return;
  const columns=["created_at","user_id","provider","provider_order_id","provider_payment_id","amount","currency","status","verified_at"];
  const quote=v=>`"${String(v??"").replaceAll('"','""')}"`;
  const csv=[columns.map(quote).join(","),...filtered.map(r=>columns.map(k=>quote(r[k])).join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="holos-payment-transactions.csv";a.click();URL.revokeObjectURL(url);
 }
 const money=(paise,currency="INR")=>new Intl.NumberFormat("en-IN",{style:"currency",currency}).format(Number(paise||0)/100);
 return <>
  <div className="admin-feature-intro"><Wallet/><h2>Payments &amp; Revenue</h2><p>Payment ledger and revenue reporting. Transactions are displayed only when recorded by a trusted, server-verified payment process. Online collection is not enabled until Razorpay and server-side verification are deployed.</p><button className="admin-action" onClick={load} disabled={busy}><RefreshCw size={16}/> {busy?"Refreshing…":"Refresh"}</button></div>
  <div className="admin-stats-grid">
   <Stat label="Recorded transactions" value={rows.length} sub="Live payment ledger"/>
   <Stat label="Captured revenue" value={money(revenue)} sub="Captured transactions only"/>
   <Stat label="Pending / authorized" value={pending} sub="Awaiting final outcome"/>
   <Stat label="Failed payments" value={failed} sub="Failed ledger records"/>
   <Stat label="Refunded transactions" value={refunded} sub="Marked refunded in ledger"/>
  </div>
  <Panel>
   <div className="admin-list-toolbar">
    <label className="admin-form">Search transactions<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Student ID, payment ID or order ID"/></label>
    <label className="admin-form">Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="created">Created</option><option value="authorized">Authorized</option><option value="captured">Captured</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select></label>
    <button className="admin-action" onClick={exportRows} disabled={!filtered.length}>Export filtered CSV</button>
   </div>
   {error?<p className="admin-error">{error}. Confirm migration 005_v5_admin_settings_payments.sql has been applied.</p>:busy?"Loading payment ledger…":filtered.length===0?<p>{rows.length===0?"No payment transactions have been recorded yet. This is expected before verified gateway payments are enabled.":"No transactions match these filters."}</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Student ID</th><th>Payment reference</th><th>Amount</th><th>Status</th><th>Verified at</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString("en-IN")}</td><td>{r.user_id}</td><td>{r.provider_payment_id||r.provider_order_id||r.id}</td><td>{money(r.amount,r.currency||"INR")}</td><td><span className={`admin-payment-status status-${r.status}`}>{r.status}</span></td><td>{r.verified_at?new Date(r.verified_at).toLocaleString("en-IN"):"—"}</td></tr>)}</tbody></table></div>}
   <p className="admin-muted">Amounts are stored in the smallest currency unit (paise for INR). Refund totals are not subtracted from captured revenue unless the ledger transaction is marked refunded. No manual payment or refund action is exposed here; those must be verified server-side.</p>
  </Panel>
 </>;
}

function ShopManagement({supabase}){
 const empty={name:"",description:"",category:"Books & Study Materials",price:"",compare_at_price:"",image_url:"",stock_quantity:"0",is_active:false};
 const categories=["Books & Study Materials","Medical Equipment","Stationery","Digital Products"];
 const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null);
 const [query,setQuery]=useState(""),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 async function load(){setBusy(true);setError("");const {data,error}=await supabase.from("shop_products").select("*").order("created_at",{ascending:false});if(error)setError(error.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[]);
 function reset(){setEditing(null);setForm(empty);setNotice("")}
 function edit(r){setEditing(r.id);setForm({name:r.name||"",description:r.description||"",category:r.category||categories[0],price:String(r.price??""),compare_at_price:r.compare_at_price==null?"":String(r.compare_at_price),image_url:r.image_url||"",stock_quantity:String(r.stock_quantity??0),is_active:!!r.is_active});setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(e){
  e.preventDefault();setSaving(true);setError("");setNotice("");
  const payload={name:form.name.trim(),description:form.description.trim()||null,category:form.category,price:Number(form.price),compare_at_price:form.compare_at_price===""?null:Number(form.compare_at_price),image_url:form.image_url.trim()||null,stock_quantity:Number(form.stock_quantity),is_active:!!form.is_active,updated_at:new Date().toISOString()};
  if(!payload.name||!Number.isFinite(payload.price)||payload.price<0||!Number.isInteger(payload.stock_quantity)||payload.stock_quantity<0||(payload.compare_at_price!==null&&(!Number.isFinite(payload.compare_at_price)||payload.compare_at_price<payload.price))){setError("Check product name, price, stock quantity and compare-at price.");setSaving(false);return}
  const result=editing?await supabase.from("shop_products").update(payload).eq("id",editing):await supabase.from("shop_products").insert(payload);
  if(result.error)setError(result.error.message);else{setNotice(editing?"Product updated successfully.":"Product saved successfully.");setForm(empty);setEditing(null);await load()}setSaving(false);
 }
 async function toggle(r){setError("");const {error}=await supabase.from("shop_products").update({is_active:!r.is_active,updated_at:new Date().toISOString()}).eq("id",r.id);if(error)setError(error.message);else{setNotice(r.is_active?"Product unpublished.":"Product published in the student Shop.");await load()}}
 async function remove(r){if(!window.confirm(`Delete "${r.name}"? This cannot be undone.`))return;setError("");const {error}=await supabase.from("shop_products").delete().eq("id",r.id);if(error)setError(error.message);else{setNotice("Product deleted.");if(editing===r.id)reset();await load()}}
 const filtered=rows.filter(r=>`${r.name} ${r.category} ${r.description||""}`.toLowerCase().includes(query.trim().toLowerCase()));
 const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(v)||0);
 return <>
  <div className="admin-feature-intro"><ShoppingBag/><h2>HOLOS Shop Management</h2><p>Create and manage marketplace products, pricing, stock and publishing. Students can see products marked as published.</p><button className="admin-action" onClick={load} disabled={busy}><RefreshCw size={16}/> Refresh products</button></div>
  <Panel><h3>{editing?"Edit product":"Add a product"}</h3><form className="admin-form" onSubmit={save}>
   <label>Product name<input required maxLength="150" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Anatomy practical record"/></label>
   <label>Description<textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
   <label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
   <label>Selling price (₹)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label>
   <label>Original / compare-at price (₹)<input type="number" min="0" step="0.01" value={form.compare_at_price} onChange={e=>setForm({...form,compare_at_price:e.target.value})}/></label>
   <label>Stock quantity<input required type="number" min="0" step="1" value={form.stock_quantity} onChange={e=>setForm({...form,stock_quantity:e.target.value})}/></label>
   <label>Product image URL<input type="url" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://..."/></label>
   <label className="admin-check"><input type="checkbox" checked={form.is_active} onChange={e=>setForm({...form,is_active:e.target.checked})}/> Publish product for students</label>
   <div className="admin-actions"><button className="admin-action" disabled={saving}>{saving?"Saving…":editing?"Save changes":"Add product"}</button>{editing&&<button type="button" className="admin-action" onClick={reset}>Cancel edit</button>}</div>
  </form>{error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}</Panel>
  <Panel><div className="admin-list-toolbar"><div><h3>Product catalogue</h3><p className="admin-muted">{rows.length} product(s) in database</p></div><label className="admin-form">Search products<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name or category"/></label></div>
   {busy?"Loading products…":filtered.length===0?<p>{rows.length?"No products match your search.":"No products added yet. Add your first product above."}</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><div style={{display:"flex",alignItems:"center",gap:10}}>{r.image_url?<img src={r.image_url} alt="" style={{width:42,height:42,objectFit:"cover",borderRadius:8}}/>:<Package size={22}/>}<b>{r.name}</b></div></td><td>{r.category}</td><td>{money(r.price)}</td><td>{r.stock_quantity}</td><td>{r.is_active?"Published":"Draft"}</td><td><div className="admin-actions"><button type="button" className="admin-action" onClick={()=>edit(r)}><Pencil size={15}/> Edit</button><button type="button" className="admin-action" onClick={()=>toggle(r)}>{r.is_active?"Unpublish":"Publish"}</button><button type="button" className="admin-action" onClick={()=>remove(r)}><Trash2 size={15}/> Delete</button></div></td></tr>)}</tbody></table></div>}
  </Panel>
 </>;
}

function Placeholder({id,Icon}){return <div className="admin-placeholder admin-feature-panel"><Icon size={38}/><h2>{titles[id]}</h2><p>{descriptions[id]||"This module needs additional database tables, secure backend policies and service configuration before it can safely perform live actions."}</p><span className="admin-feature-status">Backend setup required — no mock data</span></div>}
export default function AdminWorkspace({sections={},supabase,userId}){
 const [activeSection,setActiveSection]=useState("overview"),[mobileOpen,setMobileOpen]=useState(false);
 const item=adminSections.find(x=>x.id===activeSection),Icon=item.icon;
 let content=sections[activeSection];
 if(activeSection==="analytics")content=<LiveAnalytics supabase={supabase}/>;
 if(activeSection==="subscriptions")content=<Subscriptions supabase={supabase}/>;
 if(activeSection==="shop")content=<ShopManagement supabase={supabase}/>;
 if(activeSection==="notifications")content=<Notifications supabase={supabase} userId={userId}/>;
 if(activeSection==="approvals")content=<ContentApproval supabase={supabase}/>;
 if(activeSection==="reports")content=<Reports supabase={supabase}/>;
 if(activeSection==="activity")content=<ActivityLogs supabase={supabase}/>;
 if(activeSection==="payments")content=<PaymentsFoundation supabase={supabase}/>;
 if(activeSection==="settings")content=<SystemSettings supabase={supabase}/>;
 return <div className="admin-workspace"><aside className={`admin-sidebar ${mobileOpen?"open":""}`}><div className="admin-brand"><GraduationCap size={27}/><div><strong>HOLOS MedEdu</strong><small>ADMIN WORKSPACE</small></div><button className="admin-mobile-close" onClick={()=>setMobileOpen(false)}><X size={20}/></button></div><div className="admin-nav-heading">MANAGEMENT</div><nav className="admin-navigation">{adminSections.map(x=>{const I=x.icon;return <button key={x.id} className={activeSection===x.id?"admin-nav-item active":"admin-nav-item"} onClick={()=>{setActiveSection(x.id);setMobileOpen(false)}}><I size={19}/><span>{x.label}</span></button>})}</nav><div className="admin-sidebar-footer">HOLOS MedEdu © 2026</div></aside>{mobileOpen&&<div className="admin-backdrop" onClick={()=>setMobileOpen(false)}/>}<main className="admin-main"><header className="admin-topbar"><button className="admin-mobile-toggle" onClick={()=>setMobileOpen(true)}><Menu size={22}/></button><div><h1>{item.label}</h1><p>HOLOS MedEdu Administration</p></div><span className="admin-status">Administrator</span></header><section className="admin-content">{content||<div className="admin-placeholder"><Icon size={38}/><h2>{item.label}</h2><p>Section content is not connected.</p></div>}</section></main></div>;
}
