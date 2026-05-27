import { useState, useEffect, useRef, useCallback } from "react";

// ─── CURRENCIES ────────────────────────────────────────────────────────────
const CURRENCIES = {
  IDR: { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah", flag: "🇮🇩", locale: "id-ID", scale: 1_000_000, scaleLabel: "M", bigScale: 1_000_000_000, bigLabel: "B" },
  USD: { code: "USD", symbol: "$",  name: "US Dollar",         flag: "🇺🇸", locale: "en-US", scale: 1_000,     scaleLabel: "K", bigScale: 1_000_000,     bigLabel: "M" },
  EUR: { code: "EUR", symbol: "€",  name: "Euro",              flag: "🇪🇺", locale: "de-DE", scale: 1_000,     scaleLabel: "K", bigScale: 1_000_000,     bigLabel: "M" },
  GBP: { code: "GBP", symbol: "£",  name: "British Pound",     flag: "🇬🇧", locale: "en-GB", scale: 1_000,     scaleLabel: "K", bigScale: 1_000_000,     bigLabel: "M" },
  JPY: { code: "JPY", symbol: "¥",  name: "Japanese Yen",      flag: "🇯🇵", locale: "ja-JP", scale: 100_000,   scaleLabel: "万", bigScale: 100_000_000,  bigLabel: "億" },
  SGD: { code: "SGD", symbol: "S$", name: "Singapore Dollar",  flag: "🇸🇬", locale: "en-SG", scale: 1_000,     scaleLabel: "K", bigScale: 1_000_000,     bigLabel: "M" },
  MYR: { code: "MYR", symbol: "RM", name: "Malaysian Ringgit", flag: "🇲🇾", locale: "ms-MY", scale: 1_000,     scaleLabel: "K", bigScale: 1_000_000,     bigLabel: "M" },
  CNY: { code: "CNY", symbol: "¥",  name: "Chinese Yuan",      flag: "🇨🇳", locale: "zh-CN", scale: 10_000,    scaleLabel: "万", bigScale: 100_000_000,  bigLabel: "亿" },
};

// ─── CONSTANTS ─────────────────────────────────────────────────────────────
const ASSET_COLORS = {
  Stocks:           { bg: "#FF8C69", light: "#FFD4C2", emoji: "📈" },
  Cash:             { bg: "#82D9A0", light: "#C8F2D8", emoji: "💵" },
  Gold:             { bg: "#FFD166", light: "#FFF0B3", emoji: "🏆" },
  Crypto:           { bg: "#A78BFA", light: "#E9E3FF", emoji: "⚡" },
  Bonds:            { bg: "#60B8D4", light: "#C2E8F5", emoji: "📜" },
  "Emergency Fund": { bg: "#F4A261", light: "#FFE5CC", emoji: "🛡️" },
  Custom:           { bg: "#F472B6", light: "#FFD6EC", emoji: "✨" },
};
const CATEGORY_OPTIONS = ["Stocks","Cash","Gold","Crypto","Bonds","Emergency Fund","Custom"];

const ACHIEVEMENTS = [
  { id:"first_100",   icon:"🌱", title:"First 100K",       desc:"Portfolio crossed 100K",    condition:(t,_,cur) => t >= (cur.code==="IDR"?100_000_000:cur.code==="JPY"?10_000_000:100_000) },
  { id:"first_500",   icon:"🌿", title:"Half Million Club", desc:"Portfolio crossed 500K",    condition:(t,_,cur) => t >= (cur.code==="IDR"?500_000_000:cur.code==="JPY"?50_000_000:500_000) },
  { id:"billionaire", icon:"🌳", title:"Million Garden",    desc:"Portfolio crossed 1M",      condition:(t,_,cur) => t >= (cur.code==="IDR"?1_000_000_000:cur.code==="JPY"?100_000_000:1_000_000) },
  { id:"diversified", icon:"🎨", title:"Rainbow Portfolio", desc:"Hold 5+ asset types",       condition:(_,a)    => a.length >= 5 },
  { id:"cash_dragon", icon:"🐉", title:"Cash Dragon",       desc:"Cash > 30% of portfolio",   condition:(_,a)    => { const t=a.reduce((s,x)=>s+x.value,0); const c=a.find(x=>x.type==="Cash"); return c&&t>0&&c.value/t>0.3; } },
  { id:"dividend",    icon:"🍑", title:"Dividend Enjoyer",  desc:"Stocks > 40% of portfolio", condition:(_,a)    => { const t=a.reduce((s,x)=>s+x.value,0); const s=a.find(x=>x.type==="Stocks"); return s&&t>0&&s.value/t>0.4; } },
  { id:"gold",        icon:"✨", title:"Gold Stacker",      desc:"Gold in your portfolio",    condition:(_,a)    => a.some(x=>x.type==="Gold") },
  { id:"crypto",      icon:"🔮", title:"Crypto Curious",    desc:"Crypto in your portfolio",  condition:(_,a)    => a.some(x=>x.type==="Crypto") },
];

// ─── FORMATTERS ────────────────────────────────────────────────────────────
function formatShort(value, cur) {
  const { symbol, bigScale, bigLabel, scale, scaleLabel } = cur;
  if (value >= bigScale) return `${symbol}${(value/bigScale).toFixed(2)}${bigLabel}`;
  if (value >= scale)    return `${symbol}${(value/scale).toFixed(1)}${scaleLabel}`;
  return `${symbol}${value.toLocaleString(cur.locale)}`;
}
function formatFull(value, cur) {
  return `${cur.symbol}${value.toLocaleString(cur.locale)}`;
}

// ─── SOUNDS ──────────────────────────────────────────────────────────────────
function playRingBell() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    function bell(freq, vol, attack, decay) {
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, t + 0.08);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t); osc.stop(t + decay + 0.05);
    }
    const bufLen = ac.sampleRate * 0.04;
    const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random()*2-1)*Math.pow(1-i/bufLen,6);
    const noise = ac.createBufferSource(), nGain = ac.createGain(), nFilter = ac.createBiquadFilter();
    nFilter.type = "bandpass"; nFilter.frequency.value = 3200; nFilter.Q.value = 2;
    noise.buffer = buf;
    nGain.gain.setValueAtTime(0.18, t); nGain.gain.exponentialRampToValueAtTime(0.0001, t+0.04);
    noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(ac.destination); noise.start(t);
    bell(587, 0.30, 0.003, 1.6);
    bell(1174,0.16, 0.003, 1.1);
    bell(1760,0.10, 0.003, 0.75);
    bell(2349,0.06, 0.004, 0.5);
    bell(440, 0.08, 0.005, 1.9);
  } catch(e) {}
}

