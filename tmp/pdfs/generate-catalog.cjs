const fs = require('fs');
const data = JSON.parse(fs.readFileSync('tmp/pdf-schema.json','utf8'));
const purpose = (n) => {
  const x=n.toLowerCase();
  if (x==='id' || x.endsWith('_id') || x.endsWith('id')) return 'Primary or foreign key used to identify or link records.';
  if (/created_at|updated_at|published_at|reviewed_at|read_at|seen_at|acknowledged_at|expires_at|revoked_at|started_at|ended_at|paid_at|date|time/.test(x)) return 'Timestamp/date used for lifecycle tracking, scheduling, or audit history.';
  if (/status|state|is_current|active|verified|enabled|flag/.test(x)) return 'State/flag used to control workflow or availability.';
  if (/amount|price|fee|cost|salary|balance|discount|total|subtotal|tax/.test(x)) return 'Monetary or numeric value used for billing, finance, or limits.';
  if (/email|phone|address|name|title|code|number|receipt/.test(x)) return 'Human-readable label or contact/business identifier.';
  if (/password|token|hash|secret|session/.test(x)) return 'Authentication/session data used to secure account access.';
  if (/json|metadata|snapshot|benefit|audience|attachment|description|content|message|note|reason|detail|body/.test(x)) return 'Flexible or descriptive data that stores business details or a point-in-time snapshot.';
  if (/count|quantity|capacity|duration|version|order|priority|days|months/.test(x)) return 'Numeric setting used for ordering, capacity, duration, or counts.';
  return 'Business attribute used by this record for gym operations.';
};
const modelPurpose = {
 Role:'Defines the application roles assigned to user accounts.',User:'Stores login accounts, role membership, and account lifecycle state.',Staff:'Stores employee profile and employment information.',AuthSession:'Tracks refresh-token sessions and session replacement/revocation.',Member:'Stores gym member identity, membership status, and billing snapshots.',Guest:'Stores visitor identity and access lifecycle information.',MembershipPlan:'Defines membership plan price, duration, and benefits.',MembershipSettings:'Stores configurable gym-wide membership rules.',DailyPass:'Defines single-day visitor pass products and prices.',Promotion:'Stores promotion rules, eligibility, and announcement metadata.',Equipment:'Tracks gym equipment and maintenance state.',ExpenseCategory:'Groups expenses into reportable categories.',Trainer:'Stores trainer qualifications and profile information.',Subscription:'Tracks a member subscription lifecycle and plan snapshots.',GymClass:'Defines scheduled classes, capacity, trainer, and status.',GymMemberAttendance:'Records member gym entry and exit events.',StaffWorkAttendance:'Records staff shift and attendance details.',Expense:'Records gym expenses and their category/recorder.',Payment:'Records payments, amounts, method, and billing snapshots.',PaymentVerificationLog:'Audits payment verification actions and outcomes.',ClassBooking:'Tracks a member booking and cancellation for a class.',StaffReport:'Stores reports submitted by staff and review workflow state.',ClassAttendance:'Records attendance for a class booking, member, or guest.',Notification:'Stores notification content, category, and linked business context.',NotificationRecipient:'Tracks per-user read status for a notification.',Announcement:'Stores role-targeted announcements and their versions.',AnnouncementAcknowledgement:'Records a user seeing and acknowledging an announcement.',StaffReportReply:'Stores report conversation replies and status-change audit entries.'
};
const pages=[];
function esc(s){return String(s??'').replace(/[^\x20-\x7E]/g,'?').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');}
function wrap(s,max){const words=String(s).split(/\s+/), out=[];let line='';for(const w of words){if((line+' '+w).trim().length>max){if(line)out.push(line);line=w}else line=(line+' '+w).trim()}if(line)out.push(line);return out}
function addPage(lines){pages.push(lines)}
addPage([
 {t:'GYM BACKEND MODEL CATALOG',s:23,c:'17365D'},
 {t:'Model files, database fields, data types, purpose, and Sequelize relationships',s:12,c:'34495E'},
 {t:'Generated from the models loaded by src/models/index.js',s:9,c:'666666'},
 {t:`Current catalog: ${data.length} Sequelize models. Duplicate legacy model files not loaded by index.js are excluded.`,s:10,c:'222222'},
 {t:'How to read this catalog',s:14,c:'17365D'},
 {t:'Field names and types come from each active model definition. Required means allowNull is false.',s:10,c:'222222'},
 {t:'Purpose descriptions are concise interpretations of each field name and its model context.',s:10,c:'222222'},
 {t:'Relationship names show association direction, alias, foreign key, and target model.',s:10,c:'222222'},
 {t:'Important: Sequelize relationships describe application associations; database foreign keys are defined by migrations.',s:10,c:'9C3D10'},
 ...data.map((m,i)=>({t:`${String(i+1).padStart(2,'0')}. ${m.name}  ->  ${m.table}`,s:9,c:'222222'}))
]);
for(const m of data){
 const lines=[{t:m.name+'  |  table: '+(typeof m.table==='string'?m.table:JSON.stringify(m.table)),s:18,c:'17365D'},
 {t:modelPurpose[m.name]||'Stores application data for '+m.name+'.',s:10,c:'333333'},
 {t:`Fields (${m.fields.length}) - DB field | Sequelize type | Required | Purpose`,s:9,c:'FFFFFF',bg:'2874A6'}];
 for(const f of m.fields){
   const base=`${f.name} | ${f.type} | ${f.required?'Yes':'No'}${f.default&&f.default!=='undefined'?' | default: '+f.default:''} | ${purpose(f.name)}`;
   wrap(base,128).forEach((part,i)=>lines.push({t:(i?'   ':'')+part,s:7.5,c:'222222',bg:i===0?'F3F6F8':null}));
 }
 lines.push({t:`Relationships (${m.relations.length})`,s:10,c:'FFFFFF',bg:'2874A6'});
 if(!m.relations.length) lines.push({t:'No Sequelize associations are declared for this model.',s:8,c:'666666'});
 for(const r of m.relations){const action=r.onDelete?`; delete: ${r.onDelete}`:'';wrap(`${r.kind} as ${r.as}: ${m.name}.${r.foreignKey} -> ${r.target}${action}`,125).forEach(t=>lines.push({t,s:7.5,c:'222222'}));}
 // Split long model sections across pages while preserving headings.
 let chunk=[], used=0; for(const line of lines){const h=line.s>15?28:line.s>10?21:line.s===10?17:12;if(used+h>530&&chunk.length){addPage(chunk);chunk=[];used=0;}chunk.push(line);used+=h;} if(chunk.length)addPage(chunk);
}
const W=842,H=595, objects=[]; const add=o=>(objects.push(o),objects.length);
const catalogId=add('');const pagesId=add('');const fontId=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');const pageIds=[];
for(let pi=0;pi<pages.length;pi++){
 let y=555, ops=[];
 for(const l of pages[pi]){
  const size=l.s||8;const lineH=size>15?30:size>10?22:size===10?18:12;
  if(l.bg){ops.push(`0.94 0.96 0.97 rg 34 ${y-lineH+2} ${W-68} ${lineH} re f`);}
  const rgb=(l.c||'222222').match(/../g).map(v=>parseInt(v,16)/255);ops.push(`${rgb.map(v=>v.toFixed(3)).join(' ')} rg BT /F1 ${size} Tf 40 ${y-lineH+5} Td (${esc(l.t)}) Tj ET`); y-=lineH;
 }
 ops.push(`0.45 0.45 0.45 rg BT /F1 8 Tf 40 18 Td (OTM Gym Backend - Model Reference) Tj ${W-130} 0 Td (${pi+1} / ${pages.length}) Tj ET`);
 const stream=ops.join('\n');const contentId=add(`<< /Length ${Buffer.byteLength(stream,'ascii')} >>\nstream\n${stream}\nendstream`);
 const pageId=add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);pageIds.push(pageId);
}
objects[catalogId-1]=`<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
objects[pagesId-1]=`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] >>`;
let pdf='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(pdf,'binary'));pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=Buffer.byteLength(pdf,'binary');pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(let i=1;i<offsets.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';pdf+=`trailer\n<< /Size ${objects.length+1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync('output/pdf/gym-backend-model-catalog.pdf',Buffer.from(pdf,'binary'));
console.log(`Wrote ${pages.length} pages for ${data.length} models.`);
