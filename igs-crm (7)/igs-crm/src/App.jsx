import { useState, useEffect } from "react";
import CRM from "./CRM.jsx";
import { dbSet, dbGet, dbListen, isOnline } from "./firebase.js";

// ─── PERMISSIONS ──────────────────────────────────────────────────────────────
export const PERMISSIONS = {
  view_dashboard:  { label:"Главная (дашборд)",      icon:"🏠" },
  view_clients:    { label:"Просмотр клиентов",      icon:"👁️" },
  add_clients:     { label:"Добавлять клиентов",     icon:"➕" },
  edit_clients:    { label:"Редактировать клиентов", icon:"✏️" },
  delete_clients:  { label:"Удалять клиентов",       icon:"🗑️" },
  view_calculator: { label:"Расчёт КП",              icon:"🧮" },
  view_catalog:    { label:"Каталог",                icon:"📋" },
  edit_prices:     { label:"Редактировать цены",     icon:"💰" },
};

export const ROLE_PRESETS = {
  admin:        { label:"Администратор",  icon:"👑", color:"#c9a84c", perms:Object.fromEntries(Object.keys(PERMISSIONS).map(k=>[k,true])) },
  manager:      { label:"Менеджер",       icon:"💼", color:"#3db96a", perms:{view_dashboard:true,view_clients:true,add_clients:true,edit_clients:true,delete_clients:false,view_calculator:true,view_catalog:true,edit_prices:false} },
  sales:        { label:"Продавец",       icon:"🤝", color:"#2563eb", perms:{view_dashboard:true,view_clients:true,add_clients:true,edit_clients:false,delete_clients:false,view_calculator:true,view_catalog:true,edit_prices:false} },
  readonly:     { label:"Только чтение", icon:"👀", color:"#7c3aed", perms:{view_dashboard:true,view_clients:true,add_clients:false,edit_clients:false,delete_clients:false,view_calculator:false,view_catalog:true,edit_prices:false} },
  catalog_only: { label:"Только каталог",icon:"📋", color:"#6b7280", perms:{view_dashboard:false,view_clients:false,add_clients:false,edit_clients:false,delete_clients:false,view_calculator:false,view_catalog:true,edit_prices:false} },
};

// ─── AUTH HELPERS ─────────────────────────────────────────────────────────────
const AUTH_KEY="igs_auth_session", USERS_KEY="igs_auth_users", LOCKOUT_KEY="igs_auth_lockout", MAX_ATTEMPTS=5;

function simpleHash(str) {
  let h=0; for(let i=0;i<str.length;i++) h=(Math.imul(31,h)+str.charCodeAt(i))|0; return h.toString(36);
}

const DEFAULT_USERS = { zhan:{ passwordHash:simpleHash("88828822"), role:"admin", perms:ROLE_PRESETS.admin.perms } };

function getUsers() {
  try { const u=JSON.parse(localStorage.getItem(USERS_KEY)||"null"); if(u) return u; } catch(_){}
  localStorage.setItem(USERS_KEY,JSON.stringify(DEFAULT_USERS)); return DEFAULT_USERS;
}
function saveUsers(u) { 
  localStorage.setItem(USERS_KEY,JSON.stringify(u));
  dbSet("users", u); // sync to firebase
}
function getSession() {
  try { const s=JSON.parse(localStorage.getItem(AUTH_KEY)||"null"); if(s&&s.expires>Date.now()) return s; } catch(_){} return null;
}
function saveSession(login,role,perms) {
  const s={login,role,perms,expires:Date.now()+7*24*60*60*1000};
  localStorage.setItem(AUTH_KEY,JSON.stringify(s)); return s;
}
function clearSession() { localStorage.removeItem(AUTH_KEY); }
function getLockout() {
  try { return JSON.parse(localStorage.getItem(LOCKOUT_KEY)||"null")||{attempts:0,until:0}; } catch(_){ return {attempts:0,until:0}; }
}
function saveLockout(d) { localStorage.setItem(LOCKOUT_KEY,JSON.stringify(d)); }

export function can(session,perm) {
  if(!session) return false;
  if(session.role==="admin") return true;
  return !!(session.perms?.[perm]);
}