function playAchievementFanfare() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    const bufLen = ac.sampleRate * 0.06;
    const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/bufLen,3);
    const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = "highpass"; nf.frequency.value = 4000;
    ng.gain.setValueAtTime(0.22, t); ng.gain.exponentialRampToValueAtTime(0.0001, t+0.06);
    ns.buffer = buf; ns.connect(nf); nf.connect(ng); ng.connect(ac.destination); ns.start(t);
    const notes=[523.25,659.25,783.99,987.77,1046.50];
    const delays=[0,0.10,0.19,0.27,0.34];
    const vols=[0.22,0.22,0.24,0.26,0.32];
    const decays=[0.55,0.55,0.55,0.55,1.20];
    notes.forEach((freq,i)=>{
      const osc=ac.createOscillator(), gain=ac.createGain();
      osc.type="sine";
      osc.frequency.setValueAtTime(freq, t+delays[i]);
      gain.gain.setValueAtTime(0, t+delays[i]);
      gain.gain.linearRampToValueAtTime(vols[i], t+delays[i]+0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t+delays[i]+decays[i]);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t+delays[i]); osc.stop(t+delays[i]+decays[i]+0.05);
      const osc2=ac.createOscillator(), gain2=ac.createGain();
      osc2.type="triangle";
      osc2.frequency.setValueAtTime(freq*2, t+delays[i]);
      gain2.gain.setValueAtTime(0, t+delays[i]);
      gain2.gain.linearRampToValueAtTime(vols[i]*0.3, t+delays[i]+0.006);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t+delays[i]+decays[i]*0.6);
      osc2.connect(gain2); gain2.connect(ac.destination);
      osc2.start(t+delays[i]); osc2.stop(t+delays[i]+decays[i]);
    });
  } catch(e) {}
}

// ─── PORTFOLIO PLATE ────────────────────────────────────────────────────────
function PortfolioPlate({ assets, total, animKey, currency, spinning }) {
  const canvasRef = useRef(null);
  const animRef   = useRef(null);
  const prevAngles = useRef([]);
  const startTime  = useRef(null);

  const getSlices = useCallback(() =>
    (!assets.length||total===0) ? [] : assets.map(a=>({...a,pct:a.value/total}))
  ,[assets,total]);

  useEffect(()=>{
    const canvas=canvasRef.current; if(!canvas) return;
    const ctx=canvas.getContext("2d");
    const SIZE=canvas.width, cx=SIZE/2, cy=SIZE/2, R=SIZE*0.42, INNER=R*0.45;
    const slices=getSlices();
    if(!slices.length){
      ctx.clearRect(0,0,SIZE,SIZE);
      ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fillStyle="#F9F0E6"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx,cy,INNER,0,Math.PI*2); ctx.fillStyle="#FFF8F0"; ctx.fill();
      return;
    }
    const tgt=slices.map(s=>s.pct*Math.PI*2);
    const prev=prevAngles.current.length===tgt.length ? prevAngles.current : tgt.map(()=>0);
    const DURATION=700;
    startTime.current=performance.now();
    if(animRef.current) cancelAnimationFrame(animRef.current);
    function ease(t){ if(t===0||t===1)return t; const p=0.4; return Math.pow(2,-10*t)*Math.sin((t-p/4)*(2*Math.PI)/p)+1; }
    function draw(now){
      const p=Math.min((now-startTime.current)/DURATION,1), e=ease(p);
      const cur=tgt.map((t,i)=>(prev[i]??0)+(t-(prev[i]??0))*e);
      ctx.clearRect(0,0,SIZE,SIZE);
      ctx.save(); ctx.shadowColor="rgba(180,120,80,0.13)"; ctx.shadowBlur=28; ctx.shadowOffsetY=8;
      ctx.beginPath(); ctx.arc(cx,cy,R+8,0,Math.PI*2); ctx.fillStyle="rgba(255,240,220,0.5)"; ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(cx,cy,R+6,0,Math.PI*2); ctx.fillStyle="#EDD9BF"; ctx.fill();
      let sa=-Math.PI/2;
      slices.forEach((sl,i)=>{
        const color=ASSET_COLORS[sl.type]||ASSET_COLORS.Custom, ea=sa+cur[i];
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,sa,ea); ctx.closePath();
        ctx.fillStyle=color.bg; ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,sa,ea); ctx.closePath();
        ctx.strokeStyle="rgba(255,255,255,0.6)"; ctx.lineWidth=2.5; ctx.stroke();
        if(sl.pct>0.08){
          const ma=sa+cur[i]/2, ex=cx+Math.cos(ma)*R*0.67, ey=cy+Math.sin(ma)*R*0.67;
          ctx.font=`${Math.max(16,R*0.12)}px serif`; ctx.textAlign="center"; ctx.textBaseline="middle";
          ctx.fillText(color.emoji,ex,ey);
        }
        sa=ea;
      });
      ctx.beginPath(); ctx.arc(cx,cy,INNER,0,Math.PI*2); ctx.fillStyle="#FFF8F0"; ctx.fill();
      ctx.strokeStyle="#EDD9BF"; ctx.lineWidth=2; ctx.stroke();
      ctx.textAlign="center";
      ctx.fillStyle="#8B6A4F"; ctx.font=`bold ${Math.max(11,R*0.09)}px 'Nunito',sans-serif`; ctx.fillText("Total",cx,cy-R*0.12);
      ctx.fillStyle="#5C3D2E"; ctx.font=`bold ${Math.max(12,R*0.105)}px 'Nunito',sans-serif`;
      ctx.fillText(formatShort(total,currency).replace(/[^\d.,BKMG万億亿]/g,"").slice(0,8),cx,cy+R*0.1);
      if(p<1) animRef.current=requestAnimationFrame(draw);
      else prevAngles.current=tgt;
    }
    animRef.current=requestAnimationFrame(draw);
    return()=>{ if(animRef.current) cancelAnimationFrame(animRef.current); };
  },[animKey,getSlices,currency]);

  return (
    <div className={spinning?"plate-spin":""} style={{display:"flex",justifyContent:"center",transformOrigin:"center center"}}>
      <canvas ref={canvasRef} width={300} height={300} style={{width:"100%",maxWidth:300,height:"auto",display:"block"}}/>
    </div>
  );
}

