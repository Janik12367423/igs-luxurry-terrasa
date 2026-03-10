import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { dbSet, dbGet, dbListen, isOnline } from "./firebase.js";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const STORAGE_KEY = "igs_crm_clients_v3";
const PRICES_KEY  = "igs_crm_prices_v1";

let PRODUCTS = [
  { id:"greenawn",   name:"Биоклиматическая пергола Greenawn",   shortName:"Greenawn",    tag:"Villa 2.0 • Эксклюзив РК",      price:250000, color:"#2d7a4f", emoji:"🌿", desc:"Поворотные ламели 0–135°, автоматизация Somfy, водосток в колоннах",     features:["Поворот ламелей 0–135°","Автоматизация Somfy RTS","Водосток в колоннах","Сертификат CE","Алюминий 6063-T6"], options:[{id:"led",label:"LED подсветка",price:12000},{id:"heater",label:"Инфракрасный обогреватель",price:45000,flat:true},{id:"screen",label:"Zip-шторы (периметр)",price:65000}] },
  { id:"igs_premium",name:"Биоклиматическая пергола IGS Premium",shortName:"IGS Premium", tag:"Поворотно-сдвижная",             price:280000, color:"#1a5276", emoji:"⭐", desc:"Поворотно-сдвижная система, утеплённые ламели, герметичная конструкция", features:["Поворотно-сдвижная система","Утеплённые пенные ламели","Герметичная конструкция","Премиум профиль","Макс. ширина 12м"], options:[{id:"insulated",label:"Утеплённые ламели",price:28000},{id:"led",label:"LED подсветка",price:12000},{id:"heater",label:"Инфракрасный обогреватель",price:45000,flat:true}] },
  { id:"toscana",    name:"Тентовая пергола Toscana",            shortName:"Toscana",     tag:"Pergotek • Европейский дизайн", price:130000, color:"#7d6608", emoji:"⛺", desc:"Выдвижная ПВХ-крыша, итальянский дизайн, до 13.5м проекция",           features:["Выдвижная ПВХ-крыша","Проекция до 13.5м","Алюминиевый каркас","Европейский дизайн"], options:[{id:"led",label:"LED подсветка",price:10000},{id:"motor",label:"Моторизация",price:18000,flat:true}] },
  { id:"sliding",    name:"Остекление Слайдинг",                 shortName:"Слайдинг",    tag:"Панорамное",                    price:100000, color:"#1a6b8a", emoji:"🪟", desc:"Панорамное раздвижное остекление, 2–4 секции",                          features:["2–4 секции","Одинарное/двойное стекло","Алюминиевый профиль","Бесшумное движение"], options:[{id:"double",label:"Двойное остекление",price:15000}] },
  { id:"guillotine", name:"Остекление Гильотина",                shortName:"Гильотина",   tag:"Автоматизированная",            price:200000, color:"#6c3483", emoji:"🔳", desc:"Автоматизированный стеклянный барьер, цепной привод",                   features:["2–3 секции","Цепной привод","Ламинированное стекло","Автоматизация"], options:[{id:"auto",label:"Автоматизация",price:30000,flat:true}] },
  { id:"zip",        name:"Zip-шторы",                           shortName:"Zip-шторы",   tag:"Ветрозащита",                   price:75000,  color:"#784212", emoji:"🌬️", desc:"Ветрозащита до 180 км/ч, ткань Dickson, кассетная система",             features:["Ветрозащита до 180 км/ч","Защита от насекомых","Ткань Dickson","Кассетная система"], options:[{id:"motor",label:"Моторизация",price:15000,flat:true},{id:"mesh",label:"Москитная сетка",price:5000}] },
  { id:"marquise",   name:"Маркизы",                             shortName:"Маркизы",     tag:"Мобильное затенение",           price:100000, color:"#1e8449", emoji:"☂️", desc:"Мобильное решение для затенения, различные ткани",                      features:["Мобильная установка","Различные ткани","Ручное/моторизированное","Компактное хранение"], options:[{id:"motor",label:"Моторизация",price:12000,flat:true}] },
];

const STATUSES = [
  {id:"lead",        label:"Лид",          color:"#6b7280", light:"rgba(107,114,128,0.12)"},
  {id:"negotiation", label:"Переговоры",   color:"#d97706", light:"rgba(217,119,6,0.12)"},
  {id:"kp_sent",     label:"КП отправлен", color:"#2563eb", light:"rgba(37,99,235,0.12)"},
  {id:"measure",     label:"Замер",        color:"#7c3aed", light:"rgba(124,58,237,0.12)"},
  {id:"install",     label:"Монтаж",       color:"#0891b2", light:"rgba(8,145,178,0.12)"},
  {id:"closed",      label:"Закрыт ✓",    color:"#16a34a", light:"rgba(22,163,74,0.12)"},
  {id:"lost",        label:"Потерян",      color:"#dc2626", light:"rgba(220,38,38,0.12)"},
];
const SOURCES = ["Instagram","WhatsApp","Рекомендация","Сайт","Выставка","Другое"];

// ─── STORAGE ──────────────────────────────────────────────────────────────────
function loadPrices(){try{const r=JSON.parse(localStorage.getItem(PRICES_KEY)||"null");if(r)return r;}catch(_){}return null;}
function savePrices(p){
  try{localStorage.setItem(PRICES_KEY,JSON.stringify(p));}catch(_){}
  dbSet("prices", p);
}
function applyPrices(prices){if(!prices)return;PRODUCTS=PRODUCTS.map(p=>{const s=prices[p.id];if(!s)return p;return{...p,price:s.price??p.price,options:p.options.map(o=>({...o,price:s.options?.[o.id]??o.price}))};});}
function loadClients(){try{const r=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");if(Array.isArray(r))return r;}catch(_){}return[];}
function saveClients(data){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data));}catch(e){return false;}
  dbSet("clients", data);
  return true;
}

function can(session,perm){if(!session)return false;if(session.role==="admin")return true;return!!(session.perms?.[perm]);}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const fmt=n=>new Intl.NumberFormat("ru-KZ").format(Math.round(n))+" ₸";
const fmtK=n=>{if(n>=1000000)return(n/1000000).toFixed(1)+"М ₸";if(n>=1000)return Math.round(n/1000)+"К ₸";return n+" ₸";};
const fmtDate=iso=>{if(!iso)return"—";return new Date(iso).toLocaleDateString("ru-KZ",{day:"numeric",month:"short"});};
const fmtDateFull=iso=>{if(!iso)return"—";return new Date(iso).toLocaleDateString("ru-KZ",{day:"numeric",month:"short",year:"numeric"});};

function calcItem(item){const p=PRODUCTS.find(p=>p.id===item.productId);if(!p)return 0;const area=(item.width||0)*(item.depth||0);let t=area*p.price;(item.selectedOptions||[]).forEach(oid=>{const o=p.options.find(o=>o.id===oid);if(o)t+=o.flat?o.price:o.price*area;});return t;}
function generateKPText(client,items,discount=0){const sub=items.reduce((s,i)=>s+calcItem(i),0);const total=Math.round(sub*(1-discount/100));const prepay=Math.round(total*0.5);const date=new Date().toLocaleDateString("ru-KZ",{day:"numeric",month:"long",year:"numeric"});let t=`🌿 *КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ*\n━━━━━━━━━━━━━━━━━━━━\n🏢 *IGS Outdoor*\n📅 ${date}\n👤 *${client.name}*\n`;if(client.address)t+=`📍 ${client.address}\n`;t+="\n";items.forEach((item,i)=>{const p=PRODUCTS.find(p=>p.id===item.productId);const area=(item.width*item.depth).toFixed(1);t+=`*${i+1}. ${p.name}*\n   📐 ${item.width} × ${item.depth} м = ${area} м²\n   💰 ${fmt(p.price)}/м²\n`;const opts=(item.selectedOptions||[]).map(oid=>p.options.find(o=>o.id===oid)?.label).filter(Boolean);if(opts.length)t+=`   ⚙️ ${opts.join(", ")}\n`;t+=`   💵 *${fmt(calcItem(item))}*\n\n`;});t+=`━━━━━━━━━━━━━━━━━━━━\n`;if(discount>0)t+=`🏷️ Скидка: *${discount}%*\n`;t+=`💳 *ИТОГО: ${fmt(total)}*\n\n✅ Предоплата 50%: *${fmt(prepay)}*\n✅ Остаток: *${fmt(total-prepay)}*\n\n📞 IGS Outdoor\n_Комфорт под открытым небом_ 🌿`;return t;}

// ─── THEME ────────────────────────────────────────────────────────────────────
const T = {
  bg: "#060b07",
  surface: "rgba(14,31,18,0.6)",
  card: "rgba(16,30,19,0.5)",
  elevated: "rgba(21,32,25,0.7)",
  glass: "rgba(255,255,255,0.03)",
  border: "rgba(255,255,255,0.06)",
  borderHover: "rgba(201,168,76,0.3)",
  gold: "#c9a84c",
  goldDim: "rgba(201,168,76,0.3)",
  goldBg: "rgba(201,168,76,0.06)",
  green: "#3db96a",
  greenBg: "rgba(61,185,106,0.08)",
  text: "#e2ede6",
  textSec: "rgba(107,146,120,0.8)",
  textDim: "rgba(61,88,67,0.8)",
  danger: "#e05252",
  dangerBg: "rgba(224,82,82,0.06)",
  shadow: "0 4px 24px rgba(0,0,0,0.3)",
  font: "'Satoshi',system-ui,sans-serif",
  mono: "'JetBrains Mono',monospace",
  serif: "'Playfair Display',serif",
};

// ─── HOOKS ────────────────────────────────────────────────────────────────────
function useIsMobile(){const[m,setM]=useState(()=>window.innerWidth<768);useEffect(()=>{const fn=()=>setM(window.innerWidth<768);window.addEventListener("resize",fn);return()=>window.removeEventListener("resize",fn);},[]);return m;}

// ─── GLOBAL STYLES ────────────────────────────────────────────────────────────
function GlobalStyles(){return(<style>{`
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
  @import url('https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,800,900&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  html,body,#root{height:100%;}
  body{background:${T.bg};color:${T.text};font-family:${T.font};-webkit-tap-highlight-color:transparent;}
  ::-webkit-scrollbar{width:5px;height:5px;}
  ::-webkit-scrollbar-track{background:transparent;}
  ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.06);border-radius:4px;}
  ::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,0.12);}
  input,textarea,select,button{font-family:${T.font};}
  a{text-decoration:none;}
  @keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
  @keyframes slideIn{from{transform:translateX(100%)}to{transform:translateX(0)}}
  @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
  .fade-in{animation:fadeIn 0.4s cubic-bezier(0.16,1,0.3,1) forwards;}
  .stagger-1{animation-delay:0.05s;opacity:0;}
  .stagger-2{animation-delay:0.1s;opacity:0;}
  .stagger-3{animation-delay:0.15s;opacity:0;}
  .stagger-4{animation-delay:0.2s;opacity:0;}
  .hover-lift{transition:transform 0.2s,box-shadow 0.2s,border-color 0.2s;}
  .hover-lift:hover{transform:translateY(-2px);box-shadow:0 8px 32px rgba(0,0,0,0.3);}
`}</style>);}

// ─── SHARED UI ────────────────────────────────────────────────────────────────
const Tag=({color,light,children,style={}})=>(
  <span style={{background:light||`${color}15`,color,borderRadius:8,padding:"3px 10px",fontSize:11,fontWeight:700,letterSpacing:0.2,display:"inline-block",border:`1px solid ${color}20`,...style}}>{children}</span>
);

const Btn=({variant="primary",onClick,disabled,children,style={},href,...rest})=>{
  const base={display:"inline-flex",alignItems:"center",gap:7,borderRadius:13,padding:"11px 20px",fontWeight:600,fontSize:14,cursor:disabled?"not-allowed":"pointer",border:"none",fontFamily:T.font,transition:"all 0.25s cubic-bezier(0.16,1,0.3,1)",opacity:disabled?0.4:1,...style};
  const vs={
    primary:{background:"linear-gradient(135deg,#c9a84c,#a8893a)",color:"#060b07"},
    green:{background:"linear-gradient(135deg,#3db96a,#2d9a54)",color:"#060b07"},
    ghost:{background:"rgba(255,255,255,0.03)",color:T.text,border:`1px solid ${T.border}`},
    danger:{background:T.dangerBg,color:T.danger,border:`1px solid rgba(224,82,82,0.15)`},
    elevated:{background:T.elevated,color:T.text,border:`1px solid ${T.border}`}
  };
  if(href)return<a href={href} style={{...base,...vs[variant]}} {...rest}>{children}</a>;
  return<button onClick={disabled?undefined:onClick} style={{...base,...vs[variant]}} {...rest}>{children}</button>;
};

const Inp=({style={},...props})=>(
  <input style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:12,padding:"12px 15px",color:T.text,fontSize:14,width:"100%",outline:"none",transition:"all 0.25s",fontFamily:T.font,...style}} onFocus={e=>{e.target.style.borderColor="rgba(201,168,76,0.4)";e.target.style.background="rgba(201,168,76,0.04)";e.target.style.boxShadow="0 0 0 3px rgba(201,168,76,0.06)";}} onBlur={e=>{e.target.style.borderColor=T.border;e.target.style.background="rgba(255,255,255,0.04)";e.target.style.boxShadow="none";}} {...props}/>
);

const Card=({children,style={},className="",...rest})=>(
  <div className={`hover-lift ${className}`} style={{background:T.card,borderRadius:16,border:`1px solid ${T.border}`,backdropFilter:"blur(20px)",transition:"all 0.25s",...style}} {...rest}>{children}</div>
);

const GlassCard=({children,style={},...rest})=>(
  <div style={{background:"linear-gradient(145deg,rgba(14,31,18,0.5),rgba(8,15,9,0.4))",borderRadius:18,border:`1px solid ${T.border}`,backdropFilter:"blur(40px)",boxShadow:"0 8px 32px rgba(0,0,0,0.2),inset 0 1px 0 rgba(255,255,255,0.03)",...style}} {...rest}>{children}</div>
);

// ─── BAR CHART ────────────────────────────────────────────────────────────────
function BarChart({data,color=T.gold}){
  const max=Math.max(...data.map(d=>d.value),1);
  return(
    <div style={{display:"flex",alignItems:"flex-end",gap:6,height:64}}>
      {data.map((d,i)=>(
        <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
          <div style={{width:"100%",background:`${color}08`,borderRadius:"6px 6px 0 0",height:50,display:"flex",alignItems:"flex-end",overflow:"hidden"}}>
            <div style={{width:"100%",height:`${(d.value/max)*100}%`,background:`linear-gradient(180deg,${color},${color}66)`,borderRadius:"6px 6px 0 0",transition:"height 0.8s cubic-bezier(0.16,1,0.3,1)",minHeight:d.value?4:0}}/>
          </div>
          <div style={{fontSize:9,color:T.textDim,fontFamily:T.mono,letterSpacing:-0.3}}>{d.label}</div>
        </div>
      ))}
    </div>
  );
}