// ─── LOGIN ────────────────────────────────────────────────────────────────────
function LoginScreen({onLogin}) {
  const [login,setLogin]=useState("");
  const [password,setPassword]=useState("");
  const [showPass,setShowPass]=useState(false);
  const [error,setError]=useState("");
  const [locked,setLocked]=useState(false);
  const [lockSec,setLockSec]=useState(0);
  const [focused,setFocused]=useState(null);

  useEffect(()=>{ const lk=getLockout(); if(lk.until>Date.now()){setLocked(true);cd(lk.until);} },[]);

  function cd(until) {
    const tick=()=>{ const left=Math.ceil((until-Date.now())/1000); if(left<=0){setLocked(false);setLockSec(0);return;} setLockSec(left); setTimeout(tick,1000); }; tick();
  }
  function handleSubmit() {
    const lk=getLockout(); if(lk.until>Date.now()) return;
    const users=getUsers(); 
    const loginKey = login.trim().toLowerCase();
    const user=users[loginKey];
    if(!user) {
      const att=(lk.attempts||0)+1;
      if(att>=MAX_ATTEMPTS){ const u=Date.now()+30*60*1000; saveLockout({attempts:att,until:u}); setLocked(true); cd(u); setError(`Превышено ${MAX_ATTEMPTS} попыток. Блокировка на 30 минут.`); }
      else { saveLockout({attempts:att,until:0}); setError(`Пользователь «${loginKey}» не найден. Осталось: ${MAX_ATTEMPTS-att}`); }
    } else if(user.passwordHash!==simpleHash(password.trim())) {
      const att=(lk.attempts||0)+1;
      if(att>=MAX_ATTEMPTS){ const u=Date.now()+30*60*1000; saveLockout({attempts:att,until:u}); setLocked(true); cd(u); setError(`Превышено ${MAX_ATTEMPTS} попыток. Блокировка на 30 минут.`); }
      else { saveLockout({attempts:att,until:0}); setError(`Неверный пароль. Осталось: ${MAX_ATTEMPTS-att}`); }
    } else {
      saveLockout({attempts:0,until:0});
      onLogin(saveSession(loginKey, user.role, user.perms||ROLE_PRESETS[user.role]?.perms||ROLE_PRESETS.manager.perms));
    }
    setPassword("");
  }
  const fmtT=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;

  return (
    <div style={{minHeight:"100vh",background:"#060b07",display:"flex",alignItems:"center",justifyContent:"center",padding:20,fontFamily:"'Satoshi',system-ui",position:"relative",overflow:"hidden"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        @import url('https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,800,900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#060b07;overflow-x:hidden;}
        @keyframes float{0%,100%{transform:translateY(0) rotate(0deg)}50%{transform:translateY(-20px) rotate(3deg)}}
        @keyframes pulse{0%,100%{opacity:0.3}50%{opacity:0.7}}
        @keyframes slideUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:translateY(0)}}
        @keyframes glowPulse{0%,100%{box-shadow:0 0 20px rgba(201,168,76,0.1)}50%{box-shadow:0 0 40px rgba(201,168,76,0.2)}}
        .login-input{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:15px 17px;color:#e2ede6;font-size:15;width:100%;outline:none;font-family:'Satoshi',system-ui;transition:all 0.3s cubic-bezier(0.4,0,0.2,1);backdrop-filter:blur(10px);}
        .login-input:focus{border-color:rgba(201,168,76,0.5);background:rgba(201,168,76,0.04);box-shadow:0 0 0 3px rgba(201,168,76,0.08);}
        .login-input::placeholder{color:rgba(107,146,120,0.5);}
        .login-btn{background:linear-gradient(135deg,#c9a84c,#a8893a);color:#060b07;border:none;border-radius:14px;padding:15px;font-weight:700;font-size:15px;cursor:pointer;font-family:'Satoshi',system-ui;width:100%;transition:all 0.3s;position:relative;overflow:hidden;letter-spacing:0.3px;}
        .login-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 30px rgba(201,168,76,0.3);}
        .login-btn:disabled{opacity:0.4;cursor:not-allowed;}
        .login-btn::after{content:'';position:absolute;inset:0;background:linear-gradient(135deg,transparent 40%,rgba(255,255,255,0.15) 50%,transparent 60%);transform:translateX(-100%);transition:transform 0.6s;}
        .login-btn:hover::after{transform:translateX(100%);}
      `}</style>

      {/* Background effects */}
      <div style={{position:"absolute",top:"-20%",right:"-10%",width:600,height:600,borderRadius:"50%",background:"radial-gradient(circle,rgba(201,168,76,0.06) 0%,transparent 70%)",animation:"float 8s ease-in-out infinite",pointerEvents:"none"}}/>
      <div style={{position:"absolute",bottom:"-15%",left:"-5%",width:400,height:400,borderRadius:"50%",background:"radial-gradient(circle,rgba(61,185,106,0.04) 0%,transparent 70%)",animation:"float 10s ease-in-out infinite 2s",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"url('data:image/svg+xml,%3Csvg width=\"60\" height=\"60\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cpath d=\"M0 0h60v60H0z\" fill=\"none\"/%3E%3Cpath d=\"M30 0v60M0 30h60\" stroke=\"rgba(255,255,255,0.015)\" stroke-width=\"0.5\"/%3E%3C/svg%3E')",pointerEvents:"none"}}/>

      <div style={{width:"100%",maxWidth:400,animation:"slideUp 0.7s cubic-bezier(0.16,1,0.3,1)",zIndex:1}}>
        {/* Logo */}
        <div style={{textAlign:"center",marginBottom:44}}>
          <div style={{width:72,height:72,borderRadius:20,background:"linear-gradient(135deg,rgba(201,168,76,0.15),rgba(61,185,106,0.1))",border:"1px solid rgba(201,168,76,0.2)",display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:36,marginBottom:16,animation:"glowPulse 3s ease-in-out infinite",backdropFilter:"blur(20px)"}}>🌿</div>
          <div style={{fontSize:28,fontWeight:800,color:"#c9a84c",fontFamily:"'Playfair Display',serif",letterSpacing:1}}>IGS Outdoor</div>
          <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginTop:6,letterSpacing:3,textTransform:"uppercase",fontWeight:600}}>CRM система</div>
        </div>

        {/* Card */}
        <div style={{background:"linear-gradient(145deg,rgba(14,31,18,0.8),rgba(8,15,9,0.9))",borderRadius:24,padding:"32px 28px",border:"1px solid rgba(255,255,255,0.06)",backdropFilter:"blur(40px)",boxShadow:"0 20px 60px rgba(0,0,0,0.5),inset 0 1px 0 rgba(255,255,255,0.05)"}}>
          <div style={{fontSize:17,fontWeight:700,color:"#e2ede6",marginBottom:24,fontFamily:"'Satoshi',system-ui"}}>Вход в систему</div>
          {locked ? (
            <div style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.15)",borderRadius:16,padding:24,textAlign:"center"}}>
              <div style={{fontSize:36,marginBottom:12}}>🔒</div>
              <div style={{color:"#e05252",fontWeight:700,marginBottom:6,fontSize:15}}>Доступ заблокирован</div>
              <div style={{color:"rgba(107,146,120,0.6)",fontSize:12,marginBottom:8}}>Повторите через</div>
              <div style={{color:"#c9a84c",fontSize:32,fontWeight:800,fontFamily:"'JetBrains Mono',monospace"}}>{fmtT(lockSec)}</div>
            </div>
          ) : (
            <div style={{display:"flex",flexDirection:"column",gap:16}}>
              <div>
                <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:7,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase"}}>Логин</div>
                <input value={login} onChange={e=>{setLogin(e.target.value);setError("");}} onKeyDown={e=>e.key==="Enter"&&handleSubmit()} onFocus={()=>setFocused("login")} onBlur={()=>setFocused(null)} placeholder="Введите логин" className="login-input" autoCapitalize="none" autoComplete="username"/>
              </div>
              <div>
                <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:7,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase"}}>Пароль</div>
                <div style={{position:"relative"}}>
                  <input type={showPass?"text":"password"} value={password} onChange={e=>{setPassword(e.target.value);setError("");}} onKeyDown={e=>e.key==="Enter"&&handleSubmit()} onFocus={()=>setFocused("pass")} onBlur={()=>setFocused(null)} placeholder="Введите пароль" className="login-input" style={{paddingRight:48}} autoComplete="current-password"/>
                  <button onClick={()=>setShowPass(!showPass)} style={{position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",fontSize:17,color:"rgba(107,146,120,0.5)",transition:"color 0.2s"}}>{showPass?"🙈":"👁️"}</button>
                </div>
              </div>
              {error&&<div style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.15)",borderRadius:12,padding:"11px 14px",fontSize:13,color:"#e05252",fontWeight:500}}>⚠️ {error}</div>}
              <button onClick={handleSubmit} disabled={!login.trim()||!password} className="login-btn" style={{marginTop:4}}>
                Войти
              </button>
            </div>
          )}
        </div>

        <div style={{textAlign:"center",marginTop:24,fontSize:11,color:"rgba(107,146,120,0.3)",letterSpacing:0.5}}>© {new Date().getFullYear()} IGS Outdoor · Комфорт под открытым небом</div>
      </div>
    </div>
  );
}

// ─── PERM TOGGLE ──────────────────────────────────────────────────────────────
function PermToggle({permKey,value,onChange}) {
  return (
    <button onClick={()=>onChange(!value)} style={{display:"flex",alignItems:"center",gap:11,background:value?"rgba(201,168,76,0.06)":"rgba(255,255,255,0.02)",border:`1px solid ${value?"rgba(201,168,76,0.2)":"rgba(255,255,255,0.06)"}`,borderRadius:12,padding:"10px 14px",cursor:"pointer",textAlign:"left",width:"100%",transition:"all 0.2s",fontFamily:"'Satoshi',system-ui"}}>
      <div style={{width:20,height:20,borderRadius:10,border:`2px solid ${value?"#c9a84c":"rgba(255,255,255,0.12)"}`,background:value?"#c9a84c":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"}}>
        {value&&<span style={{color:"#060b07",fontSize:10,fontWeight:800}}>✓</span>}
      </div>
      <span style={{fontSize:13,color:value?"#e2ede6":"rgba(107,146,120,0.7)",transition:"color 0.2s"}}>{PERMISSIONS[permKey].icon} {PERMISSIONS[permKey].label}</span>
    </button>
  );
}

// ─── USER MANAGER ─────────────────────────────────────────────────────────────
function UserManager({currentUser,onClose}) {
  const [users,setUsers]=useState(getUsers());
  const [view,setView]=useState("list");
  const [editKey,setEditKey]=useState(null);
  const [newLogin,setNewLogin]=useState("");
  const [newPass,setNewPass]=useState("");
  const [selPreset,setSelPreset]=useState("manager");
  const [customPerms,setCustomPerms]=useState({...ROLE_PRESETS.manager.perms});
  const [useCustom,setUseCustom]=useState(false);
  const [msg,setMsg]=useState({text:"",ok:true});

  function showMsg(text,ok=true){ setMsg({text,ok}); setTimeout(()=>setMsg({text:"",ok:true}),ok?5000:3000); }
  function applyPreset(pk){ setSelPreset(pk); setCustomPerms({...ROLE_PRESETS[pk].perms}); }
  function getRoleInfo(u) {
    if(u.role==="admin") return ROLE_PRESETS.admin;
    for(const [pk,pv] of Object.entries(ROLE_PRESETS)) {
      if(JSON.stringify(pv.perms)===JSON.stringify(u.perms)) return pv;
    }
    return {label:"Настроено вручную",icon:"⚙️",color:"#6b7280"};
  }
  function startEdit(key) { setEditKey(key); setCustomPerms({...(users[key].perms||ROLE_PRESETS.manager.perms)}); setView("edit"); }
  function saveEdit() {
    const updated={...users,[editKey]:{...users[editKey],perms:customPerms}};
    saveUsers(updated); setUsers(updated); showMsg(`Права «${editKey}» обновлены`); setView("list");
  }
  function addUser() {
    if(!newLogin.trim()||!newPass.trim()) return;
    if(newPass.trim().length<4){ showMsg("Пароль минимум 4 символа",false); return; }
    const key=newLogin.trim().toLowerCase();
    if(users[key]){ showMsg("Такой логин уже существует",false); return; }
    const perms=useCustom?customPerms:{...(ROLE_PRESETS[selPreset]?.perms||ROLE_PRESETS.manager.perms)};
    const role=selPreset==="admin"?"admin":"user";
    const newUser={passwordHash:simpleHash(newPass.trim()),role,perms};
    const updated={...users,[key]:newUser};
    saveUsers(updated); setUsers(updated);
    const savedPass=newPass.trim();
    setNewLogin(""); setNewPass(""); setUseCustom(false); setSelPreset("manager");
    showMsg(`✅ «${key}» добавлен. Логин: ${key} / Пароль: ${savedPass}`);
    setView("list");
  }
  function deleteUser(key) {
    if(key===currentUser.login){ showMsg("Нельзя удалить себя",false); return; }
    if(!window.confirm(`Удалить «${key}»?`)) return;
    const updated={...users}; delete updated[key]; saveUsers(updated); setUsers(updated);
  }

  const inputStyle = {background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:12,padding:"13px 15px",color:"#e2ede6",fontSize:14,width:"100%",outline:"none",fontFamily:"'Satoshi',system-ui",transition:"all 0.2s"};

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",backdropFilter:"blur(12px)",zIndex:9999,overflowY:"auto",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div style={{background:"linear-gradient(145deg,#0e1f12,#091209)",borderRadius:24,width:"100%",maxWidth:500,padding:"24px 26px 30px",fontFamily:"'Satoshi',system-ui",border:"1px solid rgba(255,255,255,0.06)",boxShadow:"0 20px 60px rgba(0,0,0,0.6)",animation:"slideUp 0.3s ease",maxHeight:"90vh",overflowY:"auto"}}>
        <style>{`@keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}`}</style>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            {view!=="list"&&<button onClick={()=>setView("list")} style={{background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:10,width:32,height:32,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,cursor:"pointer",color:"#6b9278",transition:"all 0.2s"}}>←</button>}
            <div style={{fontSize:16,fontWeight:700,color:"#e2ede6"}}>
              {view==="list"?"👥 Пользователи":view==="add"?"➕ Новый пользователь":`✏️ Права: ${editKey}`}
            </div>
          </div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:10,width:32,height:32,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,cursor:"pointer",color:"#6b9278"}}>✕</button>
        </div>

        {msg.text&&<div style={{background:msg.ok?"rgba(61,185,106,0.08)":"rgba(224,82,82,0.08)",border:`1px solid ${msg.ok?"rgba(61,185,106,0.2)":"rgba(224,82,82,0.2)"}`,borderRadius:12,padding:"10px 14px",fontSize:13,color:msg.ok?"#3db96a":"#e05252",marginBottom:14}}>{msg.text}</div>}

        {view==="list"&&(
          <>
            <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
              {Object.entries(users).map(([key,u])=>{
                const rl=getRoleInfo(u);
                const permCount=Object.values(u.perms||{}).filter(Boolean).length;
                return (
                  <div key={key} style={{background:"rgba(255,255,255,0.02)",borderRadius:14,padding:"13px 15px",display:"flex",alignItems:"center",gap:11,border:"1px solid rgba(255,255,255,0.05)"}}>
                    <div style={{width:38,height:38,borderRadius:10,background:`${rl.color}15`,border:`1px solid ${rl.color}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,flexShrink:0}}>{rl.icon}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:14,fontWeight:700,color:"#e2ede6"}}>{key}</div>
                      <div style={{fontSize:11,color:rl.color,marginTop:2}}>{rl.label} · {permCount}/{Object.keys(PERMISSIONS).length} прав</div>
                    </div>
                    {key!==currentUser.login&&(
                      <div style={{display:"flex",gap:6}}>
                        <button onClick={()=>startEdit(key)} style={{background:"rgba(201,168,76,0.08)",border:"1px solid rgba(201,168,76,0.2)",borderRadius:9,padding:"6px 12px",fontSize:11,color:"#c9a84c",cursor:"pointer",fontFamily:"'Satoshi',system-ui",fontWeight:600}}>Права</button>
                        <button onClick={()=>deleteUser(key)} style={{background:"rgba(224,82,82,0.06)",border:"1px solid rgba(224,82,82,0.15)",borderRadius:9,padding:"6px 10px",fontSize:13,color:"#e05252",cursor:"pointer"}}>🗑️</button>
                      </div>
                    )}
                    {key===currentUser.login&&<div style={{fontSize:10,color:"rgba(107,146,120,0.5)",background:"rgba(255,255,255,0.03)",borderRadius:7,padding:"3px 9px",fontWeight:600}}>вы</div>}
                  </div>
                );
              })}
            </div>
            <button onClick={()=>setView("add")} style={{background:"linear-gradient(135deg,#c9a84c,#a8893a)",color:"#060b07",border:"none",borderRadius:14,padding:"14px",fontWeight:700,fontSize:14,cursor:"pointer",fontFamily:"'Satoshi',system-ui",width:"100%",transition:"all 0.2s"}}>
              ➕ Добавить пользователя
            </button>
          </>
        )}

        {view==="add"&&(
          <div style={{display:"flex",flexDirection:"column",gap:13}}>
            <div>
              <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:5,fontWeight:700,letterSpacing:1}}>ЛОГИН</div>
              <input value={newLogin} onChange={e=>setNewLogin(e.target.value)} placeholder="Введите логин" style={inputStyle} autoCapitalize="none"/>
            </div>
            <div>
              <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:5,fontWeight:700,letterSpacing:1}}>ПАРОЛЬ</div>
              <input type="password" value={newPass} onChange={e=>setNewPass(e.target.value)} placeholder="Введите пароль" style={inputStyle}/>
            </div>
            <div>
              <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:8,fontWeight:700,letterSpacing:1}}>РОЛЬ / УРОВЕНЬ ДОСТУПА</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7,marginBottom:6}}>
                {Object.entries(ROLE_PRESETS).map(([pk,pv])=>(
                  <button key={pk} onClick={()=>{applyPreset(pk);setUseCustom(false);}} style={{background:!useCustom&&selPreset===pk?`${pv.color}12`:"rgba(255,255,255,0.02)",border:`1px solid ${!useCustom&&selPreset===pk?`${pv.color}40`:"rgba(255,255,255,0.06)"}`,borderRadius:12,padding:"12px 13px",cursor:"pointer",textAlign:"left",transition:"all 0.2s",fontFamily:"'Satoshi',system-ui"}}>
                    <div style={{fontSize:20,marginBottom:5}}>{pv.icon}</div>
                    <div style={{fontSize:12,fontWeight:700,color:!useCustom&&selPreset===pk?pv.color:"#e2ede6",lineHeight:1.2}}>{pv.label}</div>
                    <div style={{fontSize:9,color:"rgba(107,146,120,0.4)",marginTop:4}}>{Object.values(pv.perms).filter(Boolean).length}/{Object.keys(PERMISSIONS).length} прав</div>
                  </button>
                ))}
                <button onClick={()=>setUseCustom(true)} style={{background:useCustom?"rgba(201,168,76,0.08)":"rgba(255,255,255,0.02)",border:`1px solid ${useCustom?"rgba(201,168,76,0.2)":"rgba(255,255,255,0.06)"}`,borderRadius:12,padding:"12px 13px",cursor:"pointer",textAlign:"left",fontFamily:"'Satoshi',system-ui"}}>
                  <div style={{fontSize:20,marginBottom:5}}>⚙️</div>
                  <div style={{fontSize:12,fontWeight:700,color:useCustom?"#c9a84c":"#e2ede6"}}>Вручную</div>
                  <div style={{fontSize:9,color:"rgba(107,146,120,0.4)",marginTop:4}}>Настроить каждое право</div>
                </button>
              </div>
            </div>
            {useCustom&&(
              <div>
                <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:7,fontWeight:700,letterSpacing:1}}>РАЗРЕШЕНИЯ</div>
                <div style={{display:"flex",flexDirection:"column",gap:5}}>
                  {Object.keys(PERMISSIONS).map(pk=>(
                    <PermToggle key={pk} permKey={pk} value={!!customPerms[pk]} onChange={v=>setCustomPerms(p=>({...p,[pk]:v}))}/>
                  ))}
                </div>
              </div>
            )}
            <button onClick={addUser} disabled={!newLogin.trim()||!newPass.trim()} style={{background:"linear-gradient(135deg,#c9a84c,#a8893a)",color:"#060b07",border:"none",borderRadius:14,padding:"14px",fontWeight:700,fontSize:14,cursor:newLogin.trim()&&newPass.trim()?"pointer":"not-allowed",opacity:newLogin.trim()&&newPass.trim()?1:0.4,fontFamily:"'Satoshi',system-ui",marginTop:4}}>
              Добавить пользователя
            </button>
          </div>
        )}

        {view==="edit"&&(
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:2,fontWeight:700,letterSpacing:1}}>БЫСТРЫЙ ПРЕСЕТ</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:4}}>
              {Object.entries(ROLE_PRESETS).map(([pk,pv])=>(
                <button key={pk} onClick={()=>setCustomPerms({...pv.perms})} style={{background:`${pv.color}10`,border:`1px solid ${pv.color}30`,borderRadius:9,padding:"6px 12px",fontSize:11,fontWeight:600,color:pv.color,cursor:"pointer",fontFamily:"'Satoshi',system-ui"}}>
                  {pv.icon} {pv.label}
                </button>
              ))}
            </div>
            <div style={{fontSize:11,color:"rgba(107,146,120,0.7)",marginBottom:2,fontWeight:700,letterSpacing:1}}>РАЗРЕШЕНИЯ</div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {Object.keys(PERMISSIONS).map(pk=>(
                <PermToggle key={pk} permKey={pk} value={!!customPerms[pk]} onChange={v=>setCustomPerms(p=>({...p,[pk]:v}))}/>
              ))}
            </div>
            <button onClick={saveEdit} style={{background:"linear-gradient(135deg,#c9a84c,#a8893a)",color:"#060b07",border:"none",borderRadius:14,padding:"14px",fontWeight:700,fontSize:14,cursor:"pointer",fontFamily:"'Satoshi',system-ui",marginTop:6}}>
              💾 Сохранить права
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [session,setSession]=useState(()=>getSession());
  const [showUM,setShowUM]=useState(false);
  const [ready,setReady]=useState(false);

  // Загрузить юзеров из Firebase при старте
  useEffect(()=>{
    (async()=>{
      try {
        const fbUsers = await dbGet("users");
        if(fbUsers && typeof fbUsers === "object") {
          // Мержим: Firebase + локальные (Firebase приоритет)
          const local = getUsers();
          const merged = {...local, ...fbUsers};
          localStorage.setItem(USERS_KEY, JSON.stringify(merged));
          // Если в Firebase нет дефолтного юзера — загружаем
          if(!fbUsers.zhan) {
            await dbSet("users", merged);
          }
        } else {
          // Firebase пуст — загружаем локальных
          await dbSet("users", getUsers());
        }
      } catch(e) { console.error("Users sync error:", e); }
      setReady(true);
    })();
    // Слушаем изменения юзеров в реальном времени
    const unsub = dbListen("users", (data) => {
      if(data && typeof data === "object") {
        localStorage.setItem(USERS_KEY, JSON.stringify(data));
      }
    });
    return unsub;
  },[]);

  function handleLogin(s){ setSession(s); }
  function handleLogout(){ clearSession(); setSession(null); }

  if(!ready) return(
    <div style={{minHeight:"100vh",background:"#060b07",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:14}}>
      <div style={{fontSize:44}}>🌿</div>
      <div style={{color:"#c9a84c",fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:800}}>IGS Outdoor CRM</div>
      <div style={{color:"rgba(107,146,120,0.8)",fontSize:13}}>Подключение…</div>
    </div>
  );

  if(!session) return <LoginScreen onLogin={handleLogin}/>;
  return (
    <>
      <CRM currentUser={session} onShowUserManager={session.role==="admin"?()=>setShowUM(true):null} onLogout={handleLogout}/>
      {showUM&&<UserManager currentUser={session} onClose={()=>setShowUM(false)}/>}
    </>
  );
}