// ─── ASSET CARD ─────────────────────────────────────────────────────────────
function AssetCard({ asset, onEdit, onDelete, currency }) {
  const color=ASSET_COLORS[asset.type]||ASSET_COLORS.Custom;
  const [editing,setEditing]=useState(false);
  const [val,setVal]=useState(String(asset.value));
  function save(){ const n=parseInt(val.replace(/\D/g,""),10)||0; onEdit(asset.id,n); setEditing(false); }
  return (
    <div style={{background:"#fff",borderRadius:18,padding:"14px 16px",display:"flex",alignItems:"center",gap:12,boxShadow:"0 2px 12px rgba(180,120,60,0.08)",border:`1.5px solid ${color.light}`,transition:"all 0.2s"}}>
      <div style={{width:42,height:42,borderRadius:14,background:color.light,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>{color.emoji}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:700,fontSize:14,color:"#5C3D2E",fontFamily:"'Nunito',sans-serif"}}>{asset.name||asset.type}</div>
        {editing
          ? <input autoFocus value={val} onChange={e=>setVal(e.target.value)} onBlur={save} onKeyDown={e=>e.key==="Enter"&&save()} style={{border:`2px solid ${color.bg}`,borderRadius:10,padding:"3px 8px",fontSize:13,fontFamily:"'Nunito',sans-serif",outline:"none",width:"100%",background:color.light,color:"#5C3D2E",fontWeight:700}}/>
          : <div onClick={()=>{setEditing(true);setVal(String(asset.value));}} style={{fontSize:13,color:"#8B6A4F",cursor:"pointer",fontFamily:"'Nunito',sans-serif",fontWeight:600}}>{formatFull(asset.value,currency)}</div>
        }
      </div>
      <div style={{background:color.bg,borderRadius:10,padding:"4px 10px",fontSize:13,fontWeight:800,color:"#fff",fontFamily:"'Nunito',sans-serif",flexShrink:0}}>{asset.pct.toFixed(1)}%</div>
      <button onClick={()=>onDelete(asset.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:16,opacity:0.4,padding:2,flexShrink:0,transition:"opacity 0.2s"}} onMouseOver={e=>e.target.style.opacity=1} onMouseOut={e=>e.target.style.opacity=0.4}>🗑️</button>
    </div>
  );
}

// ─── ACHIEVEMENT BADGE ───────────────────────────────────────────────────────
function AchievementBadge({ ach, unlocked }) {
  return (
    <div style={{background:unlocked?"#fff":"#F5EFE8",borderRadius:16,padding:"12px 14px",display:"flex",alignItems:"center",gap:10,boxShadow:unlocked?"0 2px 12px rgba(180,120,60,0.12)":"none",border:unlocked?"1.5px solid #FFD166":"1.5px solid #EDD9BF",opacity:unlocked?1:0.55,transition:"all 0.3s"}}>
      <div style={{fontSize:28,filter:unlocked?"none":"grayscale(1)"}}>{ach.icon}</div>
      <div>
        <div style={{fontWeight:800,fontSize:13,color:"#5C3D2E",fontFamily:"'Nunito',sans-serif"}}>{ach.title}</div>
        <div style={{fontSize:11,color:"#A08060",fontFamily:"'Nunito',sans-serif"}}>{ach.desc}</div>
      </div>
      {unlocked&&<div style={{marginLeft:"auto",fontSize:16}}>✅</div>}
    </div>
  );
}

// ─── ADD ASSET MODAL ─────────────────────────────────────────────────────────
function AddAssetModal({ onAdd, onClose, currency }) {
  const [type,setType]=useState("Stocks");
  const [name,setName]=useState("");
  const [value,setValue]=useState("");
  const color=ASSET_COLORS[type]||ASSET_COLORS.Custom;
  function submit(){ const n=parseInt(value.replace(/\D/g,""),10)||0; if(!n)return; onAdd({type,name:name||type,value:n,id:Date.now()}); onClose(); }
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(92,61,46,0.25)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center",zIndex:100}} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#FFF8F0",borderRadius:"28px 28px 0 0",padding:"28px 24px 40px",width:"100%",maxWidth:480,boxShadow:"0 -8px 40px rgba(180,120,60,0.15)",animation:"slideUp 0.3s cubic-bezier(.34,1.56,.64,1)"}}>
        <div style={{textAlign:"center",fontSize:28,marginBottom:4}}>🍽️</div>
        <div style={{textAlign:"center",fontWeight:900,fontSize:20,color:"#5C3D2E",fontFamily:"'Nunito',sans-serif",marginBottom:20}}>Add to your plate</div>
        <div style={{marginBottom:14}}>
          <div style={{fontSize:12,fontWeight:700,color:"#A08060",fontFamily:"'Nunito',sans-serif",marginBottom:8}}>ASSET TYPE</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
            {CATEGORY_OPTIONS.map(cat=>{ const c=ASSET_COLORS[cat]||ASSET_COLORS.Custom; return (
              <button key={cat} onClick={()=>setType(cat)} style={{padding:"7px 14px",borderRadius:12,border:type===cat?`2px solid ${c.bg}`:"2px solid transparent",background:type===cat?c.light:"#F5EFE8",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"'Nunito',sans-serif",color:type===cat?"#5C3D2E":"#A08060",transition:"all 0.15s"}}>
                {c.emoji} {cat}
              </button>
            );})}
          </div>
        </div>
        <div style={{marginBottom:14}}>
          <div style={{fontSize:12,fontWeight:700,color:"#A08060",fontFamily:"'Nunito',sans-serif",marginBottom:8}}>LABEL (optional)</div>
          <input placeholder={`e.g. "My ${type}"`} value={name} onChange={e=>setName(e.target.value)} style={{width:"100%",border:`2px solid ${color.light}`,borderRadius:14,padding:"10px 14px",fontSize:14,fontFamily:"'Nunito',sans-serif",outline:"none",background:"#fff",color:"#5C3D2E",boxSizing:"border-box"}}/>
        </div>
        <div style={{marginBottom:24}}>
          <div style={{fontSize:12,fontWeight:700,color:"#A08060",fontFamily:"'Nunito',sans-serif",marginBottom:8}}>VALUE ({currency.code})</div>
          <input placeholder={`e.g. ${currency.code==="IDR"?"500000000":currency.code==="JPY"?"5000000":"50000"}`} value={value} onChange={e=>setValue(e.target.value)} type="number" style={{width:"100%",border:`2px solid ${color.light}`,borderRadius:14,padding:"10px 14px",fontSize:14,fontFamily:"'Nunito',sans-serif",outline:"none",background:"#fff",color:"#5C3D2E",boxSizing:"border-box"}}/>
          {value&&!isNaN(parseInt(value))&&<div style={{fontSize:12,color:"#A08060",marginTop:6,fontFamily:"'Nunito',sans-serif"}}>= {formatFull(parseInt(value),currency)}</div>}
        </div>
        <button onClick={submit} style={{width:"100%",padding:"15px",borderRadius:18,border:"none",background:`linear-gradient(135deg,${color.bg},${color.bg}dd)`,color:"#fff",fontWeight:900,fontSize:16,fontFamily:"'Nunito',sans-serif",cursor:"pointer",boxShadow:`0 4px 20px ${color.bg}55`}} onMouseDown={e=>{e.target.style.transform="scale(0.97)";}} onMouseUp={e=>{e.target.style.transform="scale(1)";}}>
          🍽️ Add to Plate!
        </button>
      </div>
    </div>
  );
}