// ─── DONUT CHART ──────────────────────────────────────────────────────────────
function Donut({segs,size=120}){
  const total=segs.reduce((s,g)=>s+g.value,0)||1;
  const r=42,cx=60,cy=60,sw=11,C2=2*Math.PI*r;
  let cum=0;
  return(
    <svg width={size} height={size} viewBox="0 0 120 120">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={sw}/>
      {segs.filter(s=>s.value>0).map((s,i)=>{
        const pct=s.value/total,dash=C2*pct,off=C2*(1-cum);
        const el=<circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth={sw} strokeDasharray={`${dash} ${C2-dash}`} strokeDashoffset={off} strokeLinecap="round" style={{transform:"rotate(-90deg)",transformOrigin:`${cx}px ${cy}px`,transition:"stroke-dasharray 0.8s cubic-bezier(0.16,1,0.3,1)"}}/>;
        cum+=pct;return el;
      })}
      <text x={cx} y={cy-2} textAnchor="middle" fill={T.gold} fontSize="22" fontWeight="800" fontFamily={T.mono}>{total}</text>
      <text x={cx} y={cy+14} textAnchor="middle" fill={T.textSec} fontSize="9" fontFamily={T.font}>клиентов</text>
    </svg>
  );
}

// ─── DRAWER ───────────────────────────────────────────────────────────────────
function Drawer({open,onClose,title,children,width=440}){
  if(!open)return null;
  return createPortal(
    <>
      <div onClick={onClose} style={{position:"fixed",inset:0,zIndex:8000,background:"rgba(0,0,0,0.6)",backdropFilter:"blur(6px)"}}/>
      <div style={{position:"fixed",top:0,right:0,bottom:0,width:Math.min(width,window.innerWidth-16),background:"linear-gradient(180deg,#0e1f12,#091209)",borderLeft:`1px solid ${T.border}`,zIndex:8001,display:"flex",flexDirection:"column",boxShadow:"-12px 0 48px rgba(0,0,0,0.5)",animation:"slideIn 0.3s cubic-bezier(0.16,1,0.3,1)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 22px",borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
          <div style={{fontSize:16,fontWeight:700}}>{title}</div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:10,width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontSize:16,color:T.textSec,transition:"all 0.2s"}}>✕</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"20px 22px"}}>{children}</div>
      </div>
    </>,
    document.body
  );
}