// ─── CURRENCY MODAL ──────────────────────────────────────────────────────────
function CurrencyModal({ current, onSelect, onClose }) {
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(92,61,46,0.25)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center",zIndex:200}} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#FFF8F0",borderRadius:"28px 28px 0 0",padding:"24px 20px 40px",width:"100%",maxWidth:480,boxShadow:"0 -8px 40px rgba(180,120,60,0.15)",animation:"slideUp 0.3s cubic-bezier(.34,1.56,.64,1)"}}>
        <div style={{textAlign:"center",fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#5C3D2E",marginBottom:16}}>🌍 Choose Currency</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {Object.values(CURRENCIES).map(cur=>{
            const active=cur.code===current.code;
            return (
              <button key={cur.code} onClick={()=>{onSelect(cur);onClose();}} style={{background:active?"#FFF0B3":"#fff",border:active?"2px solid #FFD166":"2px solid #FFE8CC",borderRadius:16,padding:"14px 12px",cursor:"pointer",textAlign:"left",transition:"all 0.15s",boxShadow:active?"0 2px 12px rgba(255,209,102,0.3)":"none"}}>
                <div style={{fontSize:22,marginBottom:4}}>{cur.flag}</div>
                <div style={{fontWeight:900,fontSize:14,color:"#5C3D2E",fontFamily:"'Nunito',sans-serif"}}>{cur.code}</div>
                <div style={{fontSize:11,color:"#A08060",fontFamily:"'Nunito',sans-serif"}}>{cur.name}</div>
                <div style={{fontSize:12,fontWeight:700,color:"#C8905A",fontFamily:"'Nunito',sans-serif",marginTop:2}}>{cur.symbol}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── AI CHAT ─────────────────────────────────────────────────────────────────
function AIChat({ assets, total, currency, onClose }) {
  const [messages,setMessages]=useState([
    {role:"assistant",text:"Hey there! 🌿 I'm Sprout, your cozy financial companion. Ask me anything about your portfolio, investing tips, or how to grow your garden! 🌱"}
  ]);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const bottomRef=useRef(null);
  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  function buildContext(){
    const lines=assets.map(a=>`- ${a.name} (${a.type}): ${formatFull(a.value,currency)} (${a.pct?.toFixed(1)||0}%)`).join("\n");
    return `User's Platefolio (currency: ${currency.code}):\nTotal: ${formatFull(total,currency)}\nAssets:\n${lines||"(empty)"}`;
  }

  async function send(){
    if(!input.trim()||loading) return;
    const userMsg=input.trim(); setInput("");
    setMessages(m=>[...m,{role:"user",text:userMsg}]);
    setLoading(true);
    try {
      // ── In production this calls /api/chat (Vercel serverless function)
      // ── which keeps the API key secret on the server side
      const resp=await fetch("/api/chat",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          messages:[
            ...messages.slice(-8).map(m=>({role:m.role==="assistant"?"assistant":"user",content:m.text})),
            {role:"user",content:userMsg}
          ],
          portfolioContext: buildContext(),
          currencySymbol: currency.symbol,
          currencyCode: currency.code,
        })
      });
      const data=await resp.json();
      setMessages(m=>[...m,{role:"assistant",text:data.text||"Hmm, I got a bit tangled in my vines 🌿 Try again?"}]);
    } catch {
      setMessages(m=>[...m,{role:"assistant",text:"Oops, my roots got disconnected 🌱 Check your connection and try again!"}]);
    }
    setLoading(false);
  }

  const SUGGESTIONS=["How diversified am I?","Any tips to grow my portfolio?","What's a good emergency fund size?","Should I add more crypto?"];

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(92,61,46,0.3)",backdropFilter:"blur(6px)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",zIndex:300}}>
      <div style={{background:"#FFF8F0",borderRadius:"28px 28px 0 0",width:"100%",maxWidth:480,height:"88vh",display:"flex",flexDirection:"column",boxShadow:"0 -8px 40px rgba(180,120,60,0.18)",animation:"slideUp 0.35s cubic-bezier(.34,1.2,.64,1)"}}>
        <div style={{padding:"18px 20px 14px",borderBottom:"1.5px solid #FFE8CC",display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
          <div style={{width:44,height:44,borderRadius:16,background:"linear-gradient(135deg,#82D9A0,#60B8D4)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22}}>🌱</div>
          <div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:"#5C3D2E"}}>Sprout AI</div>
            <div style={{fontSize:11,color:"#82D9A0",fontWeight:700}}>● Your garden advisor</div>
          </div>
          <button onClick={onClose} style={{marginLeft:"auto",background:"#F5EFE8",border:"none",borderRadius:12,width:36,height:36,cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"16px 16px 8px",display:"flex",flexDirection:"column",gap:12}}>
          {messages.map((m,i)=>(
            <div key={i} style={{display:"flex",justifyContent:m.role==="user"?"flex-end":"flex-start",alignItems:"flex-end",gap:8}}>
              {m.role==="assistant"&&<div style={{width:30,height:30,borderRadius:10,background:"linear-gradient(135deg,#82D9A0,#60B8D4)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>🌱</div>}
              <div style={{maxWidth:"78%",padding:"11px 14px",borderRadius:m.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px",background:m.role==="user"?"linear-gradient(135deg,#FF8C69,#FFB347)":"#fff",color:m.role==="user"?"#fff":"#5C3D2E",fontSize:13,lineHeight:1.5,fontFamily:"'Nunito',sans-serif",fontWeight:600,boxShadow:m.role==="user"?"0 2px 10px rgba(255,140,105,0.3)":"0 2px 10px rgba(180,120,60,0.07)",border:m.role==="assistant"?"1.5px solid #FFE8CC":"none",whiteSpace:"pre-wrap"}}>
                {m.text}
              </div>
            </div>
          ))}
          {loading&&(
            <div style={{display:"flex",alignItems:"flex-end",gap:8}}>
              <div style={{width:30,height:30,borderRadius:10,background:"linear-gradient(135deg,#82D9A0,#60B8D4)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>🌱</div>
              <div style={{background:"#fff",border:"1.5px solid #FFE8CC",borderRadius:"18px 18px 18px 4px",padding:"12px 16px"}}>
                <div style={{display:"flex",gap:4}}>{[0,1,2].map(j=><div key={j} style={{width:7,height:7,borderRadius:"50%",background:"#FFB347",animation:`bounce 1s ${j*0.15}s infinite`}}/>)}</div>
              </div>
            </div>
          )}
          <div ref={bottomRef}/>
        </div>
        {messages.length<=2&&(
          <div style={{padding:"0 16px 8px",display:"flex",gap:8,overflowX:"auto",flexShrink:0}}>
            {SUGGESTIONS.map((s,i)=>(
              <button key={i} onClick={()=>setInput(s)} style={{background:"#fff",border:"1.5px solid #FFE8CC",borderRadius:12,padding:"7px 12px",fontSize:12,fontWeight:700,color:"#8B6A4F",fontFamily:"'Nunito',sans-serif",cursor:"pointer",whiteSpace:"nowrap",flexShrink:0}}>{s}</button>
            ))}
          </div>
        )}
        <div style={{padding:"10px 16px 28px",borderTop:"1.5px solid #FFE8CC",display:"flex",gap:10,flexShrink:0}}>
          <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&send()} placeholder="Ask Sprout anything... 🌿" style={{flex:1,border:"2px solid #FFE8CC",borderRadius:16,padding:"11px 14px",fontSize:13,fontFamily:"'Nunito',sans-serif",outline:"none",background:"#fff",color:"#5C3D2E"}}/>
          <button onClick={send} disabled={!input.trim()||loading} style={{width:46,height:46,borderRadius:14,border:"none",background:input.trim()&&!loading?"linear-gradient(135deg,#FF8C69,#FFB347)":"#F5EFE8",cursor:input.trim()&&!loading?"pointer":"default",fontSize:20,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s"}}>
            {loading?"⏳":"🌱"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── ACHIEVEMENT TOAST ───────────────────────────────────────────────────────
function AchievementToast({ toasts, onDismiss }) {
  return (
    <div style={{position:"fixed",top:16,left:"50%",transform:"translateX(-50%)",zIndex:999,display:"flex",flexDirection:"column",gap:10,alignItems:"center",pointerEvents:"none",width:"100%",maxWidth:420,padding:"0 16px"}}>
      {toasts.map(toast=>(
        <div key={toast.id} className="achievement-toast" style={{width:"100%",background:"linear-gradient(135deg,#FFF8F0,#FFFBF0)",borderRadius:22,padding:"14px 18px",display:"flex",alignItems:"center",gap:14,boxShadow:"0 8px 32px rgba(180,120,60,0.22), 0 0 0 1.5px #FFD166",pointerEvents:"auto",cursor:"pointer",overflow:"hidden",position:"relative"}} onClick={()=>onDismiss(toast.id)}>
          <div className="toast-shimmer"/>
          <div style={{width:52,height:52,borderRadius:18,background:"linear-gradient(135deg,#FFD166,#FF8C69)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0,boxShadow:"0 4px 14px rgba(255,180,60,0.35)"}}>{toast.icon}</div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:11,fontWeight:800,color:"#C8905A",textTransform:"uppercase",letterSpacing:1,fontFamily:"'Nunito',sans-serif",marginBottom:2}}>🏅 Achievement Unlocked!</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:17,color:"#5C3D2E",lineHeight:1.2}}>{toast.title}</div>
            <div style={{fontSize:12,color:"#A08060",fontFamily:"'Nunito',sans-serif",fontWeight:600,marginTop:1}}>{toast.desc}</div>
          </div>
          <div style={{fontSize:18,opacity:0.35,flexShrink:0}}>✕</div>
        </div>
      ))}
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function Platefolio() {
  const [currency,setCurrency]=useState(CURRENCIES.IDR);
  const [assets,setAssets]=useState([
    {id:1,type:"Stocks",  name:"Stocks",  value:500_000_000},
    {id:2,type:"Cash",    name:"Cash",    value:250_000_000},
    {id:3,type:"Gold",    name:"Gold",    value:150_000_000},
    {id:4,type:"Crypto",  name:"Crypto",  value:100_000_000},
  ]);
  const [tab,setTab]=useState("home");
  const [showAdd,setShowAdd]=useState(false);
  const [showCurrency,setShowCurrency]=useState(false);
  const [showChat,setShowChat]=useState(false);
  const [animKey,setAnimKey]=useState(0);
  const [spinning,setSpinning]=useState(false);
  const [toasts,setToasts]=useState([]);
  const prevUnlockedIds=useRef(new Set(
    ACHIEVEMENTS.filter(a=>a.condition(1_000_000_000,
      [{id:1,type:"Stocks",name:"Stocks",value:500_000_000},{id:2,type:"Cash",name:"Cash",value:250_000_000},{id:3,type:"Gold",name:"Gold",value:150_000_000},{id:4,type:"Crypto",name:"Crypto",value:100_000_000}],
      CURRENCIES.IDR
    )).map(a=>a.id)
  ));
  const [contributions,setContributions]=useState([
    {month:"Feb",amount:5_000_000},{month:"Mar",amount:8_000_000},
    {month:"Apr",amount:6_000_000},{month:"May",amount:10_000_000},
  ]);
  const [newContrib,setNewContrib]=useState("");
  const [newContribLabel,setNewContribLabel]=useState("");

  const total=assets.reduce((s,a)=>s+a.value,0);
  const assetsWithPct=assets.map(a=>({...a,pct:total>0?(a.value/total)*100:0}));
  const unlocked=ACHIEVEMENTS.filter(a=>a.condition(total,assets,currency));
  const maxContrib=Math.max(...contributions.map(c=>c.amount),1);

  function triggerSpin(){
    setSpinning(false);
    requestAnimationFrame(()=>requestAnimationFrame(()=>setSpinning(true)));
    setTimeout(()=>setSpinning(false),750);
  }
  function checkNewAchievements(newAssets,newTotal,cur){
    const nowUnlocked=ACHIEVEMENTS.filter(a=>a.condition(newTotal,newAssets,cur));
    const brandNew=nowUnlocked.filter(a=>!prevUnlockedIds.current.has(a.id));
    if(brandNew.length>0){
      brandNew.forEach((ach,i)=>{
        setTimeout(()=>{
          playAchievementFanfare();
          const id=Date.now()+i;
          setToasts(prev=>[...prev,{id,icon:ach.icon,title:ach.title,desc:ach.desc}]);
          setTimeout(()=>setToasts(prev=>prev.filter(t=>t.id!==id)),5000);
        },i*600);
      });
      brandNew.forEach(a=>prevUnlockedIds.current.add(a.id));
    }
  }
  function handleAdd(a){
    playRingBell();
    const newAssets=[...assets,a];
    const newTotal=newAssets.reduce((s,x)=>s+x.value,0);
    setAssets(newAssets); setAnimKey(k=>k+1); triggerSpin();
    checkNewAchievements(newAssets,newTotal,currency);
  }
  function handleEdit(id,v){
    playRingBell();
    const newAssets=assets.map(a=>a.id===id?{...a,value:v}:a);
    const newTotal=newAssets.reduce((s,x)=>s+x.value,0);
    setAssets(newAssets); setAnimKey(k=>k+1); triggerSpin();
    checkNewAchievements(newAssets,newTotal,currency);
  }
  function handleDelete(id){ setAssets(p=>p.filter(a=>a.id!==id)); setAnimKey(k=>k+1); triggerSpin(); }
  function addContrib(){ const n=parseInt(newContrib.replace(/\D/g,""),10)||0; if(!n)return; setContributions(p=>[...p,{month:newContribLabel||new Date().toLocaleString("en",{month:"short"}),amount:n}]); setNewContrib(""); setNewContribLabel(""); }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka+One&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#FFF4E6;font-family:'Nunito',sans-serif;}
        @keyframes slideUp{from{transform:translateY(80px);opacity:0;}to{transform:translateY(0);opacity:1;}}
        @keyframes popIn{from{transform:scale(0.85);opacity:0;}to{transform:scale(1);opacity:1;}}
        @keyframes float{0%,100%{transform:translateY(0);}50%{transform:translateY(-6px);}}
        @keyframes bounce{0%,80%,100%{transform:scale(0);}40%{transform:scale(1);}}
        @keyframes plateSpin{
          0%  {transform:rotate(0deg)   scale(1);}
          18% {transform:rotate(14deg)  scale(1.045);}
          38% {transform:rotate(-9deg)  scale(1.02);}
          55% {transform:rotate(5deg)   scale(1.01);}
          70% {transform:rotate(-3deg)  scale(1);}
          82% {transform:rotate(1.5deg) scale(1);}
          100%{transform:rotate(0deg)   scale(1);}
        }
        .plate-spin{animation:plateSpin 0.72s cubic-bezier(.34,1.3,.64,1) both;}
        @keyframes toastIn{
          0%  {opacity:0;transform:translateY(-24px) scale(0.92);}
          60% {opacity:1;transform:translateY(4px)   scale(1.02);}
          100%{opacity:1;transform:translateY(0)     scale(1);}
        }
        @keyframes shimmerSweep{
          0%  {transform:translateX(-100%) skewX(-15deg);}
          100%{transform:translateX(400%)  skewX(-15deg);}
        }
        .achievement-toast{animation:toastIn 0.55s cubic-bezier(.34,1.4,.64,1) both;}
        .toast-shimmer{position:absolute;top:0;left:0;width:40%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.45),transparent);animation:shimmerSweep 1.1s 0.3s ease-out forwards;pointer-events:none;}
        .tab-content{animation:slideUp 0.35s cubic-bezier(.34,1.2,.64,1);}
        .card-pop{animation:popIn 0.3s cubic-bezier(.34,1.56,.64,1) both;}
        ::-webkit-scrollbar{width:0;height:0;}
      `}</style>

      <div style={{maxWidth:480,margin:"0 auto",minHeight:"100vh",background:"#FFF8F0",position:"relative",paddingBottom:90,fontFamily:"'Nunito',sans-serif"}}>

        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#FF8C69 0%,#FFB347 100%)",padding:"20px 24px 24px",borderRadius:"0 0 32px 32px",boxShadow:"0 4px 24px rgba(255,140,105,0.25)"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div>
              <div style={{fontFamily:"'Fredoka One',cursive",fontSize:28,color:"#fff",letterSpacing:0.5}}>🍽️ Platefolio</div>
              <div style={{color:"rgba(255,255,255,0.85)",fontSize:13,fontWeight:600,marginTop:2}}>Your cozy financial garden 🌿</div>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setShowCurrency(true)} style={{background:"rgba(255,255,255,0.25)",border:"none",borderRadius:14,padding:"7px 12px",color:"#fff",fontWeight:800,fontSize:13,cursor:"pointer",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",gap:5,fontFamily:"'Nunito',sans-serif"}}>
                <span style={{fontSize:16}}>{currency.flag}</span>{currency.code}
              </button>
              <div style={{background:"rgba(255,255,255,0.25)",borderRadius:14,padding:"7px 12px",color:"#fff",fontWeight:800,fontSize:13,backdropFilter:"blur(8px)"}}>{unlocked.length}🏅</div>
            </div>
          </div>
        </div>

        <div style={{padding:"0 16px"}}>

          {/* HOME */}
          {tab==="home"&&(
            <div className="tab-content">
              <div style={{background:"#fff",borderRadius:28,padding:"24px 20px 20px",marginTop:20,boxShadow:"0 4px 24px rgba(180,120,60,0.08)",border:"1.5px solid #FFE8CC"}}>
                <div style={{textAlign:"center",marginBottom:4}}>
                  <span style={{fontSize:12,fontWeight:700,color:"#C8905A",textTransform:"uppercase",letterSpacing:1}}>Your Portfolio Plate</span>
                </div>
                <PortfolioPlate assets={assetsWithPct} total={total} animKey={animKey} currency={currency} spinning={spinning}/>
                <div style={{textAlign:"center",marginTop:12}}>
                  <div style={{fontSize:13,color:"#A08060",fontWeight:600}}>Total Portfolio</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:24,color:"#5C3D2E",letterSpacing:0.5}}>{formatFull(total,currency)}</div>
                </div>
                <div style={{display:"flex",flexWrap:"wrap",gap:8,justifyContent:"center",marginTop:14}}>
                  {assetsWithPct.map(a=>{ const c=ASSET_COLORS[a.type]||ASSET_COLORS.Custom; return (
                    <div key={a.id} style={{display:"flex",alignItems:"center",gap:5,background:c.light,borderRadius:10,padding:"4px 10px",fontSize:12,fontWeight:700,color:"#5C3D2E"}}>
                      <div style={{width:10,height:10,borderRadius:4,background:c.bg}}/>{a.name} <span style={{opacity:0.7}}>{a.pct.toFixed(1)}%</span>
                    </div>
                  );})}
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginTop:16}}>
                <div style={{background:"#fff",borderRadius:20,padding:"16px",boxShadow:"0 2px 12px rgba(180,120,60,0.07)",border:"1.5px solid #FFE8CC"}}>
                  <div style={{fontSize:22,marginBottom:4}}>🏅</div>
                  <div style={{fontSize:12,color:"#A08060",fontWeight:700}}>ACHIEVEMENTS</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#FF8C69"}}>{unlocked.length}<span style={{fontSize:14,color:"#C8905A"}}>/{ACHIEVEMENTS.length}</span></div>
                </div>
                <div style={{background:"#fff",borderRadius:20,padding:"16px",boxShadow:"0 2px 12px rgba(180,120,60,0.07)",border:"1.5px solid #FFE8CC"}}>
                  <div style={{fontSize:22,marginBottom:4}}>📦</div>
                  <div style={{fontSize:12,color:"#A08060",fontWeight:700}}>ASSET TYPES</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#82D9A0"}}>{assets.length} <span style={{fontSize:14,color:"#A08060"}}>types</span></div>
                </div>
              </div>
              {assets.length>0&&(()=>{ const top=[...assetsWithPct].sort((a,b)=>b.value-a.value)[0]; const c=ASSET_COLORS[top.type]||ASSET_COLORS.Custom; return (
                <div style={{background:c.light,borderRadius:20,padding:"14px 18px",marginTop:12,display:"flex",alignItems:"center",gap:14,border:`1.5px solid ${c.bg}44`}}>
                  <div style={{fontSize:32,animation:"float 3s ease-in-out infinite"}}>{c.emoji}</div>
                  <div>
                    <div style={{fontSize:11,fontWeight:700,color:"#8B6A4F",textTransform:"uppercase",letterSpacing:0.5}}>Biggest Slice</div>
                    <div style={{fontWeight:900,fontSize:16,color:"#5C3D2E"}}>{top.name}</div>
                    <div style={{fontSize:13,color:"#8B6A4F",fontWeight:600}}>{formatShort(top.value,currency)} · {top.pct.toFixed(1)}% of plate</div>
                  </div>
                </div>
              );})()}
              <button onClick={()=>setShowChat(true)} style={{width:"100%",marginTop:12,background:"linear-gradient(135deg,#C8F2D8,#E9E3FF)",border:"1.5px solid #82D9A033",borderRadius:20,padding:"14px 18px",display:"flex",alignItems:"center",gap:14,cursor:"pointer",textAlign:"left"}}>
                <div style={{width:44,height:44,borderRadius:14,background:"linear-gradient(135deg,#82D9A0,#60B8D4)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>🌱</div>
                <div>
                  <div style={{fontWeight:900,fontSize:14,color:"#5C3D2E",fontFamily:"'Nunito',sans-serif"}}>Ask Sprout AI</div>
                  <div style={{fontSize:12,color:"#8B6A4F",fontFamily:"'Nunito',sans-serif"}}>Get cozy financial tips for your garden 💬</div>
                </div>
                <div style={{marginLeft:"auto",fontSize:20}}>→</div>
              </button>
            </div>
          )}

          {/* ASSETS */}
          {tab==="assets"&&(
            <div className="tab-content">
              <div style={{padding:"20px 0 8px",fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#5C3D2E"}}>🗂️ All Assets</div>
              {assetsWithPct.length===0
                ? <div style={{textAlign:"center",padding:"60px 20px",color:"#C8905A",fontSize:15,fontWeight:600}}><div style={{fontSize:48,marginBottom:12}}>🍽️</div>Your plate is empty!<br/><span style={{opacity:0.7}}>Tap + to add your first asset</span></div>
                : <div style={{display:"flex",flexDirection:"column",gap:10}}>
                    {assetsWithPct.map((a,i)=>(
                      <div key={a.id} className="card-pop" style={{animationDelay:`${i*0.05}s`}}>
                        <AssetCard asset={a} onEdit={handleEdit} onDelete={handleDelete} currency={currency}/>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {/* ACHIEVEMENTS */}
          {tab==="achievements"&&(
            <div className="tab-content">
              <div style={{padding:"20px 0 8px",fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#5C3D2E"}}>🏅 Achievements</div>
              <div style={{background:"#fff",borderRadius:20,padding:"14px 16px",marginBottom:16,border:"1.5px solid #FFE8CC"}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{fontSize:32}}>🌟</div>
                  <div style={{flex:1}}>
                    <div style={{fontWeight:900,fontSize:16,color:"#5C3D2E"}}>{unlocked.length} / {ACHIEVEMENTS.length} Unlocked</div>
                    <div style={{height:8,background:"#F5EFE8",borderRadius:6,marginTop:6,overflow:"hidden"}}>
                      <div style={{width:`${(unlocked.length/ACHIEVEMENTS.length)*100}%`,height:"100%",background:"linear-gradient(90deg,#FF8C69,#FFD166)",borderRadius:6,transition:"width 0.6s ease"}}/>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:10}}>
                {ACHIEVEMENTS.map((a,i)=>(
                  <div key={a.id} className="card-pop" style={{animationDelay:`${i*0.04}s`}}>
                    <AchievementBadge ach={a} unlocked={unlocked.some(u=>u.id===a.id)}/>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STATS */}
          {tab==="stats"&&(
            <div className="tab-content">
              <div style={{padding:"20px 0 8px",fontFamily:"'Fredoka One',cursive",fontSize:22,color:"#5C3D2E"}}>📊 Stats & Growth</div>
              <div style={{background:"#fff",borderRadius:22,padding:"18px",marginBottom:14,border:"1.5px solid #FFE8CC"}}>
                <div style={{fontWeight:800,fontSize:14,color:"#5C3D2E",marginBottom:12}}>Portfolio Breakdown</div>
                {assetsWithPct.length===0
                  ? <div style={{color:"#C8905A",textAlign:"center",padding:20}}>No assets yet!</div>
                  : assetsWithPct.map(a=>{ const c=ASSET_COLORS[a.type]||ASSET_COLORS.Custom; return (
                    <div key={a.id} style={{marginBottom:12}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                        <span style={{fontSize:13,fontWeight:700,color:"#5C3D2E"}}>{c.emoji} {a.name}</span>
                        <span style={{fontSize:13,fontWeight:800,color:"#8B6A4F"}}>{a.pct.toFixed(1)}%</span>
                      </div>
                      <div style={{height:8,background:"#F5EFE8",borderRadius:6,overflow:"hidden"}}>
                        <div style={{width:`${a.pct}%`,height:"100%",background:c.bg,borderRadius:6,transition:"width 0.8s cubic-bezier(.34,1.2,.64,1)"}}/>
                      </div>
                    </div>
                  );})
                }
              </div>
              <div style={{background:"#fff",borderRadius:22,padding:"18px",marginBottom:14,border:"1.5px solid #FFE8CC"}}>
                <div style={{fontWeight:800,fontSize:14,color:"#5C3D2E",marginBottom:12}}>📅 Monthly Contributions</div>
                <div style={{display:"flex",alignItems:"flex-end",gap:8,height:80,marginBottom:10}}>
                  {contributions.map((c,i)=>(
                    <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                      <div style={{width:"100%",height:`${(c.amount/maxContrib)*68}px`,background:"linear-gradient(180deg,#FF8C69,#FFB347)",borderRadius:"6px 6px 4px 4px",transition:"height 0.5s ease",minHeight:8}}/>
                      <div style={{fontSize:11,color:"#A08060",fontWeight:700}}>{c.month}</div>
                    </div>
                  ))}
                </div>
                <div style={{borderTop:"1px dashed #FFE8CC",paddingTop:12,display:"flex",gap:8}}>
                  <input placeholder="Month" value={newContribLabel} onChange={e=>setNewContribLabel(e.target.value)} style={{width:70,border:"2px solid #FFE8CC",borderRadius:10,padding:"7px 10px",fontSize:12,fontFamily:"'Nunito',sans-serif",outline:"none",color:"#5C3D2E"}}/>
                  <input placeholder={`Amount (${currency.code})`} value={newContrib} onChange={e=>setNewContrib(e.target.value)} type="number" style={{flex:1,border:"2px solid #FFE8CC",borderRadius:10,padding:"7px 10px",fontSize:12,fontFamily:"'Nunito',sans-serif",outline:"none",color:"#5C3D2E"}}/>
                  <button onClick={addContrib} style={{background:"#FF8C69",border:"none",borderRadius:10,padding:"7px 14px",color:"#fff",fontWeight:800,fontSize:12,cursor:"pointer",fontFamily:"'Nunito',sans-serif"}}>Add</button>
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div style={{background:"#fff",borderRadius:20,padding:"14px",border:"1.5px solid #FFE8CC"}}>
                  <div style={{fontSize:18,marginBottom:4}}>💰</div>
                  <div style={{fontSize:11,fontWeight:700,color:"#A08060"}}>TOTAL CONTRIBUTED</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:"#5C3D2E"}}>{formatShort(contributions.reduce((s,c)=>s+c.amount,0),currency)}</div>
                </div>
                <div style={{background:"#fff",borderRadius:20,padding:"14px",border:"1.5px solid #FFE8CC"}}>
                  <div style={{fontSize:18,marginBottom:4}}>📈</div>
                  <div style={{fontSize:11,fontWeight:700,color:"#A08060"}}>AVG / MONTH</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:"#82D9A0"}}>{formatShort(contributions.length?Math.round(contributions.reduce((s,c)=>s+c.amount,0)/contributions.length):0,currency)}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        <button onClick={()=>setShowAdd(true)} style={{position:"fixed",bottom:84,right:"calc(50% - 228px + 12px)",width:58,height:58,borderRadius:"50%",background:"linear-gradient(135deg,#FF8C69,#FFB347)",border:"none",cursor:"pointer",boxShadow:"0 6px 24px rgba(255,140,105,0.45)",fontSize:28,display:"flex",alignItems:"center",justifyContent:"center",zIndex:50,transition:"transform 0.2s"}} onMouseDown={e=>{e.currentTarget.style.transform="scale(0.92)";}} onMouseUp={e=>{e.currentTarget.style.transform="scale(1)";}}>+</button>

        <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"#fff",borderTop:"1.5px solid #FFE8CC",display:"flex",padding:"10px 0 16px",boxShadow:"0 -4px 20px rgba(180,120,60,0.08)",zIndex:40}}>
          {[
            {id:"home",icon:"🍽️",label:"Plate"},
            {id:"assets",icon:"📦",label:"Assets"},
            {id:"achievements",icon:"🏅",label:"Badges"},
            {id:"stats",icon:"📊",label:"Stats"},
          ].map(item=>(
            <button key={item.id} onClick={()=>setTab(item.id)} style={{flex:1,background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"4px 0",transition:"transform 0.15s"}} onMouseDown={e=>{e.currentTarget.style.transform="scale(0.9)";}} onMouseUp={e=>{e.currentTarget.style.transform="scale(1)";}}>
              <div style={{fontSize:tab===item.id?26:22,transition:"font-size 0.2s",filter:tab===item.id?"none":"grayscale(0.4)",opacity:tab===item.id?1:0.6}}>{item.icon}</div>
              <div style={{fontSize:10,fontWeight:tab===item.id?800:600,color:tab===item.id?"#FF8C69":"#C8905A",fontFamily:"'Nunito',sans-serif"}}>{item.label}</div>
            </button>
          ))}
          <button onClick={()=>setShowChat(true)} style={{flex:1,background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"4px 0",transition:"transform 0.15s"}} onMouseDown={e=>{e.currentTarget.style.transform="scale(0.9)";}} onMouseUp={e=>{e.currentTarget.style.transform="scale(1)";}}>
            <div style={{fontSize:22,opacity:0.7}}>🌱</div>
            <div style={{fontSize:10,fontWeight:600,color:"#C8905A",fontFamily:"'Nunito',sans-serif"}}>Sprout</div>
          </button>
        </div>

        {showAdd      && <AddAssetModal onAdd={handleAdd} onClose={()=>setShowAdd(false)} currency={currency}/>}
        {showCurrency && <CurrencyModal current={currency} onSelect={setCurrency} onClose={()=>setShowCurrency(false)}/>}
        {showChat     && <AIChat assets={assetsWithPct} total={total} currency={currency} onClose={()=>setShowChat(false)}/>}
        <AchievementToast toasts={toasts} onDismiss={id=>setToasts(p=>p.filter(t=>t.id!==id))}/>
      </div>
    </>
  );
}