// ─── SIDEBAR ──────────────────────────────────────────────────────────────────
function Sidebar({page,setPage,currentUser,onLogout,onShowUserManager}){
  const allTabs=[
    {id:"dashboard",label:"Главная",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,perm:"view_dashboard"},
    {id:"clients",label:"Клиенты",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,perm:"view_clients"},
    {id:"calculator",label:"Расчёт КП",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="10" y2="10"/><line x1="14" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="10" y2="14"/><line x1="14" y1="14" x2="16" y2="14"/><line x1="8" y1="18" x2="10" y2="18"/><line x1="14" y1="18" x2="16" y2="18"/></svg>,perm:"view_calculator"},
    {id:"catalog",label:"Каталог",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,perm:"view_catalog"},
    {id:"prices",label:"Цены",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>,perm:"edit_prices"},
  ];
  const tabs=allTabs.filter(t=>can(currentUser,t.perm));
  return(
    <div style={{width:240,minHeight:"100vh",background:"linear-gradient(180deg,rgba(9,22,11,0.95),rgba(6,11,7,0.98))",borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",position:"fixed",top:0,left:0,zIndex:40,backdropFilter:"blur(40px)"}}>
      <div style={{padding:"26px 22px 20px"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:40,height:40,borderRadius:12,background:"linear-gradient(135deg,rgba(201,168,76,0.12),rgba(61,185,106,0.08))",border:"1px solid rgba(201,168,76,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>🌿</div>
          <div>
            <div style={{fontSize:15,fontWeight:800,color:T.gold,fontFamily:T.serif,letterSpacing:0.5}}>IGS Outdoor</div>
            <div style={{fontSize:9,color:T.textDim,letterSpacing:2.5,fontWeight:600,marginTop:1}}>CRM СИСТЕМА</div>
          </div>
        </div>
      </div>

      <div style={{margin:"0 16px",height:1,background:`linear-gradient(90deg,transparent,${T.border},transparent)`}}/>

      <nav style={{flex:1,padding:"12px 12px",display:"flex",flexDirection:"column",gap:3}}>
        {tabs.map(t=>{
          const active=page===t.id;
          return(
            <button key={t.id} onClick={()=>setPage(t.id)} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:12,background:active?"rgba(201,168,76,0.08)":"transparent",border:active?"1px solid rgba(201,168,76,0.15)":"1px solid transparent",cursor:"pointer",textAlign:"left",transition:"all 0.2s",width:"100%",position:"relative"}}>
              <span style={{color:active?T.gold:T.textDim,transition:"color 0.2s",display:"flex"}}>{t.icon}</span>
              <span style={{fontSize:13,fontWeight:active?700:500,color:active?T.gold:T.textSec,transition:"color 0.2s"}}>{t.label}</span>
              {active&&<div style={{position:"absolute",right:12,width:5,height:5,borderRadius:3,background:T.gold,boxShadow:"0 0 8px rgba(201,168,76,0.4)"}}/>}
            </button>
          );
        })}
      </nav>

      <div style={{padding:"14px 16px 22px",borderTop:`1px solid ${T.border}`}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
          <div style={{width:34,height:34,borderRadius:10,background:"linear-gradient(135deg,rgba(201,168,76,0.15),rgba(201,168,76,0.05))",border:"1px solid rgba(201,168,76,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,color:T.gold,fontWeight:800,fontFamily:T.mono}}>
            {currentUser?.login?.[0]?.toUpperCase()||"?"}
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600}}>{currentUser?.login}</div>
            <div style={{fontSize:10,color:T.textDim}}>{currentUser?.role==="admin"?"Администратор":"Пользователь"}</div>
          </div>
        </div>
        <div style={{display:"flex",gap:6}}>
          {onShowUserManager&&<button onClick={onShowUserManager} style={{flex:1,background:"rgba(255,255,255,0.03)",border:`1px solid ${T.border}`,borderRadius:9,padding:"7px",color:T.textSec,fontSize:11,cursor:"pointer",fontFamily:T.font,fontWeight:600,transition:"all 0.2s"}}>👥 Юзеры</button>}
          <button onClick={onLogout} style={{flex:1,background:T.dangerBg,border:"1px solid rgba(224,82,82,0.12)",borderRadius:9,padding:"7px",color:T.danger,fontSize:11,cursor:"pointer",fontFamily:T.font,fontWeight:600,transition:"all 0.2s"}}>Выйти</button>
        </div>
      </div>
    </div>
  );
}

// ─── BOTTOM NAV ───────────────────────────────────────────────────────────────
function BottomNav({page,setPage,currentUser}){
  const allTabs=[{id:"dashboard",label:"Главная",icon:"🏠",perm:"view_dashboard"},{id:"clients",label:"Клиенты",icon:"👥",perm:"view_clients"},{id:"calculator",label:"Расчёт",icon:"🧮",perm:"view_calculator"},{id:"catalog",label:"Каталог",icon:"📋",perm:"view_catalog"},{id:"prices",label:"Цены",icon:"💰",perm:"edit_prices"}];
  const tabs=allTabs.filter(t=>can(currentUser,t.perm));
  return(
    <div style={{position:"fixed",bottom:0,left:0,right:0,background:"linear-gradient(180deg,rgba(6,11,7,0.9),rgba(6,11,7,0.98))",borderTop:`1px solid ${T.border}`,display:"flex",zIndex:50,paddingBottom:"env(safe-area-inset-bottom)",backdropFilter:"blur(20px)"}}>
      {tabs.map(t=>(
        <button key={t.id} onClick={()=>setPage(t.id)} style={{flex:1,background:"none",border:"none",padding:"10px 0 13px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,transition:"all 0.2s"}}>
          <span style={{fontSize:20,transition:"transform 0.2s",transform:page===t.id?"scale(1.1)":"scale(1)"}}>{t.icon}</span>
          <span style={{fontSize:10,color:page===t.id?T.gold:T.textDim,fontWeight:page===t.id?700:400,transition:"color 0.2s",fontFamily:T.font}}>{t.label}</span>
          {page===t.id&&<div style={{width:16,height:2.5,borderRadius:2,background:T.gold,boxShadow:"0 0 8px rgba(201,168,76,0.4)"}}/>}
        </button>
      ))}
    </div>
  );
}

// ─── STORAGE BADGE ────────────────────────────────────────────────────────────
function StorageBadge({status}){
  const online = isOnline();
  const cfg={
    saving:{bg:"rgba(37,99,235,0.15)",color:"#60a5fa",text:online?"☁️ Синхронизация…":"💾 Сохранение…",border:"rgba(37,99,235,0.2)"},
    saved:{bg:"rgba(22,163,74,0.12)",color:"#4ade80",text:online?"☁️ Синхронизировано":"✓ Сохранено",border:"rgba(22,163,74,0.2)"},
    error:{bg:"rgba(220,38,38,0.12)",color:"#f87171",text:"⚠️ Ошибка сохранения",border:"rgba(220,38,38,0.2)"}
  }[status];
  if(!cfg)return null;
  return<div style={{position:"fixed",top:14,right:14,zIndex:999,background:cfg.bg,color:cfg.color,borderRadius:10,padding:"6px 13px",fontSize:12,fontWeight:600,border:`1px solid ${cfg.border}`,backdropFilter:"blur(20px)",boxShadow:"0 4px 16px rgba(0,0,0,0.3)"}}>{cfg.text}</div>;
}

// ─── ADDRESS INPUT WITH AUTOCOMPLETE ──────────────────────────────────────────
const CITY_STREETS = {
  "Алматы": ["Абая","Абылай хана","Аль-Фараби","Ауэзова","Байтурсынова","Богенбай батыра","Гагарина","Гоголя","Достык","Жандосова","Жарокова","Желтоксан","Жибек жолы","Кабанбай батыра","Калдаякова","Карасай батыра","Курмангазы","Макатаева","Манаса","Мауленова","Муканова","Мустафина","Назарбаева","Навои","Наурызбай батыра","Розыбакиева","Сатпаева","Сейфуллина","Тимирязева","Толе би","Тулебаева","Утепова","Фурманова","Хаджи Мукана","Шевченко"],
  "Астана": ["Абая","Бейбітшілік","Иманбаева","Кабанбай батыра","Кенесары","Кошкарбаева","Кунаева","Мангилик Ел","Республика","Сарыарка","Сауран","Сыганак","Туран","Улы Дала","Ханов Керея и Жанибека"],
  "Шымкент": ["Абая","Байтурсынова","Жибек жолы","Казыбек би","Момышулы","Республика","Тауке хана","Темирлановское шоссе","Толе би","Туркестанская"],
  "Караганда": ["Бухар жырау","Ерубаева","Казахстан","Кривогуза","Ленина","Мичурина","Мустафина","Назарбаева","Нуркена Абдирова","Сатпаева"],
  "Актобе": ["Абая","Алтынсарина","Братьев Жубановых","Есет батыра","Маресьева","Молдагуловой","Некрасова","Санкибай батыра","Тургенева"],
  "Тараз": ["Абая","Байзак батыра","Желтоксан","Казыбек би","Сулейменова","Толе би","Тулебаева"],
  "Павлодар": ["1 Мая","Академика Бектурова","Ак. Сатпаева","Естая","Кутузова","Ломова","Назарбаева","Торайгырова"],
  "Усть-Каменогорск": ["Абая","Бажова","Казахстан","Кабанбай батыра","Назарбаева","Протозанова","Тохтарова"],
  "Семей": ["Абая","Аймаутова","Ауэзова","Гагарина","Достоевского","Найманбаева","Шакарима"],
  "Костанай": ["Абая","Алтынсарина","Байтурсынова","Баймагамбетова","Гоголя","Дулатова","Тарана"],
  "Петропавловск": ["Абая","Букетова","Жамбыла","Интернациональная","Назарбаева","Сутюшева"],
  "Кызылорда": ["Абая","Ауэзова","Желтоксан","Назарбаева","Сулейменова","Тасбогетова"],
  "Атырау": ["Абая","Азаттык","Алиева","Баймуханова","Курмангазы","Махамбета","Сатпаева"],
  "Актау": ["1 мкр","2 мкр","3 мкр","4 мкр","5 мкр","6 мкр","7 мкр","8 мкр","9 мкр","10 мкр","11 мкр","12 мкр","14 мкр","15 мкр"],
  "Туркестан": ["Абая","Жибек жолы","Назарбаева","Тауке хана"],
  "Талдыкорган": ["Абая","Жансугурова","Кабанбай батыра","Назарбаева","Тауелсиздик"],
  "Кокшетау": ["Абая","Ауэзова","Горького","Назарбаева","Уалиханова"],
  "Экибастуз": ["Абая","Ауэзова","Мәшһүр Жүсіп","Назарбаева"],
  "Конаев": ["Назарбаева","Республика","Тауелсиздик"],
};
const CITIES = Object.keys(CITY_STREETS);

function AddressAuto({value,onChange}){
  const [focused,setFocused]=useState(false);
  const [suggestions,setSuggestions]=useState([]);
  const [selectedIdx,setSelectedIdx]=useState(-1);
  const wrapRef=useRef(null);

  useEffect(()=>{
    function handleClick(e){if(wrapRef.current&&!wrapRef.current.contains(e.target))setFocused(false);}
    document.addEventListener("mousedown",handleClick);
    return()=>document.removeEventListener("mousedown",handleClick);
  },[]);

  useEffect(()=>{
    if(!value||!focused){setSuggestions([]);return;}
    const v=value.trim();const parts=v.split(",").map(s=>s.trim());
    let results=[];

    if(parts.length<=1){
      // Suggest cities
      const q=parts[0].toLowerCase();
      results=CITIES.filter(c=>c.toLowerCase().startsWith(q)).slice(0,6).map(c=>({text:c+", ",display:"🏙️ "+c,type:"city"}));
      // Also check if city matches exactly, then suggest streets
      const exactCity=CITIES.find(c=>c.toLowerCase()===q);
      if(exactCity){
        results=CITY_STREETS[exactCity].slice(0,8).map(s=>({text:exactCity+", ул. "+s+" ",display:"📍 ул. "+s,type:"street"}));
      }
    } else {
      // City is parts[0], street search in parts[1]
      const cityQ=parts[0].toLowerCase();
      const city=CITIES.find(c=>c.toLowerCase()===cityQ)||CITIES.find(c=>c.toLowerCase().startsWith(cityQ));
      if(city){
        let streetPart=parts[1].replace(/^ул\.?\s*/i,"").trim().toLowerCase();
        const streets=CITY_STREETS[city]||[];
        if(!streetPart){
          results=streets.slice(0,8).map(s=>({text:city+", ул. "+s+" ",display:"📍 ул. "+s,type:"street"}));
        } else {
          results=streets.filter(s=>s.toLowerCase().startsWith(streetPart)).slice(0,6).map(s=>({text:city+", ул. "+s+" ",display:"📍 ул. "+s,type:"street"}));
          // Also show partial matches
          if(results.length<4){
            const more=streets.filter(s=>s.toLowerCase().includes(streetPart)&&!s.toLowerCase().startsWith(streetPart)).slice(0,4-results.length).map(s=>({text:city+", ул. "+s+" ",display:"📍 ул. "+s,type:"street"}));
            results=[...results,...more];
          }
        }
      }
    }
    setSuggestions(results);
    setSelectedIdx(-1);
  },[value,focused]);

  function handleKeyDown(e){
    if(!suggestions.length)return;
    if(e.key==="ArrowDown"){e.preventDefault();setSelectedIdx(i=>Math.min(i+1,suggestions.length-1));}
    else if(e.key==="ArrowUp"){e.preventDefault();setSelectedIdx(i=>Math.max(i-1,0));}
    else if(e.key==="Enter"&&selectedIdx>=0){e.preventDefault();pick(suggestions[selectedIdx]);}
    else if(e.key==="Escape"){setFocused(false);}
  }
  function pick(s){onChange(s.text);setSuggestions([]);setSelectedIdx(-1);}

  return(
    <div ref={wrapRef} style={{position:"relative"}}>
      <Inp value={value} onChange={e=>onChange(e.target.value)} onFocus={()=>setFocused(true)} onKeyDown={handleKeyDown} placeholder="Начните вводить город…"/>
      {focused&&suggestions.length>0&&(
        <div style={{position:"absolute",top:"100%",left:0,right:0,marginTop:4,background:"linear-gradient(145deg,#0e1f12,#091209)",border:`1px solid ${T.border}`,borderRadius:12,overflow:"hidden",zIndex:100,boxShadow:"0 12px 36px rgba(0,0,0,0.5)",maxHeight:240,overflowY:"auto"}}>
          {suggestions.map((s,i)=>(
            <button key={i} onClick={()=>pick(s)} onMouseEnter={()=>setSelectedIdx(i)} style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"10px 14px",background:i===selectedIdx?"rgba(201,168,76,0.08)":"transparent",border:"none",borderBottom:i<suggestions.length-1?`1px solid ${T.border}`:"none",cursor:"pointer",textAlign:"left",color:i===selectedIdx?T.gold:T.text,fontSize:13,fontFamily:T.font,transition:"background 0.1s"}}>
              <span style={{fontSize:13,opacity:0.7}}>{s.type==="city"?"🏙️":"📍"}</span>
              <span style={{fontWeight:s.type==="city"?600:400}}>{s.display.replace(/^[🏙️📍]\s*/,"")}</span>
            </button>
          ))}
          <div style={{padding:"6px 14px",fontSize:10,color:T.textDim,borderTop:`1px solid ${T.border}`}}>↑↓ навигация · Enter выбрать</div>
        </div>
      )}
    </div>
  );
}

// ─── ADD CLIENT MODAL ─────────────────────────────────────────────────────────
function AddClientModal({open,onClose,onAdd}){
  const[name,setName]=useState("");const[phone,setPhone]=useState("");const[address,setAddress]=useState("");const[source,setSource]=useState("");const[notes,setNotes]=useState("");
  function handleAdd(){if(!name.trim())return;onAdd({name:name.trim(),phone:phone.trim(),address:address.trim(),source,notes:notes.trim()});setName("");setPhone("");setAddress("");setSource("");setNotes("");}
  if(!open)return null;
  return createPortal(
    <div style={{position:"fixed",inset:0,zIndex:8000,background:"rgba(0,0,0,0.7)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"linear-gradient(145deg,#0e1f12,#091209)",borderRadius:22,width:"100%",maxWidth:460,maxHeight:"90vh",overflowY:"auto",border:`1px solid ${T.border}`,boxShadow:"0 24px 64px rgba(0,0,0,0.6),inset 0 1px 0 rgba(255,255,255,0.03)",animation:"fadeIn 0.25s cubic-bezier(0.16,1,0.3,1)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 24px",borderBottom:`1px solid ${T.border}`}}>
          <div style={{fontSize:17,fontWeight:700}}>✨ Новый клиент</div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:10,width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontSize:16,color:T.textSec}}>✕</button>
        </div>
        <div style={{padding:"20px 24px",display:"flex",flexDirection:"column",gap:15}}>
          <div><div style={{fontSize:11,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>ИМЯ *</div><Inp value={name} onChange={e=>setName(e.target.value)} placeholder="Иванов Иван" autoFocus/></div>
          <div><div style={{fontSize:11,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>ТЕЛЕФОН</div><Inp value={phone} onChange={e=>setPhone(e.target.value.replace(/[^\d+\-()\ s]/g,""))} placeholder="+7 (777) 000-00-00" type="tel" inputMode="tel"/></div>
          <div><div style={{fontSize:11,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>АДРЕС / ОБЪЕКТ</div><AddressAuto value={address} onChange={setAddress}/></div>
          <div>
            <div style={{fontSize:11,color:T.textSec,marginBottom:7,fontWeight:700,letterSpacing:1}}>ИСТОЧНИК</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
              {SOURCES.map(s=><button key={s} onClick={()=>setSource(s===source?"":s)} style={{background:s===source?T.goldBg:"rgba(255,255,255,0.03)",color:s===source?T.gold:T.textSec,border:`1px solid ${s===source?"rgba(201,168,76,0.2)":T.border}`,borderRadius:10,padding:"7px 13px",fontSize:12,cursor:"pointer",fontFamily:T.font,fontWeight:600,transition:"all 0.2s"}}>{s}</button>)}
            </div>
          </div>
          <div><div style={{fontSize:11,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>ЗАМЕТКИ</div><textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Дополнительная информация…" style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:12,padding:"12px 15px",color:T.text,fontSize:14,width:"100%",outline:"none",minHeight:90,resize:"vertical",fontFamily:T.font}} onFocus={e=>{e.target.style.borderColor="rgba(201,168,76,0.4)";}} onBlur={e=>{e.target.style.borderColor=T.border;}}/></div>
          <Btn variant="primary" disabled={!name.trim()} onClick={handleAdd} style={{justifyContent:"center",width:"100%",padding:"14px",fontSize:15}}>Добавить клиента</Btn>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function Dashboard({clients,onGoToClient,onStartKP,onGoToPage,isMobile,currentUser,onLogout,onShowUserManager}){
  const active=clients.filter(c=>!["closed","lost"].includes(c.status));
  const totalKPs=clients.reduce((s,c)=>s+(c.kps?.length||0),0);
  const pipeline=clients.filter(c=>c.kps?.length>0&&!["closed","lost"].includes(c.status)).reduce((s,c)=>s+(c.kps?.[0]?.total||0),0);
  const recent=[...clients].sort((a,b)=>new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt)).slice(0,isMobile?5:10);
  const monthlyData=Array.from({length:6},(_,i)=>{const d=new Date();d.setMonth(d.getMonth()-5+i);const m=d.getMonth(),y=d.getFullYear();return{label:d.toLocaleDateString("ru-KZ",{month:"short"}),value:clients.filter(c=>{const cd=new Date(c.createdAt);return cd.getMonth()===m&&cd.getFullYear()===y;}).length};});
  const donutSegs=STATUSES.map(st=>({color:st.color,value:clients.filter(c=>c.status===st.id).length,label:st.label})).filter(s=>s.value>0);

  const Stat=({icon,label,value,color=T.gold,delay=0})=>(
    <GlassCard className={`fade-in stagger-${delay}`} style={{padding:"18px 20px",display:"flex",alignItems:"center",gap:14}}>
      <div style={{width:46,height:46,borderRadius:13,background:`${color}12`,border:`1px solid ${color}20`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>{icon}</div>
      <div><div style={{fontSize:isMobile?22:24,fontWeight:800,color,fontFamily:T.mono,lineHeight:1}}>{value}</div><div style={{fontSize:11,color:T.textSec,marginTop:3,fontWeight:500}}>{label}</div></div>
    </GlassCard>
  );

  return(
    <div className="fade-in">
      {isMobile&&(
        <div style={{padding:"20px 16px 14px",background:"linear-gradient(180deg,rgba(9,22,11,0.95),transparent)",borderBottom:`1px solid ${T.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
            <div>
              <div style={{fontSize:10,color:T.textDim,letterSpacing:2.5,marginBottom:3,fontWeight:600}}>IGS OUTDOOR</div>
              <div style={{fontSize:24,fontWeight:800,fontFamily:T.serif}}><span style={{color:T.gold}}>Добрый день</span> 👋</div>
            </div>
            <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:5}}>
              <div style={{fontSize:11,color:T.textSec,fontWeight:500}}>👤 {currentUser?.login}</div>
              {onShowUserManager&&<button onClick={onShowUserManager} style={{background:"rgba(255,255,255,0.03)",border:`1px solid ${T.border}`,borderRadius:8,padding:"3px 9px",color:T.textSec,fontSize:10,cursor:"pointer",fontWeight:600}}>👥</button>}
              <button onClick={onLogout} style={{background:T.dangerBg,border:"1px solid rgba(224,82,82,0.12)",borderRadius:8,padding:"3px 9px",color:T.danger,fontSize:10,cursor:"pointer",fontWeight:600}}>Выйти</button>
            </div>
          </div>
        </div>
      )}
      {!isMobile&&(
        <div style={{marginBottom:30}}>
          <div style={{fontSize:10,color:T.textDim,letterSpacing:3,marginBottom:6,fontWeight:600}}>ОБЗОР</div>
          <div style={{fontSize:30,fontWeight:800,fontFamily:T.serif}}>Добрый день, <span style={{color:T.gold}}>{currentUser?.login}</span> 👋</div>
          <div style={{fontSize:13,color:T.textSec,marginTop:4}}>{new Date().toLocaleDateString("ru-KZ",{weekday:"long",day:"numeric",month:"long"})}</div>
        </div>
      )}

      <div style={{padding:isMobile?"12px 12px 110px":0}}>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,1fr)",gap:10,marginBottom:18}}>
          <Stat icon="👥" label="Клиентов" value={clients.length} delay={1}/>
          <Stat icon="🔥" label="Активных" value={active.length} color={T.green} delay={2}/>
          <Stat icon="📄" label="КП создано" value={totalKPs} color="#60a5fa" delay={3}/>
          <Stat icon="💰" label="Воронка" value={fmtK(pipeline)} color={T.gold} delay={4}/>
        </div>

        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"2.2fr 1fr 1.1fr",gap:12,marginBottom:16}}>
          <GlassCard style={{padding:20}}>
            <div style={{fontSize:11,color:T.textSec,fontWeight:700,marginBottom:12,letterSpacing:1.5}}>НОВЫЕ КЛИЕНТЫ · 6 МЕС.</div>
            <BarChart data={monthlyData} color={T.gold}/>
          </GlassCard>
          <GlassCard style={{padding:20,display:"flex",flexDirection:"column",alignItems:"center"}}>
            <div style={{fontSize:11,color:T.textSec,fontWeight:700,marginBottom:10,letterSpacing:1.5,alignSelf:"flex-start"}}>ПО СТАТУСАМ</div>
            <Donut segs={donutSegs} size={isMobile?100:120}/>
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:10,justifyContent:"center"}}>
              {donutSegs.slice(0,4).map(s=>(
                <div key={s.label} style={{display:"flex",alignItems:"center",gap:4,fontSize:10,color:T.textSec}}>
                  <div style={{width:7,height:7,borderRadius:4,background:s.color,flexShrink:0}}/>
                  {s.label}({s.value})
                </div>
              ))}
            </div>
          </GlassCard>
          <GlassCard style={{padding:20}}>
            <div style={{fontSize:11,color:T.textSec,fontWeight:700,marginBottom:12,letterSpacing:1.5}}>ВОРОНКА</div>
            {STATUSES.filter(st=>st.id!=="lost").map(st=>{const count=clients.filter(c=>c.status===st.id).length;return(
              <div key={st.id} style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:10,color:st.color,fontWeight:600}}>{st.label}</span>
                  <span style={{fontSize:10,color:T.textSec,fontFamily:T.mono}}>{count}</span>
                </div>
                <div style={{height:4,background:"rgba(255,255,255,0.04)",borderRadius:3,overflow:"hidden"}}>
                  <div style={{width:clients.length?`${(count/clients.length)*100}%`:"0%",height:"100%",background:`linear-gradient(90deg,${st.color},${st.color}88)`,borderRadius:3,transition:"width 0.8s cubic-bezier(0.16,1,0.3,1)"}}/>
                </div>
              </div>
            );})}
          </GlassCard>
        </div>

        <div style={{display:"flex",gap:10,marginBottom:16}}>
          <Btn variant="primary" onClick={onStartKP} style={{padding:"12px 22px"}}>🧮 Новый расчёт КП</Btn>
          <Btn variant="ghost" onClick={()=>onGoToPage("clients")} style={{padding:"12px 22px"}}>➕ Добавить клиента</Btn>
        </div>

        {recent.length>0&&(
          <GlassCard style={{overflow:"hidden"}}>
            <div style={{padding:"14px 20px 10px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:11,color:T.textSec,fontWeight:700,letterSpacing:1.5}}>ПОСЛЕДНИЕ КЛИЕНТЫ</div>
              <button onClick={()=>onGoToPage("clients")} style={{background:"none",border:"none",fontSize:12,color:T.gold,cursor:"pointer",fontFamily:T.font,fontWeight:600}}>Все →</button>
            </div>
            {isMobile?(
              <div style={{display:"flex",flexDirection:"column"}}>
                {recent.map((c,i)=>{const st=STATUSES.find(s=>s.id===c.status);const lkp=c.kps?.[0];return(
                  <button key={c.id} onClick={()=>onGoToClient(c.id)} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"none",border:"none",borderTop:i>0?`1px solid ${T.border}`:"none",cursor:"pointer",textAlign:"left",width:"100%",transition:"background 0.15s"}}>
                    <div style={{width:38,height:38,borderRadius:11,background:st?.light,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:st?.color,flexShrink:0,border:`1px solid ${st?.color}20`}}>{c.name?.[0]?.toUpperCase()}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:14,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:T.text}}>{c.name}</div>
                      <div style={{fontSize:12,color:T.textSec}}>{c.phone||"—"}</div>
                    </div>
                    <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4}}>
                      <Tag color={st?.color} light={st?.light}>{st?.label}</Tag>
                      {lkp&&<div style={{fontSize:10,color:T.gold,fontFamily:T.mono}}>{fmtK(lkp.total)}</div>}
                    </div>
                  </button>
                );})}
              </div>
            ):(
              <table style={{width:"100%",borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{borderTop:`1px solid ${T.border}`}}>
                    {["Клиент","Телефон","Источник","Статус","Последнее КП","Дата"].map(h=>(
                      <th key={h} style={{padding:"10px 20px",fontSize:10,color:T.textDim,fontWeight:700,textAlign:"left",letterSpacing:1}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recent.map((c,i)=>{const st=STATUSES.find(s=>s.id===c.status);const lkp=c.kps?.[0];return(
                    <tr key={c.id} onClick={()=>onGoToClient(c.id)} style={{borderTop:`1px solid ${T.border}`,cursor:"pointer",transition:"background 0.15s"}} onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,0.02)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                      <td style={{padding:"12px 20px"}}>
                        <div style={{display:"flex",alignItems:"center",gap:10}}>
                          <div style={{width:32,height:32,borderRadius:9,background:st?.light,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:st?.color,border:`1px solid ${st?.color}20`}}>{c.name?.[0]?.toUpperCase()}</div>
                          <span style={{fontSize:14,fontWeight:600}}>{c.name}</span>
                        </div>
                      </td>
                      <td style={{padding:"12px 20px",fontSize:13,color:T.textSec,fontFamily:T.mono,fontSize:12}}>{c.phone||"—"}</td>
                      <td style={{padding:"12px 20px",fontSize:13,color:T.textSec}}>{c.source||"—"}</td>
                      <td style={{padding:"12px 20px"}}><Tag color={st?.color} light={st?.light}>{st?.label}</Tag></td>
                      <td style={{padding:"12px 20px",fontSize:13,color:lkp?T.gold:T.textDim,fontFamily:T.mono,fontWeight:lkp?600:400}}>{lkp?fmtK(lkp.total):"—"}</td>
                      <td style={{padding:"12px 20px",fontSize:12,color:T.textDim}}>{fmtDate(c.updatedAt||c.createdAt)}</td>
                    </tr>
                  );})}
                </tbody>
              </table>
            )}
          </GlassCard>
        )}

        {clients.length===0&&(
          <GlassCard style={{textAlign:"center",padding:"56px 24px"}}>
            <div style={{fontSize:52,marginBottom:16}}>🌿</div>
            <div style={{fontSize:20,fontWeight:800,marginBottom:8,fontFamily:T.serif}}>Начните работу</div>
            <div style={{fontSize:14,color:T.textSec,marginBottom:24}}>Добавьте первого клиента или создайте расчёт КП</div>
            <Btn variant="primary" onClick={onStartKP}>Новый расчёт</Btn>
          </GlassCard>
        )}
      </div>
    </div>
  );
}

// ─── CLIENT LIST ──────────────────────────────────────────────────────────────
function ClientList({clients,onGoToClient,onAddClient,onDeleteClient,isMobile,currentUser}){
  const[search,setSearch]=useState("");const[filterStatus,setFilterStatus]=useState("all");const[showAdd,setShowAdd]=useState(false);const[sortBy,setSortBy]=useState("date");
  const filtered=clients.filter(c=>{const q=search.toLowerCase();return(!search||c.name?.toLowerCase().includes(q)||c.phone?.includes(q))&&(filterStatus==="all"||c.status===filterStatus);}).sort((a,b)=>sortBy==="name"?a.name?.localeCompare(b.name,"ru")||0:sortBy==="kp"?(b.kps?.[0]?.total||0)-(a.kps?.[0]?.total||0):new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt));

  return(
    <div className="fade-in">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12,marginBottom:16}}>
        <div>
          {!isMobile&&<div style={{fontSize:10,color:T.textDim,letterSpacing:3,marginBottom:3,fontWeight:600}}>БАЗА</div>}
          <div style={{fontSize:isMobile?22:28,fontWeight:800,fontFamily:T.serif}}>Клиенты <span style={{fontSize:14,color:T.textSec,fontWeight:400,fontFamily:T.font}}>({clients.length})</span></div>
        </div>
        {can(currentUser,"add_clients")&&<Btn variant="primary" onClick={()=>setShowAdd(true)}>➕ Добавить</Btn>}
      </div>

      <div style={{display:"flex",gap:9,marginBottom:12,flexWrap:"wrap"}}>
        <div style={{position:"relative",flex:1,minWidth:180}}>
          <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",fontSize:14,color:T.textSec}}>🔍</span>
          <Inp value={search} onChange={e=>setSearch(e.target.value)} placeholder="Поиск…" style={{paddingLeft:36}}/>
        </div>
        {!isMobile&&(
          <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:12,padding:"0 16px",color:T.text,fontSize:13,cursor:"pointer",fontFamily:T.font,outline:"none"}}>
            <option value="date">По дате</option><option value="name">По имени</option><option value="kp">По сумме КП</option>
          </select>
        )}
      </div>

      <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:4,marginBottom:14}}>
        <button onClick={()=>setFilterStatus("all")} style={{background:filterStatus==="all"?T.goldBg:"rgba(255,255,255,0.03)",color:filterStatus==="all"?T.gold:T.textSec,border:`1px solid ${filterStatus==="all"?"rgba(201,168,76,0.2)":T.border}`,borderRadius:10,padding:"5px 13px",fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",fontFamily:T.font,transition:"all 0.2s"}}>Все ({clients.length})</button>
        {STATUSES.map(s=>{const count=clients.filter(c=>c.status===s.id).length;if(!count)return null;return(
          <button key={s.id} onClick={()=>setFilterStatus(s.id===filterStatus?"all":s.id)} style={{background:filterStatus===s.id?s.light:"rgba(255,255,255,0.03)",color:filterStatus===s.id?s.color:T.textSec,border:`1px solid ${filterStatus===s.id?`${s.color}30`:T.border}`,borderRadius:10,padding:"5px 13px",fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",fontFamily:T.font,transition:"all 0.2s"}}>{s.label} ({count})</button>
        );})}
      </div>

      {filtered.length===0?(
        <div style={{textAlign:"center",padding:56,color:T.textSec,fontSize:14}}>{search?"Ничего не найдено":"Нет клиентов"}</div>
      ):isMobile?(
        <div style={{display:"flex",flexDirection:"column",gap:8,paddingBottom:110}}>
          {filtered.map(c=>{const st=STATUSES.find(s=>s.id===c.status);const lkp=c.kps?.[0];return(
            <Card key={c.id} style={{padding:"14px 15px",display:"flex",alignItems:"center",gap:12}}>
              <div onClick={()=>onGoToClient(c.id)} style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0,cursor:"pointer"}}>
                <div style={{width:42,height:42,borderRadius:12,background:st?.light,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:700,color:st?.color,flexShrink:0,border:`1px solid ${st?.color}20`}}>{c.name?.[0]?.toUpperCase()}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:15,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.name}</div>
                  <div style={{fontSize:12,color:T.textSec,marginTop:2}}>{c.phone||"—"}</div>
                  {lkp&&<div style={{fontSize:11,color:T.gold,marginTop:2,fontFamily:T.mono}}>💰 {fmt(lkp.total)}</div>}
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:5,flexShrink:0}}>
                <Tag color={st?.color} light={st?.light}>{st?.label}</Tag>
                <div style={{fontSize:10,color:T.textDim}}>{fmtDate(c.updatedAt||c.createdAt)}</div>
                {can(currentUser,"delete_clients")&&<button onClick={e=>{e.stopPropagation();if(window.confirm("Удалить «"+c.name+"»?"))onDeleteClient(c.id);}} style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.12)",borderRadius:7,padding:"3px 8px",fontSize:11,color:T.danger,cursor:"pointer",fontFamily:T.font,marginTop:2}}>🗑️</button>}
              </div>
            </Card>
          );})}
        </div>
      ):(
        <GlassCard style={{overflow:"hidden"}}>
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead>
              <tr style={{borderBottom:`1px solid ${T.border}`}}>
                {["Клиент","Телефон","Адрес","Источник","Статус","Сумма КП","КП","Обновлён",can(currentUser,"delete_clients")?"":""].filter(Boolean).map(h=>(
                  <th key={h} style={{padding:"11px 16px",fontSize:10,color:T.textDim,fontWeight:700,textAlign:"left",letterSpacing:1}}>{h}</th>
                ))}
                {can(currentUser,"delete_clients")&&<th style={{padding:"11px 10px",width:44}}/>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c,i)=>{const st=STATUSES.find(s=>s.id===c.status);const lkp=c.kps?.[0];return(
                <tr key={c.id} onClick={()=>onGoToClient(c.id)} style={{borderTop:i>0?`1px solid ${T.border}`:"none",cursor:"pointer",transition:"background 0.15s"}} onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,0.02)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <td style={{padding:"12px 16px"}}><div style={{display:"flex",alignItems:"center",gap:10}}><div style={{width:32,height:32,borderRadius:9,background:st?.light,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:st?.color,border:`1px solid ${st?.color}20`}}>{c.name?.[0]?.toUpperCase()}</div><span style={{fontSize:14,fontWeight:600}}>{c.name}</span></div></td>
                  <td style={{padding:"12px 16px",fontSize:12,color:T.textSec,fontFamily:T.mono}}>{c.phone||"—"}</td>
                  <td style={{padding:"12px 16px",fontSize:12,color:T.textSec,maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.address||"—"}</td>
                  <td style={{padding:"12px 16px",fontSize:12,color:T.textSec}}>{c.source||"—"}</td>
                  <td style={{padding:"12px 16px"}}><Tag color={st?.color} light={st?.light}>{st?.label}</Tag></td>
                  <td style={{padding:"12px 16px",fontSize:12,color:lkp?T.gold:T.textDim,fontFamily:T.mono,fontWeight:lkp?600:400}}>{lkp?fmt(lkp.total):"—"}</td>
                  <td style={{padding:"12px 16px",fontSize:12,color:T.textSec,textAlign:"center"}}>{c.kps?.length||0}</td>
                  <td style={{padding:"12px 16px",fontSize:11,color:T.textDim}}>{fmtDate(c.updatedAt||c.createdAt)}</td>
                  {can(currentUser,"delete_clients")&&<td style={{padding:"8px 10px"}}><button onClick={e=>{e.stopPropagation();if(window.confirm("Удалить «"+c.name+"»?"))onDeleteClient(c.id);}} style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.12)",borderRadius:8,padding:"5px 8px",fontSize:13,color:T.danger,cursor:"pointer",opacity:0.6,transition:"opacity 0.2s"}} onMouseEnter={e=>e.target.style.opacity="1"} onMouseLeave={e=>e.target.style.opacity="0.6"}>🗑️</button></td>}
                </tr>
              );})}
            </tbody>
          </table>
        </GlassCard>
      )}

      {isMobile&&can(currentUser,"add_clients")&&<button onClick={()=>setShowAdd(true)} style={{position:"fixed",bottom:82,right:16,width:54,height:54,borderRadius:16,background:"linear-gradient(135deg,#c9a84c,#a8893a)",border:"none",fontSize:24,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 6px 24px rgba(201,168,76,0.35)",zIndex:10}}>➕</button>}
      {can(currentUser,"add_clients")&&<AddClientModal open={showAdd} onClose={()=>setShowAdd(false)} onAdd={data=>{onAddClient(data);setShowAdd(false);}}/>}
    </div>
  );
}

// ─── CLIENT DETAIL ────────────────────────────────────────────────────────────
function ClientDetail({client,onBack,onUpdate,onDelete,onStartKP,isMobile,currentUser}){
  const[tab,setTab]=useState("info");const[editing,setEditing]=useState(false);
  const[editData,setEditData]=useState({name:client.name,phone:client.phone,address:client.address,source:client.source,notes:client.notes});
  const[showSP,setShowSP]=useState(false);const[newTask,setNewTask]=useState("");const[copied,setCopied]=useState(null);
  const st=STATUSES.find(s=>s.id===client.status)||STATUSES[0];

  function saveEdit(){onUpdate(editData);setEditing(false);}
  function addTask(){if(!newTask.trim())return;onUpdate({tasks:[...(client.tasks||[]),{id:Date.now().toString(),text:newTask.trim(),done:false,createdAt:new Date().toISOString()}]});setNewTask("");}
  function toggleTask(id){onUpdate({tasks:(client.tasks||[]).map(t=>t.id===id?{...t,done:!t.done}:t)});}
  function deleteTask(id){onUpdate({tasks:(client.tasks||[]).filter(t=>t.id!==id)});}
  function deleteKP(kpId){onUpdate({kps:(client.kps||[]).filter(k=>k.id!==kpId)});}
  function copyKP(kp){const text=generateKPText(client,kp.items,kp.discount||0);navigator.clipboard?.writeText(text).catch(()=>{});setCopied(kp.id);setTimeout(()=>setCopied(null),2000);}

  return(
    <div className="fade-in" style={{minHeight:"100vh",background:T.bg,paddingBottom:isMobile?80:0}}>
      <div style={{background:"linear-gradient(180deg,rgba(9,22,11,0.95),transparent)",borderBottom:`1px solid ${T.border}`,padding:"16px 20px"}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
          <button onClick={onBack} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:10,width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,cursor:"pointer",color:T.textSec}}>←</button>
          <div style={{flex:1}}>
            {editing?<Inp value={editData.name} onChange={e=>setEditData({...editData,name:e.target.value})} style={{fontSize:17,fontWeight:700}}/>:<div style={{fontSize:19,fontWeight:800,fontFamily:T.serif}}>{client.name}</div>}
          </div>
          {!editing&&can(currentUser,"edit_clients")&&<button onClick={()=>setEditing(true)} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:10,width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,cursor:"pointer",color:T.textSec}}>✏️</button>}
          {!editing&&can(currentUser,"delete_clients")&&<button onClick={()=>{if(window.confirm("Удалить клиента «"+client.name+"»? Это действие нельзя отменить."))onDelete();}} style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.15)",borderRadius:10,width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,cursor:"pointer",color:T.danger}}>🗑️</button>}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:9,flexWrap:"wrap",marginBottom:12}}>
          <button onClick={()=>setShowSP(!showSP)} style={{background:st.light,color:st.color,border:`1px solid ${st.color}25`,borderRadius:9,padding:"4px 12px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:T.font}}>{st.label} ▾</button>
          {client.phone&&<a href={`tel:${client.phone}`} style={{color:T.green,fontSize:13,fontWeight:500}}>📞 {client.phone}</a>}
        </div>
        {showSP&&(<div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>{STATUSES.map(s=><button key={s.id} onClick={()=>{onUpdate({status:s.id});setShowSP(false);}} style={{background:s.light,color:s.color,border:s.id===client.status?`2px solid ${s.color}`:`1px solid ${s.color}25`,borderRadius:9,padding:"4px 11px",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:T.font,transition:"all 0.2s"}}>{s.label}</button>)}</div>)}
        <div style={{display:"flex",gap:9}}>
          <Btn variant="primary" onClick={onStartKP} style={{flex:1,justifyContent:"center",padding:"10px"}}>🧮 Новое КП</Btn>
          {client.phone&&<a href={`https://wa.me/${client.phone.replace(/\D/g,"")}`} target="_blank" rel="noreferrer" style={{flex:1,background:"linear-gradient(135deg,#25D366,#1da851)",color:"#fff",border:"none",borderRadius:13,padding:"10px 16px",fontWeight:600,fontSize:14,cursor:"pointer",fontFamily:T.font,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>💬 WhatsApp</a>}
        </div>
      </div>

      <div style={{display:"flex",background:"rgba(9,22,11,0.6)",borderBottom:`1px solid ${T.border}`}}>
        {[["info","ℹ️ Инфо"],["kps",`📄 КП (${client.kps?.length||0})`],["tasks",`✅ Задачи (${(client.tasks||[]).filter(t=>!t.done).length})`]].map(([id,label])=>(
          <button key={id} onClick={()=>setTab(id)} style={{flex:1,background:"none",border:"none",borderBottom:`2px solid ${tab===id?T.gold:"transparent"}`,padding:"12px 0",color:tab===id?T.gold:T.textSec,fontWeight:tab===id?700:400,fontSize:13,cursor:"pointer",fontFamily:T.font,transition:"all 0.2s"}}>{label}</button>
        ))}
      </div>

      <div style={{padding:"16px 20px"}}>
        {tab==="info"&&(
          <div style={{display:"flex",flexDirection:"column",gap:11}}>
            {editing?(
              <>
                {[["Телефон","phone","tel"],["Заметки","notes","text"]].map(([label,key,type])=>(
                  <div key={key}>
                    <div style={{fontSize:11,color:T.textSec,marginBottom:5,fontWeight:700,letterSpacing:1}}>{label.toUpperCase()}</div>
                    {key==="notes"?<textarea value={editData[key]||""} onChange={e=>setEditData({...editData,[key]:e.target.value})} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${T.border}`,borderRadius:12,padding:"12px 15px",color:T.text,fontSize:14,width:"100%",outline:"none",minHeight:80,resize:"vertical",fontFamily:T.font}}/>:<Inp type={type} value={editData[key]||""} onChange={e=>setEditData({...editData,[key]:key==="phone"?e.target.value.replace(/[^\d+\-()\s]/g,""):e.target.value})}/>}
                  </div>
                ))}
                <div><div style={{fontSize:11,color:T.textSec,marginBottom:5,fontWeight:700,letterSpacing:1}}>АДРЕС</div><AddressAuto value={editData.address||""} onChange={v=>setEditData({...editData,address:v})}/></div>
                <div>
                  <div style={{fontSize:11,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>ИСТОЧНИК</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{SOURCES.map(s=><button key={s} onClick={()=>setEditData({...editData,source:s===editData.source?"":s})} style={{background:s===editData.source?T.goldBg:"rgba(255,255,255,0.03)",color:s===editData.source?T.gold:T.textSec,border:`1px solid ${s===editData.source?"rgba(201,168,76,0.2)":T.border}`,borderRadius:9,padding:"5px 12px",fontSize:12,cursor:"pointer",fontFamily:T.font,fontWeight:600}}>{s}</button>)}</div>
                </div>
                <div style={{display:"flex",gap:9}}>
                  <Btn variant="primary" onClick={saveEdit} style={{flex:1,justifyContent:"center"}}>Сохранить</Btn>
                  <Btn variant="ghost" onClick={()=>setEditing(false)} style={{flex:1,justifyContent:"center"}}>Отмена</Btn>
                </div>
              </>
            ):(
              <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:10}}>
                {[["📞 Телефон",client.phone],["📍 Адрес",client.address],["📣 Источник",client.source],["📅 Добавлен",fmtDateFull(client.createdAt)]].map(([label,val])=>val?(
                  <GlassCard key={label} style={{padding:"14px 16px"}}><div style={{fontSize:10,color:T.textSec,marginBottom:3,fontWeight:600}}>{label}</div><div style={{fontSize:14,fontWeight:500}}>{val}</div></GlassCard>
                ):null)}
                {client.notes&&<GlassCard style={{padding:"14px 16px",gridColumn:isMobile?"auto":"1/-1"}}><div style={{fontSize:10,color:T.textSec,marginBottom:3,fontWeight:600}}>📝 Заметки</div><div style={{fontSize:14,whiteSpace:"pre-wrap"}}>{client.notes}</div></GlassCard>}
              </div>
            )}
          </div>
        )}
        {tab==="kps"&&(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {(client.kps||[]).length===0&&<div style={{textAlign:"center",padding:40,color:T.textSec,fontSize:14}}>Нет КП. Создайте первый расчёт!</div>}
            {(client.kps||[]).map(kp=>(
              <GlassCard key={kp.id} style={{padding:16}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                  <div style={{fontSize:12,color:T.textSec}}>{fmtDateFull(kp.createdAt)}</div>
                  <div style={{fontSize:18,fontWeight:800,color:T.gold,fontFamily:T.mono}}>{fmt(kp.total)}</div>
                </div>
                {kp.items?.map((item,i)=>{const p=PRODUCTS.find(pr=>pr.id===item.productId);return<div key={i} style={{fontSize:13,color:T.textSec,marginBottom:4}}>{p?.emoji} {p?.shortName} — {item.width}×{item.depth}м ({fmt(calcItem(item))})</div>;})}
                <div style={{display:"flex",gap:8,marginTop:10}}>
                  <Btn variant={copied===kp.id?"green":"ghost"} onClick={()=>copyKP(kp)} style={{flex:1,fontSize:12,padding:"7px 14px",justifyContent:"center"}}>{copied===kp.id?"✓ Скопировано!":"📋 Копировать КП"}</Btn>
                  <button onClick={()=>{if(window.confirm("Удалить это КП на "+fmt(kp.total)+"?"))deleteKP(kp.id);}} style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.15)",borderRadius:13,padding:"7px 12px",fontSize:13,color:T.danger,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s"}}>🗑️</button>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
        {tab==="tasks"&&(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <div style={{display:"flex",gap:8}}><Inp value={newTask} onChange={e=>setNewTask(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addTask()} placeholder="Новая задача…" style={{flex:1}}/><Btn variant="primary" onClick={addTask} style={{padding:"11px 16px"}}>+</Btn></div>
            {(client.tasks||[]).length===0&&<div style={{textAlign:"center",padding:40,color:T.textSec,fontSize:14}}>Нет задач</div>}
            {(client.tasks||[]).map(task=>(
              <Card key={task.id} style={{padding:"12px 15px",display:"flex",alignItems:"center",gap:10}}>
                <button onClick={()=>toggleTask(task.id)} style={{width:22,height:22,borderRadius:11,border:`2px solid ${task.done?T.green:T.border}`,background:task.done?"linear-gradient(135deg,#3db96a,#2d9a54)":"transparent",cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s"}}>{task.done&&<span style={{color:"#fff",fontSize:11,fontWeight:700}}>✓</span>}</button>
                <div style={{flex:1,fontSize:14,color:task.done?T.textDim:T.text,textDecoration:task.done?"line-through":"none",transition:"all 0.2s"}}>{task.text}</div>
                <button onClick={()=>deleteTask(task.id)} style={{background:"none",border:"none",fontSize:14,cursor:"pointer",color:T.textDim,transition:"color 0.2s"}}>✕</button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── CALCULATOR ───────────────────────────────────────────────────────────────
function Calculator({clients,kpClientId,setKpClientId,kpItems,setKpItems,kpStep,setKpStep,kpDiscount,setKpDiscount,onSaveKP,onAddClient,isMobile}){
  const[cs,setCs]=useState("");const[showAC,setShowAC]=useState(false);const[showPP,setShowPP]=useState(false);const[editIdx,setEditIdx]=useState(null);
  const[cur,setCur]=useState({productId:null,width:"",depth:"",selectedOptions:[]});const[copied,setCopied]=useState(false);const[saved,setSaved]=useState(false);
  const client=clients.find(c=>c.id===kpClientId);const total=kpItems.reduce((s,i)=>s+calcItem(i),0)*(1-kpDiscount/100);

  function startNew(){setKpClientId(null);setKpItems([]);setKpStep(1);setKpDiscount(0);setCopied(false);setSaved(false);}
  function addItem(){if(!cur.productId||!cur.width||!cur.depth)return;const item={...cur,width:parseFloat(cur.width),depth:parseFloat(cur.depth)};if(editIdx!==null){const u=[...kpItems];u[editIdx]=item;setKpItems(u);setEditIdx(null);}else setKpItems([...kpItems,item]);setCur({productId:null,width:"",depth:"",selectedOptions:[]});setShowPP(false);}
  function copyKP(){if(!client)return;navigator.clipboard?.writeText(generateKPText(client,kpItems,kpDiscount)).catch(()=>{});setCopied(true);setTimeout(()=>setCopied(false),3000);}
  function saveKP(){if(!client||kpItems.length===0)return;onSaveKP(kpClientId,kpItems,kpDiscount);setSaved(true);setTimeout(()=>setSaved(false),2000);}
  const fc=clients.filter(c=>{const q=cs.toLowerCase();return!cs||c.name?.toLowerCase().includes(q)||c.phone?.includes(q);});

  const Steps=()=>(
    <div style={{display:"flex",gap:6,alignItems:"center"}}>
      {["Клиент","Позиции","КП"].map((label,i)=>(
        <div key={i} style={{display:"flex",alignItems:"center",gap:5}}>
          <div style={{width:22,height:22,borderRadius:11,background:kpStep>i+1?"linear-gradient(135deg,#3db96a,#2d9a54)":kpStep===i+1?"linear-gradient(135deg,#c9a84c,#a8893a)":"rgba(255,255,255,0.06)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:kpStep>=i+1?"#fff":T.textDim,transition:"all 0.3s"}}>{kpStep>i+1?"✓":i+1}</div>
          <span style={{fontSize:11,color:kpStep===i+1?T.gold:T.textDim,fontWeight:kpStep===i+1?700:400}}>{label}</span>
          {i<2&&<span style={{color:T.textDim,fontSize:10}}>›</span>}
        </div>
      ))}
    </div>
  );

  return(
    <div className="fade-in">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:10}}>
        <div>
          {!isMobile&&<div style={{fontSize:10,color:T.textDim,letterSpacing:3,marginBottom:3,fontWeight:600}}>РАСЧЁТ</div>}
          <div style={{fontSize:isMobile?22:28,fontWeight:800,fontFamily:T.serif}}>🧮 Расчёт КП</div>
        </div>
        <div style={{display:"flex",gap:9,alignItems:"center"}}>
          <Steps/>
          {(kpClientId||kpItems.length>0)&&<Btn variant="ghost" onClick={startNew} style={{fontSize:11,padding:"7px 13px"}}>Сбросить</Btn>}
        </div>
      </div>
      <div style={{paddingBottom:isMobile?110:0}}>
        {kpStep===1&&(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <Inp value={cs} onChange={e=>setCs(e.target.value)} placeholder="Поиск клиента…"/>
            <Btn variant="ghost" onClick={()=>setShowAC(true)} style={{justifyContent:"center"}}>➕ Новый клиент</Btn>
            {fc.map(c=>{const st=STATUSES.find(s=>s.id===c.status);return(
              <Card key={c.id} onClick={()=>{setKpClientId(c.id);setKpStep(2);}} style={{padding:"13px 15px",display:"flex",alignItems:"center",gap:12,cursor:"pointer"}}>
                <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600}}>{c.name}</div><div style={{fontSize:12,color:T.textSec}}>{c.phone}</div></div>
                <Tag color={st?.color} light={st?.light}>{st?.label}</Tag>
              </Card>
            );})}
          </div>
        )}
        {kpStep===2&&(
          <div style={{display:"flex",flexDirection:"column",gap:11}}>
            <GlassCard style={{padding:"13px 16px",display:"flex",alignItems:"center",gap:10}}>
              <div style={{fontSize:20}}>👤</div>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600}}>{client?.name}</div><div style={{fontSize:12,color:T.textSec}}>{client?.phone}</div></div>
              <button onClick={()=>setKpStep(1)} style={{background:"none",border:"none",color:T.textSec,cursor:"pointer",fontSize:12,fontFamily:T.font,fontWeight:600}}>Сменить</button>
            </GlassCard>

            {kpItems.map((item,idx)=>{const p=PRODUCTS.find(pr=>pr.id===item.productId);return(
              <GlassCard key={idx} style={{padding:"14px 16px",borderLeft:`3px solid ${p?.color||T.border}`}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <div style={{fontSize:14,fontWeight:700}}>{p?.emoji} {p?.shortName}</div>
                  <div style={{fontSize:16,fontWeight:800,color:T.gold,fontFamily:T.mono}}>{fmt(calcItem(item))}</div>
                </div>
                <div style={{fontSize:12,color:T.textSec}}>📐 {item.width}×{item.depth}м = {(item.width*item.depth).toFixed(2)}м²</div>
                {item.selectedOptions?.length>0&&<div style={{fontSize:11,color:T.textSec,marginTop:3}}>⚙️ {item.selectedOptions.map(oid=>p?.options.find(o=>o.id===oid)?.label).join(", ")}</div>}
                <div style={{display:"flex",gap:10,marginTop:8}}>
                  <button onClick={()=>{setCur({productId:item.productId,width:String(item.width),depth:String(item.depth),selectedOptions:item.selectedOptions||[]});setEditIdx(idx);setShowPP(true);}} style={{fontSize:12,background:"none",border:"none",color:T.textSec,cursor:"pointer",fontWeight:600}}>✏️ Изменить</button>
                  <button onClick={()=>setKpItems(kpItems.filter((_,i)=>i!==idx))} style={{fontSize:12,background:"none",border:"none",color:T.danger,cursor:"pointer",fontWeight:600}}>🗑️ Удалить</button>
                </div>
              </GlassCard>
            );})}

            {!showPP&&<Btn variant="ghost" onClick={()=>{setCur({productId:null,width:"",depth:"",selectedOptions:[]});setEditIdx(null);setShowPP(true);}} style={{justifyContent:"center"}}>➕ Добавить позицию</Btn>}

            {showPP&&(
              <GlassCard style={{padding:18,borderTop:`2px solid ${T.gold}`}}>
                <div style={{fontSize:13,fontWeight:700,marginBottom:12,color:T.gold}}>{editIdx!==null?"Редактировать":"Новая позиция"}</div>
                <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:14}}>
                  {PRODUCTS.map(p=>(
                    <button key={p.id} onClick={()=>setCur({...cur,productId:p.id,selectedOptions:[]})} style={{background:cur.productId===p.id?`${p.color}15`:"rgba(255,255,255,0.02)",border:`1px solid ${cur.productId===p.id?`${p.color}40`:T.border}`,borderRadius:12,padding:"10px 13px",display:"flex",alignItems:"center",gap:10,cursor:"pointer",textAlign:"left",transition:"all 0.2s"}}>
                      <span style={{fontSize:18}}>{p.emoji}</span>
                      <div style={{flex:1}}><div style={{fontSize:12,fontWeight:600,color:T.text}}>{p.name}</div><div style={{fontSize:11,color:T.textSec}}>{fmt(p.price)}/м²</div></div>
                      {cur.productId===p.id&&<span style={{color:p.color,fontWeight:700}}>✓</span>}
                    </button>
                  ))}
                </div>
                {cur.productId&&(
                  <>
                    <div style={{display:"flex",gap:10,marginBottom:12}}>
                      {[["ШИРИНА (м)","width","4.5"],["ГЛУБИНА (м)","depth","3.0"]].map(([label,key,ph])=>(
                        <div key={key} style={{flex:1}}><div style={{fontSize:9,color:T.textDim,marginBottom:4,fontWeight:700,letterSpacing:1}}>{label}</div><Inp type="number" value={cur[key]} onChange={e=>setCur({...cur,[key]:e.target.value})} placeholder={ph} step="0.1" min="0"/></div>
                      ))}
                    </div>
                    {cur.width&&cur.depth&&(
                      <div style={{background:T.goldBg,border:`1px solid rgba(201,168,76,0.15)`,borderRadius:12,padding:12,marginBottom:12}}>
                        <div style={{fontSize:11,color:T.textSec}}>Площадь: {(parseFloat(cur.width)*parseFloat(cur.depth)).toFixed(2)} м²</div>
                        <div style={{fontSize:18,fontWeight:800,color:T.gold,fontFamily:T.mono,marginTop:3}}>≈ {fmt(calcItem({...cur,width:parseFloat(cur.width),depth:parseFloat(cur.depth)}))}</div>
                      </div>
                    )}
                    {PRODUCTS.find(p=>p.id===cur.productId)?.options?.length>0&&(
                      <div style={{marginBottom:12}}>
                        <div style={{fontSize:10,color:T.textSec,marginBottom:7,fontWeight:700,letterSpacing:1}}>ОПЦИИ</div>
                        <div style={{display:"flex",flexDirection:"column",gap:6}}>
                          {PRODUCTS.find(p=>p.id===cur.productId).options.map(opt=>{
                            const sel=cur.selectedOptions.includes(opt.id);const area=parseFloat(cur.width||0)*parseFloat(cur.depth||0);
                            return(
                              <button key={opt.id} onClick={()=>setCur({...cur,selectedOptions:sel?cur.selectedOptions.filter(o=>o!==opt.id):[...cur.selectedOptions,opt.id]})} style={{display:"flex",alignItems:"center",gap:9,background:sel?T.goldBg:"rgba(255,255,255,0.02)",border:`1px solid ${sel?"rgba(201,168,76,0.2)":T.border}`,borderRadius:10,padding:"9px 12px",cursor:"pointer",textAlign:"left",transition:"all 0.2s"}}>
                                <div style={{width:18,height:18,borderRadius:9,border:`2px solid ${sel?T.gold:T.border}`,background:sel?T.gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"}}>{sel&&<span style={{color:"#060b07",fontSize:10,fontWeight:700}}>✓</span>}</div>
                                <div style={{flex:1}}><div style={{fontSize:13,color:T.text}}>{opt.label}</div><div style={{fontSize:11,color:T.textSec}}>+{fmt(opt.flat?opt.price:opt.price*area)} {opt.flat?"(фикс)":"/м²"}</div></div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div style={{display:"flex",gap:8}}>
                      <Btn variant="primary" disabled={!cur.width||!cur.depth} onClick={addItem} style={{flex:1,justifyContent:"center"}}>{editIdx!==null?"Сохранить":"Добавить"}</Btn>
                      <Btn variant="ghost" onClick={()=>{setShowPP(false);setEditIdx(null);}} style={{padding:"10px 15px"}}>✕</Btn>
                    </div>
                  </>
                )}
              </GlassCard>
            )}

            {kpItems.length>0&&(
              <GlassCard style={{padding:14}}>
                <div style={{fontSize:10,color:T.textSec,marginBottom:8,fontWeight:700,letterSpacing:1}}>СКИДКА (%)</div>
                <div style={{display:"flex",gap:6}}>{[0,3,5,7,10,15].map(d=><button key={d} onClick={()=>setKpDiscount(d)} style={{flex:1,background:kpDiscount===d?"linear-gradient(135deg,#c9a84c,#a8893a)":"rgba(255,255,255,0.03)",color:kpDiscount===d?"#060b07":T.text,border:`1px solid ${kpDiscount===d?"transparent":T.border}`,borderRadius:9,padding:"8px 0",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:T.font,transition:"all 0.2s"}}>{d}%</button>)}</div>
              </GlassCard>
            )}

            {kpItems.length>0&&(
              <>
                <div style={{background:"linear-gradient(135deg,rgba(201,168,76,0.1),rgba(201,168,76,0.04))",border:"1px solid rgba(201,168,76,0.15)",borderRadius:16,padding:18}}>
                  <div style={{fontSize:12,color:T.textSec,fontWeight:600}}>ИТОГО{kpDiscount>0?` (скидка ${kpDiscount}%)`:""}</div>
                  <div style={{fontSize:30,fontWeight:800,color:T.gold,fontFamily:T.mono,marginTop:2}}>{fmt(total)}</div>
                  <div style={{fontSize:12,color:T.textSec,marginTop:4}}>Предоплата 50%: {fmt(total/2)}</div>
                </div>
                <Btn variant="primary" onClick={()=>setKpStep(3)} style={{justifyContent:"center",width:"100%",padding:"13px",fontSize:15}}>Сформировать КП →</Btn>
              </>
            )}
          </div>
        )}
        {kpStep===3&&client&&(
          <div style={{display:"flex",flexDirection:"column",gap:11}}>
            <Btn variant="ghost" onClick={()=>setKpStep(2)} style={{alignSelf:"flex-start",fontSize:12,padding:"7px 13px"}}>← Назад</Btn>
            <GlassCard style={{padding:18,borderTop:`2px solid ${T.gold}`}}>
              <div style={{fontSize:11,color:T.gold,fontWeight:700,marginBottom:12,letterSpacing:2}}>КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ</div>
              <div style={{fontSize:16,fontWeight:800,marginBottom:4,fontFamily:T.serif}}>🏢 IGS Outdoor</div>
              <div style={{fontSize:13,marginBottom:12,color:T.textSec}}>👤 {client.name}{client.address?` · ${client.address}`:""}</div>
              {kpItems.map((item,i)=>{const p=PRODUCTS.find(pr=>pr.id===item.productId);return(
                <div key={i} style={{borderTop:`1px solid ${T.border}`,paddingTop:11,marginTop:11}}>
                  <div style={{fontSize:14,fontWeight:700}}>{p?.emoji} {p?.name}</div>
                  <div style={{fontSize:12,color:T.textSec,marginTop:2}}>📐 {item.width}×{item.depth}м = {(item.width*item.depth).toFixed(2)}м²</div>
                  {item.selectedOptions?.length>0&&<div style={{fontSize:11,color:T.textSec}}>⚙️ {item.selectedOptions.map(oid=>p?.options.find(o=>o.id===oid)?.label).join(", ")}</div>}
                  <div style={{fontSize:16,fontWeight:800,color:T.gold,fontFamily:T.mono,marginTop:4}}>{fmt(calcItem(item))}</div>
                </div>
              );})}
              <div style={{borderTop:`1px solid ${T.border}`,marginTop:12,paddingTop:12}}>
                {kpDiscount>0&&<div style={{fontSize:12,color:T.textSec,marginBottom:4}}>🏷️ Скидка: {kpDiscount}%</div>}
                <div style={{fontSize:22,fontWeight:800,color:T.gold,fontFamily:T.mono}}>💳 {fmt(total)}</div>
                <div style={{fontSize:13,color:T.textSec,marginTop:4}}>✅ Предоплата: {fmt(total/2)} · Остаток: {fmt(total/2)}</div>
              </div>
            </GlassCard>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              <Btn variant={copied?"green":"primary"} onClick={copyKP} style={{justifyContent:"center",padding:"13px"}}>{copied?"✓ Скопировано!":"📋 Копировать для WhatsApp"}</Btn>
              <Btn variant={saved?"green":"ghost"} onClick={saveKP} style={{justifyContent:"center",padding:"13px"}}>{saved?"✓ Сохранено!":"💾 Сохранить в карточку"}</Btn>
              {client.phone&&<a href={`https://wa.me/${client.phone.replace(/\D/g,"")}`} target="_blank" rel="noreferrer" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:"transparent",color:"#25D366",border:`1px solid ${T.border}`,borderRadius:13,padding:"13px 20px",fontWeight:600,fontSize:14,cursor:"pointer",fontFamily:T.font}}>💬 Открыть WhatsApp</a>}
            </div>
          </div>
        )}
      </div>
      <AddClientModal open={showAC} onClose={()=>setShowAC(false)} onAdd={data=>{const c=onAddClient(data);if(c){setKpClientId(c.id);setKpStep(2);}setShowAC(false);}}/>
    </div>
  );
}

// ─── PRODUCT VISUALIZATIONS ───────────────────────────────────────────────────
function ProductViz({productId,color}){
  const[angle,setAngle]=useState(0);
  const[openPct,setOpenPct]=useState(0);
  const[playing,setPlaying]=useState(false);
  const animRef=useRef(null);

  useEffect(()=>{
    if(!playing)return;
    let start=null;const duration=2000;
    function step(ts){
      if(!start)start=ts;
      const p=Math.min((ts-start)/duration,1);
      const ease=p<0.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
      if(productId==="greenawn"||productId==="igs_premium") setAngle(ease*135);
      else setOpenPct(ease*100);
      if(p<1) animRef.current=requestAnimationFrame(step);
      else{setPlaying(false);setTimeout(()=>{setAngle(0);setOpenPct(0);},1500);}
    }
    animRef.current=requestAnimationFrame(step);
    return()=>cancelAnimationFrame(animRef.current);
  },[playing]);

  const W=320,H=200;
  const c1="rgba(255,255,255,0.85)",c2="rgba(255,255,255,0.4)",c3="rgba(255,255,255,0.15)";

  // Биоклиматическая пергола — поворотные ламели
  if(productId==="greenawn"||productId==="igs_premium"){
    const numLouvers=8;const louverW=28;
    const rad=angle*Math.PI/180;
    const lH=Math.abs(Math.cos(rad))*12+1;
    const shift=productId==="igs_premium"?openPct/100*40:0;
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Колонны */}
          <rect x={30} y={40} width={6} height={140} fill={c2} rx={1}/>
          <rect x={W-36} y={40} width={6} height={140} fill={c2} rx={1}/>
          <rect x={30} y={170} width={6} height={14} fill={c3} rx={1}/>
          <rect x={W-36} y={170} width={6} height={14} fill={c3} rx={1}/>
          {/* Балки */}
          <rect x={28} y={38} width={W-56} height={4} fill={c1} rx={1}/>
          <rect x={28} y={44} width={W-56} height={2} fill={c3} rx={1}/>
          {/* Ламели */}
          {Array.from({length:numLouvers}).map((_,i)=>{
            const x=50+i*(louverW+4)+shift*(i/numLouvers);
            return <g key={i}>
              <rect x={x} y={48-lH/2} width={louverW} height={lH} fill={c1} rx={1} style={{transition:playing?"none":"all 0.3s",transformOrigin:`${x+louverW/2}px ${48}px`}}/>
              {angle>30&&<line x1={x} y1={48+lH/2} x2={x+louverW*0.7} y2={48+lH/2+angle/4} stroke={c3} strokeWidth={0.5}/>}
            </g>;
          })}
          {/* Тени на полу */}
          {angle>20&&Array.from({length:numLouvers}).map((_,i)=>{
            const x=50+i*(louverW+4);
            const shadowW=louverW*Math.sin(rad);
            return <rect key={`s${i}`} x={x+5} y={178} width={shadowW} height={2} fill="rgba(255,255,255,0.06)" rx={1}/>;
          })}
          {/* Водосток стрелки */}
          <path d={`M33,170 L33,182`} stroke={c3} strokeWidth={1} strokeDasharray="2,2"/>
          <path d={`M${W-33},170 L${W-33},182`} stroke={c3} strokeWidth={1} strokeDasharray="2,2"/>
          {/* Подпись */}
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {angle>0?`Ламели: ${Math.round(angle)}°`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>{setPlaying(true);}} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ {productId==="igs_premium"?"Поворот + сдвиг":"Поворот ламелей"}</button>
      </div>
    );
  }

  // Тентовая пергола Toscana — выдвижная крыша
  if(productId==="toscana"){
    const coverX=30+openPct/100*(W-100);
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <rect x={30} y={40} width={6} height={140} fill={c2} rx={1}/>
          <rect x={W-36} y={40} width={6} height={140} fill={c2} rx={1}/>
          <rect x={28} y={38} width={W-56} height={4} fill={c1} rx={1}/>
          {/* Направляющие */}
          <line x1={34} y1={46} x2={W-34} y2={46} stroke={c3} strokeWidth={1}/>
          <line x1={34} y1={56} x2={W-34} y2={56} stroke={c3} strokeWidth={1}/>
          {/* Тент (ткань) */}
          <path d={`M34,46 Q${34+(coverX-34)*0.3},52 ${Math.min(coverX,W-40)},46 L${Math.min(coverX,W-40)},56 Q${34+(coverX-34)*0.3},62 34,56 Z`} fill="rgba(255,255,255,0.2)" stroke={c2} strokeWidth={0.5}/>
          {/* Складки ткани */}
          {Array.from({length:6}).map((_,i)=>{
            const fx=34+i*((coverX-34)/6);
            if(fx>coverX-10)return null;
            return <path key={i} d={`M${fx},46 Q${fx+8},51 ${fx+16},46`} fill="none" stroke={c3} strokeWidth={0.5}/>;
          })}
          {/* Земля/пол */}
          <line x1={20} y1={180} x2={W-20} y2={180} stroke={c3} strokeWidth={0.5}/>
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {openPct>0?`Раскрыто: ${Math.round(openPct)}%`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>setPlaying(true)} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ Выдвинуть крышу</button>
      </div>
    );
  }

  // Слайдинг — раздвижное остекление
  if(productId==="sliding"){
    const panels=4;const panelW=(W-80)/panels;
    const slideX=openPct/100*panelW*1.5;
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Рама */}
          <rect x={28} y={30} width={W-56} height={150} fill="none" stroke={c2} strokeWidth={2} rx={2}/>
          {/* Направляющая снизу */}
          <rect x={30} y={178} width={W-60} height={3} fill={c3} rx={1}/>
          {/* Стеклянные панели */}
          {Array.from({length:panels}).map((_,i)=>{
            const baseX=36+i*panelW;
            const shift=i>=2?slideX*(i-1):0;
            return <g key={i}>
              <rect x={baseX+shift} y={33} width={panelW-6} height={144} fill="rgba(255,255,255,0.04)" stroke={c2} strokeWidth={1} rx={1}/>
              {/* Блик на стекле */}
              <line x1={baseX+shift+8} y1={38} x2={baseX+shift+8} y2={170} stroke="rgba(255,255,255,0.08)" strokeWidth={1}/>
              <line x1={baseX+shift+12} y1={38} x2={baseX+shift+12} y2={170} stroke="rgba(255,255,255,0.04)" strokeWidth={1}/>
              {/* Ручка */}
              <rect x={baseX+shift+panelW-16} y={100} width={3} height={20} fill={c2} rx={1}/>
            </g>;
          })}
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {openPct>0?`Открыто: ${Math.round(openPct)}%`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>setPlaying(true)} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ Раздвинуть</button>
      </div>
    );
  }

  // Гильотина — поднимающееся стекло
  if(productId==="guillotine"){
    const liftY=openPct/100*110;
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Рама */}
          <rect x={40} y={25} width={W-80} height={155} fill="none" stroke={c2} strokeWidth={2} rx={2}/>
          {/* Направляющие вертикальные */}
          <rect x={42} y={27} width={3} height={150} fill={c3} rx={1}/>
          <rect x={W-45} y={27} width={3} height={150} fill={c3} rx={1}/>
          {/* Стеклянные секции (2 шт) */}
          {[0,1].map(i=>{
            const panelW=(W-90)/2;
            const px=48+i*(panelW+6);
            return <g key={i}>
              <rect x={px} y={60-liftY} width={panelW} height={115} fill="rgba(255,255,255,0.05)" stroke={c2} strokeWidth={1} rx={1}/>
              <line x1={px+10} y1={65-liftY} x2={px+10} y2={168-liftY} stroke="rgba(255,255,255,0.06)" strokeWidth={1}/>
              <line x1={px+14} y1={65-liftY} x2={px+14} y2={168-liftY} stroke="rgba(255,255,255,0.03)" strokeWidth={1}/>
            </g>;
          })}
          {/* Цепной механизм */}
          <circle cx={W-55} cy={40} r={4} fill="none" stroke={c2} strokeWidth={1}/>
          <line x1={W-55} y1={44} x2={W-55} y2={44+liftY*0.3} stroke={c3} strokeWidth={1} strokeDasharray="2,1"/>
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {openPct>0?`Поднято: ${Math.round(openPct)}%`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>setPlaying(true)} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ Поднять</button>
      </div>
    );
  }

  // Zip-шторы — опускающийся экран
  if(productId==="zip"){
    const dropY=openPct/100*120;
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Кассета сверху */}
          <rect x={40} y={25} width={W-80} height={14} fill={c2} rx={3}/>
          <rect x={40} y={30} width={W-80} height={5} fill={c3} rx={1}/>
          {/* Направляющие */}
          <rect x={40} y={39} width={3} height={145} fill={c3} rx={1}/>
          <rect x={W-43} y={39} width={3} height={145} fill={c3} rx={1}/>
          {/* Ткань шторы */}
          <rect x={44} y={39} width={W-88} height={dropY} fill="rgba(255,255,255,0.08)" stroke={c3} strokeWidth={0.5}/>
          {/* Текстура ткани */}
          {dropY>20&&Array.from({length:Math.floor(dropY/15)}).map((_,i)=>(
            <line key={i} x1={44} y1={45+i*15} x2={W-44} y2={45+i*15} stroke="rgba(255,255,255,0.03)" strokeWidth={0.5}/>
          ))}
          {/* Нижний барьер */}
          <rect x={44} y={39+dropY-3} width={W-88} height={4} fill={c2} rx={1}/>
          {/* Ветер */}
          {dropY>50&&<>
            <path d={`M${W-25},80 Q${W-15},82 ${W-5},78`} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1}/>
            <path d={`M${W-25},100 Q${W-15},102 ${W-5},98`} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={1}/>
          </>}
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {openPct>0?`Опущено: ${Math.round(openPct)}%`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>setPlaying(true)} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ Опустить штору</button>
      </div>
    );
  }

  // Маркизы — выдвижной навес
  if(productId==="marquise"){
    const extendX=openPct/100*(W-120);
    return(
      <div style={{position:"relative"}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Стена */}
          <rect x={20} y={20} width={8} height={165} fill={c2} rx={1}/>
          <rect x={10} y={20} width={18} height={4} fill={c3}/>
          {/* Кассета */}
          <rect x={28} y={35} width={16} height={12} fill={c2} rx={3}/>
          {/* Ткань маркизы */}
          {extendX>5&&<>
            <path d={`M32,40 L${32+extendX},40 L${32+extendX},${40+extendX*0.35} L32,47 Z`} fill="rgba(255,255,255,0.1)" stroke={c2} strokeWidth={1}/>
            {/* Полосы на ткани */}
            {Array.from({length:Math.floor(extendX/25)}).map((_,i)=>{
              const fx=40+i*25;
              if(fx>32+extendX-5)return null;
              const fy1=40;const fy2=40+(fx-32)*0.35;
              return <line key={i} x1={fx} y1={fy1} x2={fx} y2={fy2} stroke="rgba(255,255,255,0.05)" strokeWidth={0.5}/>;
            })}
          </>}
          {/* Выдвижной рычаг */}
          <line x1={32} y1={47} x2={32+extendX*0.4} y2={47+extendX*0.3} stroke={c3} strokeWidth={1}/>
          {extendX>20&&<line x1={32+extendX*0.4} y1={47+extendX*0.3} x2={32+extendX} y2={40+extendX*0.35} stroke={c3} strokeWidth={1}/>}
          {/* Тень */}
          {extendX>20&&<ellipse cx={32+extendX*0.5} cy={178} rx={extendX*0.4} ry={4} fill="rgba(255,255,255,0.03)"/>}
          {/* Земля */}
          <line x1={10} y1={184} x2={W-10} y2={184} stroke={c3} strokeWidth={0.5}/>
          <text x={W/2} y={H-4} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="'Satoshi',system-ui">
            {openPct>0?`Выдвинуто: ${Math.round(openPct)}%`:"Нажмите ▶ для демо"}
          </text>
        </svg>
        <button onClick={()=>setPlaying(true)} disabled={playing} style={{position:"absolute",bottom:20,right:16,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:10,padding:"6px 14px",fontSize:12,color:"#fff",cursor:playing?"not-allowed":"pointer",fontFamily:T.font,fontWeight:600,opacity:playing?0.4:1}}>▶ Выдвинуть маркизу</button>
      </div>
    );
  }

  return null;
}

// ─── CATALOG ─────────────────────────────────────────────────────────────────
function Catalog({isMobile}){
  const[selected,setSelected]=useState(null);const product=PRODUCTS.find(p=>p.id===selected);
  return(
    <div className="fade-in">
      {!isMobile&&<div style={{marginBottom:20}}><div style={{fontSize:10,color:T.textDim,letterSpacing:3,marginBottom:3,fontWeight:600}}>ПРОДУКТЫ</div><div style={{fontSize:28,fontWeight:800,fontFamily:T.serif}}>Каталог</div></div>}
      {isMobile&&<div style={{fontSize:22,fontWeight:800,marginBottom:14,padding:"16px 14px 0",fontFamily:T.serif}}>📋 Каталог</div>}
      <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(auto-fill,minmax(210px,1fr))",gap:10,padding:isMobile?"0 12px 110px":0}}>
        {PRODUCTS.map(p=>(
          <GlassCard key={p.id} onClick={()=>setSelected(p.id)} style={{padding:18,cursor:"pointer",borderLeft:`3px solid ${p.color}`,transition:"all 0.25s"}} className="hover-lift">
            <div style={{fontSize:30,marginBottom:9}}>{p.emoji}</div>
            <div style={{fontSize:14,fontWeight:700,color:T.text,marginBottom:3,lineHeight:1.3}}>{p.shortName}</div>
            <div style={{fontSize:10,color:T.textSec,marginBottom:9}}>{p.tag}</div>
            <div style={{fontSize:17,fontWeight:800,color:p.color,fontFamily:T.mono}}>{fmt(p.price)}</div>
            <div style={{fontSize:9,color:T.textDim,marginTop:1}}>за м²</div>
          </GlassCard>
        ))}
      </div>
      <Drawer open={!!product} onClose={()=>setSelected(null)} title={product?`${product.emoji} ${product.name}`:""} width={520}>
        {product&&(
          <>
            {/* Интерактивная визуализация */}
            <div style={{background:"rgba(0,0,0,0.3)",borderRadius:16,padding:"16px 8px 8px",marginBottom:20,border:"1px solid rgba(255,255,255,0.06)",overflow:"hidden"}}>
              <div style={{fontSize:10,color:T.textSec,fontWeight:700,letterSpacing:1.5,marginBottom:8,paddingLeft:8}}>ИНТЕРАКТИВНАЯ СХЕМА</div>
              <div style={{display:"flex",justifyContent:"center"}}>
                <ProductViz productId={product.id} color={product.color}/>
              </div>
            </div>

            <div style={{background:`${product.color}12`,borderRadius:14,padding:16,marginBottom:16,border:`1px solid ${product.color}20`}}>
              <div style={{fontSize:11,color:T.textSec,fontWeight:600}}>Цена за м²</div>
              <div style={{fontSize:26,fontWeight:800,color:product.color,fontFamily:T.mono}}>{fmt(product.price)}</div>
            </div>
            <div style={{fontSize:14,color:T.textSec,marginBottom:18,lineHeight:1.6}}>{product.desc}</div>

            {/* Как это работает */}
            <div style={{fontSize:10,fontWeight:700,color:T.textSec,marginBottom:10,letterSpacing:1.5}}>КАК ЭТО РАБОТАЕТ</div>
            <div style={{background:"rgba(255,255,255,0.02)",borderRadius:12,padding:14,marginBottom:18,border:`1px solid ${T.border}`}}>
              {product.id==="greenawn"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>Алюминиевые ламели поворачиваются от 0° до 135° с помощью мотора Somfy. При 0° — полная тень. При 135° — максимум света и вентиляция. Дождевая вода стекает через ламели в водосток внутри колонн.</div>}
              {product.id==="igs_premium"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>Ламели не только поворачиваются (0–135°), но и сдвигаются в сторону, полностью открывая пространство над головой. Утеплённые пенные ламели обеспечивают герметичность в закрытом состоянии.</div>}
              {product.id==="toscana"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>ПВХ-крыша выдвигается по алюминиевым направляющим. В сложенном виде занимает минимум места. Проекция до 13.5 метров. Европейский итальянский дизайн и качество Pergotek.</div>}
              {product.id==="sliding"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>2–4 стеклянные панели скользят по направляющим. Панели могут складываться друг за друга, полностью открывая проём. Бесшумное движение на роликовом механизме.</div>}
              {product.id==="guillotine"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>Стеклянные секции поднимаются вертикально вверх с помощью цепного привода. Ламинированное стекло для безопасности. Доступна полная автоматизация с пультом.</div>}
              {product.id==="zip"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>Ткань Dickson опускается из кассеты по боковым направляющим (zip-система). Не вырвет ветром до 180 км/ч. Защищает от солнца, ветра и насекомых одновременно.</div>}
              {product.id==="marquise"&&<div style={{fontSize:13,color:T.textSec,lineHeight:1.6}}>Складной навес выдвигается от стены на рычажном механизме. Ткань натягивается автоматически. Можно выбрать ручное или моторизированное управление. Компактно складывается к стене.</div>}
            </div>

            <div style={{fontSize:10,fontWeight:700,color:T.textSec,marginBottom:10,letterSpacing:1.5}}>ПРЕИМУЩЕСТВА</div>
            {product.features.map(f=><div key={f} style={{display:"flex",gap:9,marginBottom:8}}><span style={{color:product.color}}>✓</span><span style={{fontSize:14}}>{f}</span></div>)}
            {product.options?.length>0&&(<>
              <div style={{fontSize:10,fontWeight:700,color:T.textSec,marginTop:20,marginBottom:10,letterSpacing:1.5}}>ДОП. ОПЦИИ</div>
              {product.options.map(opt=><div key={opt.id} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:`1px solid ${T.border}`}}><span style={{fontSize:14}}>{opt.label}</span><span style={{fontSize:14,color:product.color,fontFamily:T.mono,fontWeight:600}}>+{fmt(opt.price)}{opt.flat?"":"/м²"}</span></div>)}
            </>)}
          </>
        )}
      </Drawer>
    </div>
  );
}

// ─── PRICE EDITOR ─────────────────────────────────────────────────────────────
function PriceEditor({onPricesChanged,isMobile}){
  const[draft,setDraft]=useState(()=>{const d={};PRODUCTS.forEach(p=>{d[p.id]={price:p.price,options:{}};p.options.forEach(o=>{d[p.id].options[o.id]=o.price;});});return d;});
  const[saved,setSaved]=useState(false);const[expanded,setExpanded]=useState(null);
  function setBase(pid,val){const n=parseInt(val.replace(/\D/g,""),10);setDraft(prev=>({...prev,[pid]:{...prev[pid],price:isNaN(n)?0:n}}));setSaved(false);}
  function setOpt(pid,oid,val){const n=parseInt(val.replace(/\D/g,""),10);setDraft(prev=>({...prev,[pid]:{...prev[pid],options:{...prev[pid].options,[oid]:isNaN(n)?0:n}}}));setSaved(false);}
  function handleSave(){applyPrices(draft);savePrices(draft);onPricesChanged();setSaved(true);setTimeout(()=>setSaved(false),2000);}

  return(
    <div className="fade-in">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:10}}>
        <div>
          {!isMobile&&<div style={{fontSize:10,color:T.textDim,letterSpacing:3,marginBottom:3,fontWeight:600}}>УПРАВЛЕНИЕ</div>}
          <div style={{fontSize:isMobile?22:28,fontWeight:800,fontFamily:T.serif}}>💰 Цены</div>
          <div style={{fontSize:12,color:T.textSec,marginTop:2}}>Редактор цен на продукты и опции</div>
        </div>
        <Btn variant={saved?"green":"primary"} onClick={handleSave} style={{padding:"10px 22px"}}>{saved?"✓ Сохранено":"💾 Сохранить"}</Btn>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:8,paddingBottom:isMobile?110:0}}>
        {PRODUCTS.map(p=>{const isOpen=expanded===p.id;const d=draft[p.id]||{price:p.price,options:{}};const baseChanged=d.price!==p.price;return(
          <GlassCard key={p.id} style={{overflow:"hidden",borderLeft:`3px solid ${p.color}`}}>
            <button onClick={()=>setExpanded(isOpen?null:p.id)} style={{width:"100%",background:"none",border:"none",cursor:"pointer",padding:"14px 18px",display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
              <span style={{fontSize:22}}>{p.emoji}</span>
              <div style={{flex:1}}><div style={{fontSize:14,fontWeight:700,color:T.text}}>{p.shortName}</div><div style={{fontSize:10,color:T.textSec,marginTop:2}}>{p.tag}</div></div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:15,fontWeight:800,color:baseChanged?T.gold:p.color,fontFamily:T.mono}}>{new Intl.NumberFormat("ru-KZ").format(d.price)} ₸</div>
                <div style={{fontSize:9,color:T.textDim}}>за м²</div>
              </div>
              <span style={{fontSize:14,color:T.textDim,transform:isOpen?"rotate(180deg)":"none",display:"inline-block",transition:"transform 0.3s"}}>▾</span>
            </button>
            {isOpen&&(
              <div style={{borderTop:`1px solid ${T.border}`,padding:"14px 18px",display:"flex",flexDirection:"column",gap:12}}>
                <div>
                  <div style={{fontSize:10,color:T.textSec,marginBottom:6,fontWeight:700,letterSpacing:1}}>БАЗОВАЯ ЦЕНА (₸/м²)</div>
                  <div style={{position:"relative"}}>
                    <Inp value={new Intl.NumberFormat("ru-KZ").format(d.price)} onChange={e=>setBase(p.id,e.target.value)} style={{fontSize:17,fontWeight:700,color:p.color,paddingRight:38}} inputMode="numeric"/>
                    <span style={{position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",color:T.textDim,fontSize:13}}>₸</span>
                  </div>
                  {baseChanged&&<div style={{fontSize:10,color:T.textSec,marginTop:4}}>Было: <span style={{textDecoration:"line-through",color:T.textDim}}>{new Intl.NumberFormat("ru-KZ").format(p.price)} ₸</span> → <span style={{color:T.gold,fontWeight:600}}>{new Intl.NumberFormat("ru-KZ").format(d.price)} ₸</span></div>}
                </div>
                {p.options.length>0&&(
                  <div>
                    <div style={{fontSize:10,color:T.textSec,marginBottom:8,fontWeight:700,letterSpacing:1}}>ДОП. ОПЦИИ</div>
                    <div style={{display:"flex",flexDirection:"column",gap:8}}>
                      {p.options.map(opt=>{const ov=d.options[opt.id]??opt.price;const changed=ov!==opt.price;return(
                        <div key={opt.id} style={{background:"rgba(255,255,255,0.02)",borderRadius:12,padding:"11px 13px",border:`1px solid ${T.border}`}}>
                          <div style={{display:"flex",justifyContent:"space-between",marginBottom:7}}><span style={{fontSize:12,color:T.text,fontWeight:500}}>{opt.label}</span><span style={{fontSize:9,color:T.textDim,fontWeight:600}}>{opt.flat?"фиксированная":"за м²"}</span></div>
                          <div style={{position:"relative"}}>
                            <Inp value={new Intl.NumberFormat("ru-KZ").format(ov)} onChange={e=>setOpt(p.id,opt.id,e.target.value)} style={{background:"rgba(255,255,255,0.03)",paddingRight:38,fontSize:14}} inputMode="numeric"/>
                            <span style={{position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",color:T.textDim,fontSize:12}}>₸</span>
                          </div>
                          {changed&&<div style={{fontSize:9,color:T.textSec,marginTop:4}}>Было: <span style={{textDecoration:"line-through",color:T.textDim}}>{new Intl.NumberFormat("ru-KZ").format(opt.price)} ₸</span> → <span style={{color:T.gold,fontWeight:600}}>{new Intl.NumberFormat("ru-KZ").format(ov)} ₸</span></div>}
                        </div>
                      );})}
                    </div>
                  </div>
                )}
              </div>
            )}
          </GlassCard>
        );})}
        <GlassCard style={{padding:"13px 16px",display:"flex",alignItems:"center",gap:10,background:"rgba(201,168,76,0.04)",border:"1px solid rgba(201,168,76,0.1)"}}>
          <span style={{fontSize:18}}>ℹ️</span>
          <div style={{fontSize:12,color:T.textSec}}>Изменения применяются ко всем новым расчётам КП после нажатия <b style={{color:T.gold}}>Сохранить</b>.</div>
        </GlassCard>
      </div>
    </div>
  );
}

// ─── ROOT CRM ─────────────────────────────────────────────────────────────────
export default function CRM({currentUser:propUser,onShowUserManager:propShowUM,onLogout:propLogout}){
  const isMobile=useIsMobile();
  const[page,setPage]=useState("dashboard");
  const[clients,setClients]=useState([]);
  const[selectedClientId,setSelectedClientId]=useState(null);
  const[loading,setLoading]=useState(true);
  const[storageStatus,setStorageStatus]=useState("idle");
  const[pricesVersion,setPricesVersion]=useState(0);
  const[kpClientId,setKpClientId]=useState(null);
  const[kpItems,setKpItems]=useState([]);
  const[kpStep,setKpStep]=useState(1);
  const[kpDiscount,setKpDiscount]=useState(0);

  const currentUser=propUser||{login:"zhan",role:"admin"};
  const onLogout=propLogout||(()=>{});
  const onShowUserManager=propShowUM||null;
  const skipSaveRef=useRef(false); // флаг чтобы не сохранять при получении данных из firebase

  // Загрузка данных: сначала localStorage (мгновенно), потом Firebase (async)
  useEffect(()=>{
    // 1) Мгновенно из localStorage
    const prices=loadPrices();applyPrices(prices);
    setClients(loadClients());
    setLoading(false);

    // 2) Асинхронно из Firebase
    (async()=>{
      try {
        const [fbClients, fbPrices] = await Promise.all([
          dbGet("clients"),
          dbGet("prices")
        ]);
        if(fbPrices) { applyPrices(fbPrices); localStorage.setItem(PRICES_KEY,JSON.stringify(fbPrices)); }
        if(Array.isArray(fbClients) && fbClients.length > 0) {
          skipSaveRef.current = true;
          setClients(fbClients);
          localStorage.setItem(STORAGE_KEY,JSON.stringify(fbClients));
          setTimeout(()=>{ skipSaveRef.current = false; }, 500);
        } else if(fbClients === null) {
          // Firebase пуст — загружаем локальные данные в Firebase
          const local = loadClients();
          if(local.length > 0) dbSet("clients", local);
        }
      } catch(e) { console.error("Firebase load error:", e); }
    })();

    // 3) Realtime подписка на изменения клиентов
    const unsubClients = dbListen("clients", (data) => {
      if(Array.isArray(data)) {
        skipSaveRef.current = true;
        setClients(data);
        localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
        setTimeout(()=>{ skipSaveRef.current = false; }, 500);
      }
    });

    // 4) Realtime подписка на цены
    const unsubPrices = dbListen("prices", (data) => {
      if(data) { applyPrices(data); localStorage.setItem(PRICES_KEY,JSON.stringify(data)); }
    });

    return ()=>{ unsubClients(); unsubPrices(); };
  },[]);

  // Сохранение клиентов при изменении (пропускаем если данные пришли из firebase)
  useEffect(()=>{
    if(loading) return;
    if(skipSaveRef.current) { setStorageStatus("saved"); setTimeout(()=>setStorageStatus("idle"),1000); return; }
    setStorageStatus("saving");
    const ok=saveClients(clients);
    setStorageStatus(ok?"saved":"error");
    setTimeout(()=>setStorageStatus("idle"),1800);
  },[clients]);

  function addClient(data){const c={id:Date.now().toString(),...data,status:"lead",kps:[],tasks:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};setClients(prev=>[c,...prev]);return c;}
  function updateClient(id,data){setClients(prev=>prev.map(c=>c.id===id?{...c,...data,updatedAt:new Date().toISOString()}:c));}
  function deleteClient(id){setClients(prev=>prev.filter(c=>c.id!==id));}
  function saveKP(clientId,items,discount){const kp={id:Date.now().toString(),items,discount,total:items.reduce((s,i)=>s+calcItem(i),0)*(1-discount/100),createdAt:new Date().toISOString()};setClients(prev=>prev.map(c=>c.id!==clientId?c:{...c,kps:[kp,...(c.kps||[])],status:c.status==="lead"?"kp_sent":c.status,updatedAt:new Date().toISOString()}));}
  function goToClient(id){setSelectedClientId(id);setPage("client-detail");}
  function startKP(clientId=null){setKpClientId(clientId);setKpItems([]);setKpStep(clientId?2:1);setKpDiscount(0);setPage("calculator");}

  const selectedClient=clients.find(c=>c.id===selectedClientId);

  if(loading)return(
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:14}}>
      <GlobalStyles/>
      <div style={{fontSize:44}}>🌿</div>
      <div style={{color:T.gold,fontFamily:T.serif,fontSize:20,fontWeight:800}}>IGS Outdoor CRM</div>
      <div style={{color:T.textSec,fontFamily:T.font,fontSize:13}}>Загрузка…</div>
    </div>
  );

  const showNav=page!=="client-detail";
  const dashProps={clients,onGoToClient:goToClient,onStartKP:startKP,onGoToPage:setPage,currentUser,onLogout,onShowUserManager};
  const calcProps={clients,kpClientId,setKpClientId,kpItems,setKpItems,kpStep,setKpStep,kpDiscount,setKpDiscount,onSaveKP:saveKP,onAddClient:addClient};

  if(!isMobile)return(
    <div style={{display:"flex",minHeight:"100vh",background:T.bg,position:"relative"}}>
      <GlobalStyles/>
      <StorageBadge status={storageStatus}/>
      {/* Subtle background pattern */}
      <div style={{position:"fixed",inset:0,background:"url('data:image/svg+xml,%3Csvg width=\"60\" height=\"60\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cpath d=\"M0 0h60v60H0z\" fill=\"none\"/%3E%3Cpath d=\"M30 0v60M0 30h60\" stroke=\"rgba(255,255,255,0.008)\" stroke-width=\"0.5\"/%3E%3C/svg%3E')",pointerEvents:"none",zIndex:0}}/>
      {showNav&&<Sidebar page={page} setPage={setPage} currentUser={currentUser} onLogout={onLogout} onShowUserManager={onShowUserManager}/>}
      <main style={{flex:1,marginLeft:showNav?240:0,padding:"28px 34px",minHeight:"100vh",overflowY:"auto",position:"relative",zIndex:1}}>
        {page==="dashboard"&&<Dashboard {...dashProps} isMobile={false}/>}
        {page==="clients"&&<ClientList clients={clients} onGoToClient={goToClient} onAddClient={addClient} onDeleteClient={id=>{deleteClient(id);}} isMobile={false} currentUser={currentUser}/>}
        {page==="client-detail"&&selectedClient&&<ClientDetail client={selectedClient} onBack={()=>setPage("clients")} onUpdate={data=>updateClient(selectedClient.id,data)} onDelete={()=>{deleteClient(selectedClient.id);setPage("clients");}} onStartKP={()=>startKP(selectedClient.id)} isMobile={false} currentUser={currentUser}/>}
        {page==="calculator"&&<Calculator {...calcProps} isMobile={false}/>}
        {page==="catalog"&&<Catalog isMobile={false}/>}
        {page==="prices"&&can(currentUser,"edit_prices")&&<PriceEditor key={pricesVersion} onPricesChanged={()=>setPricesVersion(v=>v+1)} isMobile={false}/>}
      </main>
    </div>
  );

  return(
    <div style={{background:T.bg,minHeight:"100vh"}}>
      <GlobalStyles/>
      <StorageBadge status={storageStatus}/>
      {page==="dashboard"&&<Dashboard {...dashProps} isMobile/>}
      {page==="clients"&&<div style={{padding:"16px 0 0"}}><ClientList clients={clients} onGoToClient={goToClient} onAddClient={addClient} onDeleteClient={id=>{deleteClient(id);}} isMobile currentUser={currentUser}/></div>}
      {page==="client-detail"&&selectedClient&&<ClientDetail client={selectedClient} onBack={()=>setPage("clients")} onUpdate={data=>updateClient(selectedClient.id,data)} onDelete={()=>{deleteClient(selectedClient.id);setPage("clients");}} onStartKP={()=>startKP(selectedClient.id)} isMobile currentUser={currentUser}/>}
      {page==="calculator"&&<div style={{padding:"16px 13px 0"}}><Calculator {...calcProps} isMobile/></div>}
      {page==="catalog"&&<Catalog isMobile/>}
      {page==="prices"&&can(currentUser,"edit_prices")&&<div style={{padding:"16px 13px 0"}}><PriceEditor key={pricesVersion} onPricesChanged={()=>setPricesVersion(v=>v+1)} isMobile/></div>}
      {showNav&&<BottomNav page={page} setPage={setPage} currentUser={currentUser}/>}
    </div>
  );
}
