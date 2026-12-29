'use strict';
/* Little Panda Chinese v1.9 — English-guided Chinese for overseas kids.
   Patterns (D-pad focus, safe margins, stars/plan/break) reused from
   Kids Learning Park; all content original/open-licensed (CREDITS.md). */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanTitle=t=>{let s=String(t||'').replace(/\.[A-Za-z0-9]+$/,'').replace(/[_\-]+/g,' ').replace(/\s+/g,' ').trim();s=s.replace(/\s+[0-9a-f]{8,}(\s+[0-9a-f]{4,})*$/i,'').replace(/\s+\d{10,}$/,'').trim();return s||'My Book'};
const isNative=()=>!!(window.AndroidBridge&&window.AndroidBridge.isNative&&window.AndroidBridge.isNative());
const today=()=>new Date().toISOString().slice(0,10);
function load(k,d){try{const v=localStorage.getItem('lpc-'+k);return v?JSON.parse(v):d}catch(e){return d}}
function save(k,v){try{localStorage.setItem('lpc-'+k,JSON.stringify(v))}catch(e){}}
let stars=load('stars',0), progress=load('progress',{}), settings=Object.assign({pinyin:true,breakMin:15,rate:1,autoNext:true},load('settings',{}));
let planDone=load('planDone',{}); if(planDone.date!==today())planDone={date:today(),steps:{}};
let myBooksWeb=load('myBooksWeb',[]);
let screen='home', navStack=[], overlayOpen=false, screenGen=0, dialogLock=null, breakTimer=null, activeSec=0, lastTick=Date.now();
let audioQueue=[], audioCb=null, audioGen=0;
let nextCountdown=null, suppressCancelOnce=false;
function cancelNextCountdown(){
  if(!nextCountdown)return false;
  const c=nextCountdown;nextCountdown=null;c.cancelled=true;
  if(c.timer)clearInterval(c.timer);
  const el=$('#nextCountdown');
  if(el)el.innerHTML='⏸ Auto-next cancelled — you choose! 已取消自动下一本，你来选吧！';
  return true;
}
function clearNextCountdown(){
  if(nextCountdown){nextCountdown.cancelled=true;
    if(nextCountdown.timer)clearInterval(nextCountdown.timer);nextCountdown=null}
}

function toast(msg,ms){const t=$('#toast');t.innerHTML='<div class="toast">'+esc(msg)+'</div>';clearTimeout(t._h);t._h=setTimeout(()=>t.innerHTML='',ms||2600)}
function addStars(n){stars+=n;save('stars',stars);const el=$('#stars');if(el)el.textContent='⭐ '+stars}
/* Progress counts QUIZ answers only (v1.8): tapping a card/line to
   hear it must not mark it correct or clear it from Weak Words. */
function record(key,ok){const p=progress[key]||{r:0,w:0};ok?p.r++:p.w++;progress[key]=p;save('progress',progress)}
function markPlan(step){if(!planDone.steps[step]){planDone.steps[step]=true;save('planDone',planDone);
  if(PLAN_STEPS.every(s=>planDone.steps[s.id])&&!planDone.celebrated){planDone.celebrated=true;save('planDone',planDone);addStars(5);
    setTimeout(()=>dialog('🎉 Plan complete! 今日计划完成！','<p>You finished today\'s plan. +5 stars! ⭐</p>',[{label:'Hooray! 太棒了',fn:closeDialog}]),400)}}}

/* ---------- audio ---------- */
window.__clipDone=function(ok){const cb=audioCb;audioCb=null;if(cb)cb(ok)};
function stopAudio(){audioGen++;audioQueue=[];audioCb=null;
  if(isNative())AndroidBridge.stopAudio();
  if(window._audioEl){try{window._audioEl.pause()}catch(e){}}}
function playOne(item,cb){
  if(item.clip){
    if(isNative()){audioCb=cb;AndroidBridge.playClip('audio/'+item.clip,settings.rate);return}
    const a=new Audio('audio/'+item.clip);window._audioEl=a;a.playbackRate=settings.rate;
    a.onended=()=>cb(true);a.onerror=()=>cb(false);a.play().catch(()=>cb(false));return;
  }
  // v1.9 online narration clip (Azure child voice in content/audio/):
  // cached copy first, else GitHub-vs-Gitee race, else TTS fallback.
  if(item.onlineAudio){
    if(isNative()&&AndroidBridge.playOnlineAudio){audioCb=cb;
      AndroidBridge.playOnlineAudio(item.onlineAudio,item.text||'',
        item.lang||'zh',settings.rate);return}
    playOnlineAudioWeb(item,cb);return;
  }
  // dynamic text: online TTS fallback (cached copy first, see below)
  if(isNative()){audioCb=cb;AndroidBridge.speakOnline(item.text,item.lang||'zh',settings.rate);return}
  playTtsWeb(item,cb);
}
function playTtsWeb(item,cb){
  const url=ttsUrl(item.text,item.lang);
  const playSrc=src=>{const a=new Audio(src);window._audioEl=a;
    a.onended=()=>cb(true);a.onerror=()=>cb(false);a.play().catch(()=>cb(false))};
  const gen=audioGen;
  if(window.caches&&caches.open){
    caches.open(TTS_CACHE).then(c=>c.match(url)).then(r=>r?r.blob():null)
      .then(b=>{if(gen!==audioGen){cb(false);return}
        playSrc(b?URL.createObjectURL(b):url)})
      .catch(()=>{if(gen===audioGen)playSrc(url)});
  }else playSrc(url);
}
function speak(items,done){ // items: [{clip}|{text,lang}]
  stopAudio();const gen=audioGen;const list=Array.isArray(items)?items.slice():[items];
  (function next(){if(gen!==audioGen)return;const it=list.shift();
    if(!it){if(done)done();return}
    playOne(it,()=>{if(gen===audioGen)setTimeout(next,120)})})();
}
const clip=n=>({clip:n});
const TTS_CACHE='lpc-tts-v1';
function ttsUrl(text,lang){const tl=lang==='en'?'en-GB':'zh-CN';
  return 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl='+tl+
    '&q='+encodeURIComponent(String(text).slice(0,180))}
const sayZh=t=>({text:t,lang:'zh'}), sayEn=t=>({text:t,lang:'en'});

/* ---------- focus / D-pad ----------
   Deterministic logical row/column navigation (v1.6). The old geometric
   scorer (2*|dx|+|dy| over every focusable) let a button below-right win
   over the true same-row neighbour: on home, Stories -> Right jumped to
   an online-banner / bottom-row button whose centre was nearer in x than
   Songs, instead of moving Stories -> Songs. Same bug class threatened
   every grid with a nearer-centred row below/above (menu/learn/quiz
   grids, chips, controls, dialog buttons).
   Rules now, for every screen (home rows, grids, stacked line/plan rows,
   reader page-text + controls, library search/chips/cards, parents,
   overlay dialogs — overlay root only while open):
   - Focusables (visible, non-disabled) are clustered into rows by
     centre-y; within a row they are ordered by centre-x.
   - Left/Right move only to the adjacent item in the same row; at a row
     edge focus stays (no wrap, no diagonal jump to another row).
   - Up/Down move only to the nearest row above/below, landing on the
     item whose centre-x is closest (same column in a grid; nearest
     column for an incomplete last row or a differently-sized row).
   - setFocus scrolls the target into view, so below-fold grid rows in
     .scroll containers are reached and revealed. */
function focusables(){const root=overlayOpen?$('#overlay'):$('#app');
  return Array.from(root.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]')).filter(el=>el.offsetParent!==null||el===document.activeElement)}
function setFocus(el){document.querySelectorAll('.focused').forEach(e=>e.classList.remove('focused'));
  if(el){el.classList.add('focused');el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest',inline:'nearest'})}}
function focusFirst(sel){const els=focusables();const t=(sel&&$(sel))||els[0];setFocus(t)}
function navRows(els){
  const items=els.map((el,i)=>{const r=el.getBoundingClientRect();
    return{el:el,i:i,left:r.left,right:r.right,top:r.top,bottom:r.bottom,
      w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2}})
    .filter(it=>it.w>0&&it.h>0);
  items.sort((a,b)=>(a.cy-b.cy)||(a.cx-b.cx)||(a.i-b.i));
  const rows=[];
  for(const it of items){
    const row=rows[rows.length-1];
    // Same row: centres nearly level. Tolerance scales with the smaller
    // height so a tall tile row never merges with the short button row
    // below it, while pop/rise animation offsets stay in-row.
    if(row&&Math.abs(it.cy-row.cy)<=Math.max(14,.35*Math.min(it.h,row.h))){
      row.items.push(it);row.h=Math.max(row.h,it.h);
    }else rows.push({cy:it.cy,h:it.h,items:[it]});
  }
  rows.forEach(row=>row.items.sort((a,b)=>(a.cx-b.cx)||(a.i-b.i)));
  return rows;
}
function navMove(key){
  const els=focusables();if(!els.length)return;
  const rows=navRows(els);if(!rows.length)return;
  let r=-1,c=-1;
  rows.forEach((row,ri)=>row.items.forEach((it,ci)=>{
    if(it.el.classList.contains('focused')){r=ri;c=ci}}));
  if(r<0){setFocus(rows[0].items[0].el);return}
  const cur=rows[r].items[c];let target=null;
  if(key==='ArrowLeft'||key==='ArrowRight'){
    target=rows[r].items[c+(key==='ArrowRight'?1:-1)]||null;
  }else{
    const row=rows[r+(key==='ArrowDown'?1:-1)];
    if(row){
      // Closest centre-x in the adjacent row; an item whose span
      // contains the current centre wins ties, then DOM order.
      target=row.items.slice().sort((a,b)=>{
        const da=Math.abs(a.cx-cur.cx),db=Math.abs(b.cx-cur.cx);
        if(Math.abs(da-db)>1)return da-db;
        const ca=(cur.cx>=a.left&&cur.cx<=a.right)?0:1;
        const cb=(cur.cx>=b.left&&cur.cx<=b.right)?0:1;
        return(ca-cb)||(a.i-b.i)})[0];
    }
  }
  if(target)setFocus(target.el);
}
document.addEventListener('keydown',e=>{
  if(nextCountdown)cancelNextCountdown();
  const k=e.key;
  if(e.target&&e.target.tagName==='INPUT'&&k!=='Escape'&&k!=='ArrowDown'&&k!=='ArrowUp')return;
  if(k==='Escape'||k==='Backspace'){e.preventDefault();window.__back();return}
  if(k==='Enter'||k===' '){const f=document.querySelector('.focused');if(f){e.preventDefault();f.click()}return}
  if(k!=='ArrowUp'&&k!=='ArrowDown'&&k!=='ArrowLeft'&&k!=='ArrowRight')return;
  e.preventDefault();
  const foc=document.querySelector('.focused');
  if(foc&&foc.classList.contains('scrollable')&&(k==='ArrowDown'||k==='ArrowUp')){
    const max=foc.scrollHeight-foc.clientHeight;
    if(max>4){const before=foc.scrollTop;
      foc.scrollTop=Math.max(0,Math.min(max,before+(k==='ArrowDown'?1:-1)*foc.clientHeight*.55));
      if(foc.scrollTop!==before)return}}
  navMove(k);
});
document.addEventListener('pointerdown',()=>{if(nextCountdown)cancelNextCountdown()},true);
document.addEventListener('touchstart',()=>{if(nextCountdown)cancelNextCountdown()},{capture:true,passive:true});
document.addEventListener('click',e=>{
  if(suppressCancelOnce)suppressCancelOnce=false;
  else if(nextCountdown)cancelNextCountdown();
  const b=e.target.closest('button');
  // Don't steal focus back to a button an overlay now covers.
  if(b&&document.contains(b)&&(!overlayOpen||$('#overlay').contains(b)))setFocus(b)});
window.__back=function(){
  if(overlayOpen){closeDialog();return}
  stopRecordingIfActive();stopAudio();
  const prev=navStack.pop();
  if(prev)render(prev.name,prev.arg,true);else if(screen!=='home')render('home',null,true);
};
function go(name,arg){navStack.push({name:screen,arg:curArg});render(name,arg)}
let curArg=null;

/* ---------- dialog ---------- */
function dialog(title,html,buttons,opts){
  cancelNextCountdown();stopRecordingIfActive();
  overlayOpen=true;dialogLock=(opts&&opts.onCancel)||null;
  $('#overlay').innerHTML='<div class="overlay"><div class="dialog"><h2>'+esc(title)+'</h2>'+html+
    '<div>'+buttons.map((b,i)=>'<button class="btn '+(b.cls||'')+'" data-dlg="'+i+'">'+esc(b.label)+'</button>').join('')+'</div></div></div>';
  buttons.forEach((b,i)=>{document.querySelector('[data-dlg="'+i+'"]').onclick=()=>b.fn&&b.fn()});
  focusFirst('[data-dlg="0"]');
}
function closeDialog(force){if(dialogLock&&!force){dialogLock();return}dialogLock=null;overlayOpen=false;$('#overlay').innerHTML='';focusFirst()}

/* ---------- break reminder ---------- */
setInterval(()=>{const now=Date.now();const dt=Math.min(35,(now-lastTick)/1000);lastTick=now;
  if(document.hidden||overlayOpen||!settings.breakMin)return;
  activeSec+=dt;
  if(activeSec>=settings.breakMin*60){activeSec=0;stopAudio();
    dialog('👀 Eye rest 休息一下眼睛','<p>Look far away, blink, and stretch!<br>看看远处，眨眨眼，伸个懒腰！</p>',
      [{label:'I rested 我休息好了',fn:closeDialog}]);speak([clip('ui-rest.mp3')])}
},5000);


/* ---------- visual theme (v1.3, CSS/SVG only) ---------- */
const PANDA_SVG='<svg viewBox="0 0 200 190" aria-hidden="true">'+
 '<ellipse cx="100" cy="152" rx="56" ry="40" fill="#fff" stroke="#2b2b2b" stroke-width="4"/>'+
 '<ellipse cx="100" cy="160" rx="34" ry="26" fill="#f3f6f0"/>'+
 '<ellipse cx="52" cy="182" rx="20" ry="10" fill="#2b2b2b"/><ellipse cx="148" cy="182" rx="20" ry="10" fill="#2b2b2b"/>'+
 '<ellipse cx="46" cy="140" rx="15" ry="30" fill="#2b2b2b" transform="rotate(28 46 140)"/>'+
 '<g class="panda-arm"><ellipse cx="160" cy="104" rx="15" ry="34" fill="#2b2b2b" transform="rotate(-32 160 104)"/></g>'+
 '<g transform="rotate(-18 30 118)"><rect x="25" y="78" width="9" height="74" rx="4" fill="#3f9e63"/>'+
 '<path d="M29 84 Q52 66 72 74 Q52 90 29 84Z" fill="#57b06a"/><path d="M29 104 Q6 88 -12 96 Q8 110 29 104Z" fill="#57b06a"/></g>'+
 '<circle cx="48" cy="36" r="21" fill="#2b2b2b"/><circle cx="152" cy="36" r="21" fill="#2b2b2b"/>'+
 '<circle cx="48" cy="36" r="10" fill="#555"/><circle cx="152" cy="36" r="10" fill="#555"/>'+
 '<ellipse cx="100" cy="80" rx="63" ry="55" fill="#fff" stroke="#2b2b2b" stroke-width="4"/>'+
 '<ellipse cx="74" cy="74" rx="15" ry="20" fill="#2b2b2b" transform="rotate(-18 74 74)"/>'+
 '<ellipse cx="126" cy="74" rx="15" ry="20" fill="#2b2b2b" transform="rotate(18 126 74)"/>'+
 '<g class="panda-eyes"><circle cx="76" cy="72" r="7.5" fill="#fff"/><circle cx="124" cy="72" r="7.5" fill="#fff"/>'+
 '<circle cx="77" cy="73" r="4" fill="#1c1c1c"/><circle cx="123" cy="73" r="4" fill="#1c1c1c"/>'+
 '<circle cx="78.6" cy="71.4" r="1.5" fill="#fff"/><circle cx="124.6" cy="71.4" r="1.5" fill="#fff"/></g>'+
 '<circle cx="56" cy="100" r="10" fill="#ffb3c2" opacity=".75"/><circle cx="144" cy="100" r="10" fill="#ffb3c2" opacity=".75"/>'+
 '<ellipse cx="100" cy="94" rx="8" ry="6" fill="#2b2b2b"/>'+
 '<path d="M86 106 Q100 118 114 106" stroke="#2b2b2b" stroke-width="4" fill="none" stroke-linecap="round"/>'+
 '<path d="M58 126 Q100 144 142 126 L142 140 Q100 158 58 140Z" fill="#e23b3b"/>'+
 '<path d="M126 138 L140 138 L136 168 L122 164Z" fill="#c92f2f"/></svg>';
const SCREEN_THEME={home:'home',plan:'home',weak:'home',parents:'home',listening:'home',
 pinyinMenu:'pinyin',pyLearn:'pinyin',charsMenu:'chars',charsLevel:'chars',charDetail:'chars',
 speaking:'speaking',scene:'speaking',books:'stories',reader:'stories',myReader:'stories',
 onlineReader:'stories',songs:'songs',song:'songs',onlineRhyme:'songs',
 poems:'poems',poem:'poems',onlinePoem:'poems'};
function applyTheme(){
  let t=SCREEN_THEME[screen]||'home';
  if(screen==='quiz')t=(curArg==='charListen'||curArg==='charPicture')?'chars':'pinyin';
  document.body.dataset.theme=t;
}

/* ---------- shared chrome ---------- */
function chrome(titleEn,titleZh,body,opts){
  opts=opts||{};
  applyTheme();
  $('#app').innerHTML=
   '<div class="topbar">'+(opts.noBack?'':'<button class="back" id="backBtn">⬅ Back 返回</button>')+
   (screen==='home'?'<div class="mascot">'+PANDA_SVG+'</div>':'')+
   '<div class="title">'+esc(titleEn)+' <span class="zh">'+esc(titleZh)+'</span></div>'+
   '<div class="stars" id="stars">⭐ '+stars+'</div></div>'+body;
  const bb=$('#backBtn');if(bb)bb.onclick=()=>window.__back();
  focusFirst(opts.focus);
}
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
const sample=(a,n,exclude)=>shuffle(a.filter(x=>x!==exclude)).slice(0,n);

/* ---------- home ---------- */
const PLAN_STEPS=[
 {id:'pinyin',icon:'🔤',en:'Pinyin game',zh:'拼音游戏',go:'pinyinMenu'},
 {id:'chars',icon:'🀄',en:'Character game',zh:'汉字游戏',go:'charsMenu'},
 {id:'speaking',icon:'💬',en:'Speaking practice',zh:'口语练习',go:'speaking'},
 {id:'book',icon:'📖',en:'Read a story',zh:'读一本绘本',go:'books'},
 {id:'listen',icon:'🎧',en:'Listening time',zh:'熏听时间',go:'listening'}];
function renderHome(){
  const done=PLAN_STEPS.filter(s=>planDone.steps[s.id]).length;
  chrome('Little Panda Chinese','小熊猫学中文',
   '<div id="updateBanner"></div>'+
   '<div class="row" style="margin-bottom:1.8vh;justify-content:center">'+
   '<button class="btn" id="planBtn">📋 Today\'s Plan 今日计划 '+done+'/'+PLAN_STEPS.length+'</button>'+
   '<button class="btn pink" id="listenBtn">🎧 Listening 熏听</button>'+
   '<button class="btn orange" id="weakBtn">🎯 Weak Words 错词本</button>'+
   '<button class="btn grey" id="parentBtn">👨‍👩‍👧 Parents 家长区</button></div>'+
   '<div class="grid tiles">'+
   tile('pinyinMenu','linear-gradient(152deg,#ffb347,#ef7d3c 58%,#d95d26)','🔤','Pinyin','拼音','Sounds & tones')+
   tile('charsMenu','linear-gradient(152deg,#5ea9ff,#3a7bd5 58%,#2456a6)','🀄','Characters','汉字','Pictures become words')+
   tile('speaking','linear-gradient(152deg,#4fd18b,#2f9e63 58%,#1c7a4a)','💬','Speaking','口语','Say it out loud')+
   tile('books','linear-gradient(152deg,#ff9ec4,#e2608a 58%,#c24372)','📖','Stories','绘本','Read with Panda')+
   tile('songs','linear-gradient(152deg,#b18cff,#8e5fc0 58%,#6a3fa0)','🎵','Songs','儿歌','Sing & listen')+
   tile('poems','linear-gradient(152deg,#e8b64c,#c98a2d 58%,#9a6414)','📜','Tang Poems','唐诗','Recite & listen')+
   '</div>'+
   '<div class="online-banner"><div class="ob-text">'+
   '<div class="ob-title">🌐 Online Stories, Rhymes &amp; Poems 在线新绘本 · 儿歌 · 唐诗</div>'+
   '<div class="ob-sub">New content without updating the app — tap to download, then it works offline. 不用更新 App 就有新内容，点开下载后没网也能看。</div></div>'+
   '<button class="btn online-btn" id="onlineStoriesBtn">🌐 Online Stories 在线绘本</button>'+
   '<button class="btn online-btn" id="onlineRhymesBtn">🎵 Online Rhymes 在线童谣</button>'+
   '<button class="btn online-btn" id="onlinePoemsBtn">📜 Online Poems 在线唐诗</button></div>'+
   '<div class="row" style="justify-content:center;margin-top:1.6vh"><span class="small-note">Speech speed 语速:</span>'+
   [0.75,1,1.25].map(r=>'<button class="btn small '+(settings.rate===r?'':'grey')+'" data-rate="'+r+'">'+(r<1?'🐢 Slow':r>1?'🐇 Fast':'Normal')+'</button>').join('')+
   (isNative()?'<button class="btn small" id="homeUpdateBtn">🔄 Check for updates 检查更新</button><button class="btn small grey" id="exitBtn">🚪 Exit 退出</button>':'<button class="btn small grey" id="dlBtn">⬇️ Download TV APK 下载电视版</button>')+
   '</div>',{noBack:true,focus:'#planBtn'});
  $('#planBtn').onclick=()=>go('plan');$('#listenBtn').onclick=()=>go('listening');
  $('#onlineStoriesBtn').onclick=()=>go('books');
  $('#onlineRhymesBtn').onclick=()=>go('songs');
  $('#onlinePoemsBtn').onclick=()=>go('poems');
  $('#weakBtn').onclick=()=>go('weak');$('#parentBtn').onclick=()=>go('parents');
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
  document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>{settings.rate=parseFloat(b.dataset.rate);save('settings',settings);renderHome()});
  const ex=$('#exitBtn');if(ex)ex.onclick=()=>AndroidBridge.exitApp();
  const hu=$('#homeUpdateBtn');if(hu)hu.onclick=checkUpdate;
  const dl=$('#dlBtn');if(dl)dl.onclick=()=>window.open(DOWNLOAD_URL,'_blank');
  showUpdateBanner();silentUpdateCheck();
}
function tile(goName,color,icon,en,zh,desc){
  return '<button class="tile" data-go="'+goName+'" style="background:'+color+'"><div class="icon">'+icon+
   '</div><div class="en">'+en+'</div><div class="zh">'+zh+'</div><div class="desc">'+desc+'</div></button>'}

/* ---------- plan ---------- */
function renderPlan(){
  chrome("Today's Plan",'今日计划','<div class="scroll">'+
   PLAN_STEPS.map(s=>'<button class="plan-step" data-step="'+s.id+'"><span class="ic">'+s.icon+
     '</span><span class="tx">'+s.en+' · '+s.zh+'</span><span class="tick">'+(planDone.steps[s.id]?'✅':'⬜')+'</span></button>').join('')+
   '<p class="small-note">Finish all 5 for +5 stars. 全部完成得 5 颗星。</p></div>');
  document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{
    const s=PLAN_STEPS.find(x=>x.id===b.dataset.step);go(s.go)});
}

/* ---------- pinyin ---------- */
function renderPinyinMenu(){
  chrome('Pinyin','拼音','<div class="scroll"><div class="grid menu-grid">'+
   menuCard('pyLearn','initials','🅱️','Initials','声母','b p m f …')+
   menuCard('pyLearn','finals','🅰️','Finals','韵母','a o e i u ü …')+
   menuCard('pyLearn','tones','🎢','Tones','四声','mā má mǎ mà')+
   menuCard('pyLearn','blends','🧩','Blend it!','拼一拼','b + a = ba')+
   menuCard('quiz','pinyin','👂','Listening Game','听音游戏','Hear it, tap it')+
   menuCard('quiz','blend','🎯','Blend Game','拼读游戏','Build the sound')+
   '</div></div>');
  bindMenu();
}
function menuCard(goName,arg,emoji,en,zh,desc){
  return '<button class="card menu-card" data-go="'+goName+'" data-arg="'+esc(arg)+'"><div class="emoji">'+emoji+
   '</div><div class="en">'+en+'</div><div class="zh">'+zh+' · '+esc(desc)+'</div></button>'}
function bindMenu(){document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go,b.dataset.arg))}
function pyItems(kind){
  if(kind==='initials')return DATA.pinyin.initials.map((x,i)=>({...x,key:'init-'+i,clip:'py-init-'+i+'.mp3',show:x.py}));
  if(kind==='finals')return DATA.pinyin.finals.map((x,i)=>({...x,key:'fin-'+i,clip:'py-fin-'+i+'.mp3',show:x.py}));
  if(kind==='tones')return DATA.pinyin.tones.map((x,i)=>({...x,key:'tone-'+i,clip:'tone-'+i+'.mp3',show:x.py}));
  return DATA.pinyin.blends.map((x,i)=>({...x,key:'blend-'+i,clip:'blend-'+i+'.mp3',show:x.py}));
}
function renderPyLearn(kind){
  const items=pyItems(kind);
  const titles={initials:['Initials','声母'],finals:['Finals','韵母'],tones:['Four Tones','四声'],blends:['Blend It','拼一拼']};
  chrome(titles[kind][0],titles[kind][1],
   '<p class="prompt" style="margin-top:0">Tap a card to hear it <span class="sub">点卡片听发音</span></p>'+
   '<div class="scroll"><div class="grid learn-grid">'+
   items.map((x,i)=>'<button class="card" data-i="'+i+'"><div class="big">'+esc(x.show)+'</div>'+
     (x.emoji?'<div class="emoji">'+x.emoji+'</div>':'')+
     '<div class="py">'+esc(x.say||'')+(x.ex?' · '+esc(x.ex)+' '+esc(x.exPy||''):'')+'</div>'+
     '<div class="en">'+esc(x.en||x.exEn||'')+'</div></button>').join('')+'</div></div>');
  document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
    const x=items[+b.dataset.i];speak([clip(x.clip)])});
}

/* ---------- characters ---------- */
function charUnlockedLevel(){
  const l=settings.charLevel|0;
  if(l>=1&&l<=6)return l;
  let m=1;charItems().forEach(x=>{if(progress[x.key]&&x.level>m)m=x.level});
  return m;
}
function renderCharsMenu(){
  const lvl=charUnlockedLevel();
  chrome('Characters','汉字','<div class="scroll">'+
   '<p class="prompt" style="margin-top:0">Games use Levels 1–'+lvl+' <span class="sub">游戏只考第 1–'+lvl+' 级 · open a level to add it to the games 打开一级，就会加入游戏</span></p>'+
   '<div class="grid menu-grid">'+
   [1,2,3,4,5,6].map(l=>menuCard('charsLevel',String(l),['🌱','🌿','🌳','🏠','🏃','🐼'][l-1],'Level '+l,'第'+['一','二','三','四','五','六'][l-1]+'级',
     ['Picture words','Family & numbers','School & nature','Body & home','Actions & time','Animals & food'][l-1]+
     ' · '+DATA.chars.filter(c=>c.level===l).length+' 字')).join('')+
   menuCard('quiz','charListen','👂','Listening Game','听音选字','Hear it, tap it · Levels 1–'+lvl)+
   menuCard('quiz','charPicture','🖼️','Picture Game','看图选字','See it, tap it · Levels 1–'+lvl)+
   '</div></div>');
  bindMenu();
}
function charItems(level){
  return DATA.chars.map((x,i)=>({...x,idx:i,key:'char-'+i,clip:'char-'+i+'.mp3'}))
    .filter(x=>!level||x.level===level);
}
function renderCharsLevel(level){
  settings.charLevel=Math.max(charUnlockedLevel(),+level);save('settings',settings);
  const items=charItems(+level);
  chrome('Level '+level+' Characters','汉字',
   '<p class="prompt" style="margin-top:0">Tap a character <span class="sub">点汉字学一学</span></p>'+
   '<div class="scroll"><div class="grid learn-grid">'+
   items.map(x=>'<button class="card" data-i="'+x.idx+'"><div class="big">'+esc(x.c)+'</div>'+
     '<div class="py">'+esc(x.py)+'</div><div class="emoji">'+x.emoji+'</div>'+
     '<div class="en">'+esc(x.en)+'</div></button>').join('')+'</div></div>');
  document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>go('charDetail',+b.dataset.i));
}
let strokeTimer=null;
function renderCharDetail(idx){
  const x=charItems()[idx]||DATA.chars[idx];
  const st=(typeof STROKES!=='undefined')?STROKES[x.c]:null;
  const svg=st?'<svg class="stroke-box" viewBox="0 0 1024 1024"><g transform="scale(1,-1) translate(0,-900)">'+
    st.strokes.map((d,i)=>'<path d="'+d+'" fill="#e3d9c2" data-stroke="'+i+'"/>').join('')+'</g></svg>'
    :'<div class="huge">'+esc(x.c)+'</div>';
  chrome('Character','汉字','<div class="detail"><div class="panel">'+svg+
    '<div class="row"><button class="btn" id="hearBtn">🔊 Hear it 听一听</button>'+
    (st?'<button class="btn alt" id="strokeBtn">✍️ Stroke order 笔顺</button>':'')+'</div></div>'+
    '<div class="panel"><div class="huge" style="font-size:11vh">'+esc(x.c)+'</div>'+
    '<div class="py">'+esc(x.py)+'</div><div class="en">'+x.emoji+' '+esc(x.en)+'</div>'+
    '<div class="en">'+esc(x.word)+' <span style="color:#c0392b;font-weight:700">'+esc(x.wordPy)+'</span> · '+esc(x.wordEn)+'</div>'+
    '<div class="hint">'+esc(x.hint||'')+'</div></div></div>');
  $('#hearBtn').onclick=()=>{speak([clip('char-'+idx+'.mp3')])};
  const sb=$('#strokeBtn');
  if(sb)sb.onclick=()=>{
    const paths=document.querySelectorAll('[data-stroke]');
    paths.forEach(p=>p.setAttribute('fill','#e3d9c2'));
    let i=0;clearInterval(strokeTimer);
    strokeTimer=setInterval(()=>{if(i>=paths.length){clearInterval(strokeTimer);return}
      paths[i].setAttribute('fill','#234');i++},650);
    speak([clip('char-'+idx+'.mp3')]);
  };
  speak([clip('char-'+idx+'.mp3')]);
}

/* ---------- generic quiz ---------- */
/* Bound/abstract characters whose picture cannot stand alone
   (什么/葡萄 parts, pronouns, question words): never picture targets. */
const PIC_SKIP=new Set(['们','这','那','哪','谁','什','么','怎','样','葡','萄','苹','蕉','期','间']);
function renderQuiz(kind){
  let pool,promptEn,promptZh,planStep,optHtml,speakItem,dual;
  if(kind==='pinyin'){pool=pyItems('initials').concat(pyItems('finals'));planStep='pinyin';
    promptEn='Listen! Which sound is it?';promptZh='听一听，是哪个音？';
    optHtml=x=>'<div class="big">'+esc(x.show)+'</div>';speakItem=x=>speak([clip(x.clip)]);
    dual=(x,t)=>x.say===t.say} /* y/i both 衣, w/u both 屋: same sound */
  else if(kind==='blend'){pool=pyItems('blends');planStep='pinyin';
    promptEn='Listen! Which syllable is it?';promptZh='听一听，是哪个音节？';
    optHtml=x=>'<div class="big">'+esc(x.show)+'</div><div class="emoji">'+(x.emoji||'')+'</div>';
    speakItem=x=>speak([clip(x.clip)]);dual=(x,t)=>x.show===t.show}
  else if(kind==='charListen'){pool=charItems().filter(x=>x.level<=charUnlockedLevel());planStep='chars';
    promptEn='Listen! Which character is it?';promptZh='听一听，是哪个字？';
    optHtml=x=>'<div class="big">'+esc(x.c)+'</div>';speakItem=x=>speak([clip(x.clip)]);
    dual=(x,t)=>x.py===t.py} /* 他/她 tā, 木/目 mù: same sound, both "correct" */
  else{pool=charItems().filter(x=>x.level<=charUnlockedLevel()&&!PIC_SKIP.has(x.c));planStep='chars';
    promptEn='Look at the picture! Which character?';promptZh='看图片，是哪个字？';
    optHtml=x=>'<div class="big">'+esc(x.c)+'</div><div class="py">'+esc(x.py)+'</div>';
    speakItem=x=>speak([clip('ui-look.mp3')]);
    dual=(x,t)=>x.emoji===t.emoji||x.py===t.py||x.en===t.en} /* shared picture = dual-correct */
  const rounds=shuffle(pool).slice(0,5);let r=0,firstTry=true,score=0,rewarded=false;
  function round(){
    if(r>=rounds.length){
      chrome('Well done!','太棒了','<div class="panel" style="margin:auto;width:70%"><div class="big-panda">'+PANDA_SVG+'</div><div style="font-size:7vh">🎉</div>'+
       '<div class="en" style="font-size:4vh;font-weight:800">You got '+score+' / '+rounds.length+'</div>'+
       '<div class="row"><button class="btn" id="againBtn">🔁 Play again 再玩一次</button>'+
       '<button class="btn grey" id="homeBtn">🏠 Home 首页</button></div></div>');
      if(!rewarded){rewarded=true;addStars(score);markPlan(planStep)}
      speak([clip('ui-welldone.mp3')]);
      $('#againBtn').onclick=()=>renderQuiz(kind);
      $('#homeBtn').onclick=()=>{navStack=[];render('home')};
      return;
    }
    const target=rounds[r];firstTry=true;
    /* Distractors: same (level-filtered) pool, never dual-correct with
       the target or with each other (pairwise distinct sound/picture). */
    const picked=[];
    for(const x of shuffle(pool.filter(x=>x!==target&&!dual(x,target)))){
      if(picked.length>=3)break;
      if(!picked.some(y=>dual(x,y)))picked.push(x);
    }
    const opts=shuffle([target].concat(picked));
    chrome('Game '+(r+1)+' / '+rounds.length,'游戏',
     '<div class="prompt">'+promptEn+' <span class="sub">'+promptZh+'</span>'+
     (kind==='charPicture'?'<div style="font-size:13vh;line-height:1.2">'+target.emoji+'</div>'+
       '<div class="en">'+esc(target.en)+'</div>':'')+
     '<div><button class="btn small alt" id="replayBtn">🔊 Hear again 再听一次</button></div></div>'+
     '<div class="options">'+opts.map((x,i)=>'<button class="card opt" data-i="'+i+'">'+optHtml(x)+'</button>').join('')+'</div>'+
     '<div class="feedback" id="fb"></div>');
    /* Press lock (v1.8): once correct, every option + replay locks, so
       repeat presses cannot score/record/advance twice, and a wrong
       press after a right one cannot flip feedback and strand the round. */
    let locked=false,advanced=false;
    $('#replayBtn').onclick=()=>{if(!locked)speakItem(target)};
    document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      if(locked||b.disabled)return;
      const x=opts[+b.dataset.i];
      if(x===target){locked=true;b.classList.add('right');
        document.querySelectorAll('.opt').forEach(o=>{o.disabled=true});
        record(target.key,firstTry);if(firstTry&&score<rounds.length)score++;
        $('#fb').textContent='✅ Yes! 对了！';
        speak([clip('ui-yes.mp3'),clip(target.clip)],()=>setTimeout(()=>{
          if(screen==='quiz'&&!advanced){advanced=true;r++;round()}},350));
      }else{b.classList.add('wrong');b.disabled=true;firstTry=false;
        $('#fb').textContent='💪 Try again! 再试试！';speak([clip('ui-tryagain.mp3')]);
        const els=focusables();if(els.length)setFocus(els.find(e=>e.classList.contains('opt'))||els[0])}
    });
    setTimeout(()=>speakItem(target),250);
  }
  round();
}

/* ---------- speaking ---------- */
function renderSpeaking(){
  chrome('Speaking','口语','<div class="scroll"><div class="grid menu-grid">'+
   DATA.scenes.map((s,i)=>menuCard('scene',String(i),s.emoji,s.titleEn,s.titleZh,s.lines.length+' phrases')).join('')+
   '</div></div>');
  bindMenu();
}
let recState='idle';
function renderScene(idx){
  const s=DATA.scenes[idx];let current=0;
  chrome(s.titleEn,s.titleZh,'<div class="scroll">'+
   s.lines.map((l,i)=>'<button class="line-row" data-i="'+i+'"><div class="zh">'+esc(l.zh)+'</div>'+
     (settings.pinyin?'<div class="py">'+esc(l.py)+'</div>':'')+
     '<div class="en">'+esc(l.en)+'</div></button>').join('')+
   '<div class="controls"><button class="btn pink" id="recBtn">🎤 Record me 录我的声音</button>'+
   '<button class="btn alt" id="playRecBtn">▶️ My voice 我的录音</button>'+
   '<button class="btn" id="playAllBtn">🔊 Play all 全部播放</button></div>'+
   '<p class="small-note" style="text-align:center">Tap a line to hear it, then record yourself and compare. 点句子听一听，再录下来对比。</p></div>');
  document.querySelectorAll('.line-row').forEach(b=>b.onclick=()=>{
    current=+b.dataset.i;speak([clip('scene-'+idx+'-'+current+'.mp3')])});
  $('#playAllBtn').onclick=()=>speak(s.lines.map((l,i)=>clip('scene-'+idx+'-'+i+'.mp3')),
    ()=>markPlan('speaking'));
  const recBtn=$('#recBtn');
  recBtn.onclick=()=>{
    if(recState==='recording'){stopRecording();return}
    startRecording(ok=>{if(ok){recState='recording';recBtn.textContent='⏹️ Stop 停止录音'}
      else toast('Microphone not available here · 这里没有麦克风')});
  };
  $('#playRecBtn').onclick=()=>playRecording();
  markPlan('speaking');
}
function startRecording(cb){
  const gen=screenGen;
  if(isNative()){
    window.__recStarted=()=>{if(gen!==screenGen){stopRecording(true);return}cb(true)};
    window.__recError=()=>{if(gen===screenGen)cb(false)};
    AndroidBridge.startRecord();return;
  }
  if(!navigator.mediaDevices||!window.MediaRecorder){cb(false);return}
  navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
    if(gen!==screenGen){stream.getTracks().forEach(t=>t.stop());return}
    const mr=new MediaRecorder(stream);const chunks=[];
    window._mr=mr;window._mrChunks=chunks;
    mr.ondataavailable=e=>chunks.push(e.data);
    mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());
      window._recUrl=URL.createObjectURL(new Blob(chunks,{type:mr.mimeType}))};
    mr.start();cb(true);
  }).catch(()=>cb(false));
}
function stopRecording(silent){
  const was=recState==='recording'||(window._mr&&window._mr.state==='recording');
  recState='idle';const b=$('#recBtn');if(b)b.textContent=b.dataset.label||'🎤 Record me 录我的声音';
  if(isNative()){window.__recStopped=silent?()=>{}:()=>toast('Saved! Now play your voice. 录好了，听听你的声音');
    if(was||!silent)AndroidBridge.stopRecord()}
  else if(window._mr){const mr=window._mr;window._mr=null;
    try{mr.stop()}catch(e){}
    if(!silent)toast('Saved! Now play your voice. 录好了')}
}
/* Recording never survives a screen change (v1.8): render() and dialog()
   both call this, so Back, tiles, auto-next, eye-rest and the parents
   gate all stop the microphone instead of recording the next screen. */
function stopRecordingIfActive(){
  if(recState==='recording'||(window._mr&&window._mr.state==='recording'))
    stopRecording(true);
}
function playRecording(){
  if(isNative()){speak([]);AndroidBridge.playRecording(settings.rate);return}
  if(window._recUrl){stopAudio();const a=new Audio(window._recUrl);window._audioEl=a;a.play().catch(()=>{})}
  else toast('Record yourself first · 先录音哦');
}

/* ---------- book finished: countdown to next book (v1.4) ---------- */
function openNextBook(next,gen){
  const token={gen:gen,cancelled:false,timer:null};
  nextCountdown=token;
  const el=$('#nextCountdown');
  if(el)el.innerHTML='⏭ Opening “'+esc(next.titleEn)+'”… 正在打开《'+esc(next.titleZh)+'》…';
  const fail=()=>{if(nextCountdown===token)nextCountdown=null;
    const e=$('#nextCountdown');
    if(e&&gen===screenGen)e.innerHTML='⚠️ Could not open the next book (offline?) — please choose. 下一本打开失败（可能没网），请你来选。'};
  try{
    const r=next.open(()=>token.cancelled||gen!==screenGen);
    if(r&&r.catch)r.catch(fail);
  }catch(e){fail()}
}
function startNextCountdown(next,gen){
  let remainMs=5000;
  const token={gen:gen,cancelled:false,timer:null};
  nextCountdown=token;
  const paint=()=>{const el=$('#nextCountdown');if(!el)return;
    const sec=Math.max(1,Math.ceil(remainMs/1000));
    el.innerHTML='⏭ Next book in <b>'+sec+'</b>… '+sec+' 秒后自动读下一本<br>“'+
      esc(next.titleEn)+'”《'+esc(next.titleZh)+'》'};
  paint();
  token.timer=setInterval(()=>{
    if(token.cancelled||gen!==screenGen||nextCountdown!==token){
      clearInterval(token.timer);return}
    remainMs-=250;
    if(remainMs<=0){clearInterval(token.timer);token.timer=null;
      openNextBook(next,gen);return}
    paint();
  },250);
}
function showBookFinished(opts){
  const gen=screenGen;stopAudio();
  const next=opts.next||null, autoOn=settings.autoNext!==false;
  chrome('The End','读完啦',
   '<div class="panel" style="margin:auto;width:78%">'+
   '<div class="big-panda">'+PANDA_SVG+'</div>'+
   '<div class="en" style="font-size:4vh;font-weight:800">🎉 You finished “'+
     esc(opts.titleEn)+'”<br>读完啦：《'+esc(opts.titleZh)+'》</div>'+
   '<div class="next-countdown" id="nextCountdown" aria-live="polite">'+
   (next?(autoOn?'':'⏭ Next book 下一本：“'+esc(next.titleEn)+'”《'+esc(next.titleZh)+'》'+
      '<br><span class="small-note">Auto-next is off (Parents area) 自动下一本已关闭（家长区可打开）</span>')
     :'🌈 That was the last book on this shelf! 这是这一排的最后一本啦！')+'</div>'+
   '<div class="row" style="justify-content:center">'+
   '<button class="btn" id="readAgainBtn">🔁 Read again 再读一遍</button>'+
   (next?'<button class="btn pink" id="nextNowBtn">⏭ Read next now 现在读下一本</button>':'')+
   '<button class="btn grey" id="chooseAnotherBtn">📚 Choose another 换一本</button></div>'+
   '<p class="small-note">Press any key or tap anywhere to stop the countdown. 按任意键或点任意处可取消倒计时。</p></div>',
   {focus:'#readAgainBtn'});
  const choose=fn=>()=>{clearNextCountdown();fn()};
  $('#readAgainBtn').onclick=choose(opts.readAgain);
  $('#chooseAnotherBtn').onclick=choose(()=>{navStack=[];render('books')});
  const nn=$('#nextNowBtn');
  if(nn)nn.onclick=choose(()=>openNextBook(next,gen));
  if(next&&autoOn)startNextCountdown(next,gen);
}

/* ---------- books ---------- */
function allMyBooks(){
  let native=[];
  if(isNative()){try{native=JSON.parse(AndroidBridge.listMyBooks())}catch(e){}}
  return native.map(b=>({...b,source:'native'})).concat(myBooksWeb.map(b=>({...b,source:'web'})));
}
function renderBooks(){
  const mine=allMyBooks();
  chrome('Stories','绘本','<div class="scroll">'+
   '<div class="section-head">📖 Built-in Stories 内置绘本 <span class="badge builtin">✅ In the app · works offline 已在 App 里 · 没网也能看</span></div>'+
   '<p class="section-note">These stories are already inside the app. 这些绘本已经在 App 里，不用下载。</p>'+
   '<div class="grid menu-grid section-builtin">'+
   DATA.books.map((b,i)=>menuCard('reader',String(i),b.emoji,b.titleEn,b.titleZh,b.pages.length+' pages')).join('')+
   '</div>'+
   '<div class="section-head">🌐 Online Stories 在线绘本 <span class="badge online">🌐 ONLINE 在线 · new without updating 不用更新就有新故事</span></div>'+
   '<p class="section-note">Tap a blue dashed card to download it once — after that it is saved on this device and works offline, narration included in the TV app (web narration may need internet). 点蓝色虚线卡片下载一次，之后保存在本机，没网也能看，电视版朗读一起下载（网页版朗读可能需要网络）。</p>'+
   '<div id="onlineStories"><p class="small-note">Loading… 加载中…</p></div>'+
   '<div class="section-head">📚 My Books 我的绘本 <span class="badge mine">📕 Imported by parents 家长导入</span></div>'+
   (mine.length?'<div class="grid menu-grid section-my">'+mine.map((b,i)=>
     '<button class="card menu-card" data-my="'+i+'"><div class="emoji">📕</div><div class="en">'+esc(cleanTitle(b.title))+
     '</div><div class="zh">'+b.pages.length+' pages 页</div></button>').join('')+'</div>'
    :'<p class="small-note">No imported books yet. Parents can import a PDF or photos in the Parents area.<br>还没有导入的书，家长可以在家长区导入 PDF 或照片。</p>')+
   '</div>');
  bindMenu();fillOnline('story','#onlineStories');
  document.querySelectorAll('[data-my]').forEach(b=>b.onclick=()=>go('myReader',mine[+b.dataset.my]));
}
function renderReader(bookIdx,opts){
  opts=opts||{};
  const gen=screenGen;const b=DATA.books[bookIdx];let page=0,auto=!!opts.auto,finished=false;
  function finish(){
    if(finished||gen!==screenGen)return;finished=true;markPlan('book');
    const nb=DATA.books[bookIdx+1];
    showBookFinished({titleEn:b.titleEn,titleZh:b.titleZh,
      next:nb?{titleEn:nb.titleEn,titleZh:nb.titleZh,
        open:()=>render('reader',{idx:bookIdx+1,auto:true})}:null,
      readAgain:()=>render('reader',{idx:bookIdx,auto:auto})});
  }
  function show(){
    finished=false;
    const p=b.pages[page];
    chrome(b.titleEn,b.titleZh,
     '<div class="reader"><div class="scene">'+p.emoji+'</div>'+
     '<div class="page-text scrollable" tabindex="0"><div class="zh">'+esc(p.zh)+'</div>'+
     (settings.pinyin?'<div class="py">'+esc(p.py)+'</div>':'')+
     '<div class="en">'+esc(p.en)+'</div>'+
     '<div class="small-note">Page '+(page+1)+' / '+b.pages.length+'</div></div></div>'+
     '<div class="controls"><button class="btn grey" id="prevBtn">⬅ Prev 上一页</button>'+
     '<button class="btn" id="readBtn">🔊 Read to me 读给我听</button>'+
     '<button class="btn alt" id="pyBtn">拼音 Pinyin: '+(settings.pinyin?'On 开':'Off 关')+'</button>'+
     '<button class="btn pink" id="autoBtn">🔁 Auto-turn 自动翻页: '+(auto?'On 开':'Off 关')+'</button>'+
     '<button class="btn grey" id="nextBtn">Next 下一页 ➡</button></div>',{focus:'#readBtn'});
    const read=()=>speak([clip('book-'+bookIdx+'-'+page+'.mp3')],()=>{
      if(gen!==screenGen)return;
      if(page<b.pages.length-1){
        if(auto)setTimeout(()=>{if(gen===screenGen){page++;show()}},700);
      }else finish()});
    $('#readBtn').onclick=read;
    $('#prevBtn').onclick=()=>{if(page>0){page--;show()}};
    $('#nextBtn').onclick=()=>{if(page<b.pages.length-1){page++;show()}
      else{suppressCancelOnce=true;finish()}};
    $('#pyBtn').onclick=()=>{settings.pinyin=!settings.pinyin;save('settings',settings);show()};
    $('#autoBtn').onclick=()=>{auto=!auto;show()};
    setTimeout(()=>{if(gen===screenGen)read()},300);
  }
  show();
}
function renderMyReader(arg){
  const book=(arg&&arg.book)?arg.book:arg;
  const gen=screenGen;let page=0,auto=!!(arg&&arg.auto),finished=false;
  function finish(){
    if(finished||gen!==screenGen)return;finished=true;markPlan('book');
    const mine=allMyBooks();
    const i=mine.findIndex(x=>x.id===book.id&&x.source===book.source);
    const nb=i>=0?mine[i+1]:null;
    showBookFinished({titleEn:cleanTitle(book.title),titleZh:cleanTitle(book.title),
      next:nb?{titleEn:cleanTitle(nb.title),titleZh:cleanTitle(nb.title),
        open:()=>render('myReader',{book:nb,auto:true})}:null,
      readAgain:()=>render('myReader',{book:book,auto:auto})});
  }
  function imgSrc(p){return book.source==='native'
    ?'https://littlepanda.local/mybooks/'+book.id+'/'+p.img:p.img}
  function show(){
    finished=false;
    const p=book.pages[page];
    chrome(cleanTitle(book.title),'我的绘本',
     '<div class="reader"><div class="scene"><img src="'+esc(imgSrc(p))+'" alt=""></div>'+
     '<div class="page-text scrollable" tabindex="0"><div class="zh" style="font-size:3.6vh">'+esc(p.text||'（这一页没有文字 No text on this page）')+'</div>'+
     '<div class="small-note">Page '+(page+1)+' / '+book.pages.length+'</div></div></div>'+
     '<div class="controls"><button class="btn grey" id="prevBtn">⬅ Prev 上一页</button>'+
     '<button class="btn" id="readBtn">🔊 Read to me 读给我听</button>'+
     '<button class="btn pink" id="autoBtn">🔁 Auto-turn 自动翻页: '+(auto?'On 开':'Off 关')+'</button>'+
     '<button class="btn grey" id="nextBtn">Next 下一页 ➡</button>'+
     '<button class="btn pink" id="delBookBtn">🗑 Delete 删除这本书</button></div>',{focus:'#readBtn'});
    $('#delBookBtn').onclick=()=>confirmDeleteBook(book,()=>{navStack=[];render('books')});
    const afterRead=()=>{if(gen!==screenGen)return;
      if(page<book.pages.length-1){
        if(auto)setTimeout(()=>{if(gen===screenGen){page++;show()}},700);
      }else finish()};
    const read=()=>{if(p.text)speak([sayZh(p.text)],afterRead);
      else if(auto)setTimeout(afterRead,600)};
    $('#readBtn').onclick=read;
    $('#prevBtn').onclick=()=>{if(page>0){page--;show()}};
    $('#nextBtn').onclick=()=>{if(page<book.pages.length-1){page++;show()}
      else{suppressCancelOnce=true;finish()}};
    $('#autoBtn').onclick=()=>{auto=!auto;show()};
    if(auto)setTimeout(()=>{if(gen===screenGen&&!finished)read()},300);
  }
  show();
}

/* ---------- songs & listening ---------- */
function renderSongs(){
  chrome('Songs & Rhymes','儿歌童谣','<div class="scroll">'+
   '<div class="section-head">🎵 Built-in Rhymes 内置儿歌 <span class="badge builtin">✅ In the app · works offline 已在 App 里 · 没网也能听</span></div>'+
   '<p class="section-note">These rhymes are already inside the app. 这些儿歌已经在 App 里，不用下载。</p>'+
   '<div class="grid menu-grid section-builtin">'+
   DATA.songs.map((s,i)=>menuCard('song',String(i),s.emoji,s.titleEn,s.titleZh,s.lines.length+' lines')).join('')+
   '</div>'+
   '<div class="section-head">🌐 Online Rhymes 在线童谣 <span class="badge online">🌐 ONLINE 在线 · new without updating 不用更新就有新童谣</span></div>'+
   '<p class="section-note">Tap a blue dashed card to download it once — after that it is saved on this device and works offline, narration included in the TV app (web narration may need internet). 点蓝色虚线卡片下载一次，之后保存在本机，没网也能听，电视版朗读一起下载（网页版朗读可能需要网络）。</p>'+
   '<div id="onlineRhymes"><p class="small-note">Loading… 加载中…</p></div></div>');
  bindMenu();fillOnline('rhyme','#onlineRhymes');
}
function renderSong(idx){
  const s=DATA.songs[idx];
  chrome(s.titleEn,s.titleZh,'<div class="scroll">'+
   s.lines.map((l,i)=>'<button class="line-row" data-i="'+i+'"><div class="zh">'+esc(l.zh)+'</div>'+
     (settings.pinyin?'<div class="py">'+esc(l.py)+'</div>':'')+
     '<div class="en">'+esc(l.en)+'</div></button>').join('')+
   '<div class="controls"><button class="btn" id="playAllBtn">🎵 Sing along 一起唱</button></div></div>');
  document.querySelectorAll('.line-row').forEach(b=>b.onclick=()=>
    speak([clip('song-'+idx+'-'+b.dataset.i+'.mp3')]));
  $('#playAllBtn').onclick=()=>speak(s.lines.map((l,i)=>clip('song-'+idx+'-'+i+'.mp3')),
    ()=>markPlan('listen'));
}
function listeningPlaylist(){
  const list=[];
  DATA.books.forEach((b,bi)=>b.pages.forEach((p,pi)=>list.push({label:b.titleZh+' · '+(pi+1),clip:'book-'+bi+'-'+pi+'.mp3'})));
  DATA.songs.forEach((s,si)=>s.lines.forEach((l,li)=>list.push({label:s.titleZh+' · '+(li+1),clip:'song-'+si+'-'+li+'.mp3'})));
  DATA.scenes.forEach((s,si)=>s.lines.forEach((l,li)=>list.push({label:s.titleZh+' · '+l.zh,clip:'scene-'+si+'-'+li+'.mp3'})));
  DATA.poems.forEach((pm,pi)=>pm.lines.forEach((l,li)=>list.push({label:'📜 '+pm.titleZh+' · '+pm.poet+' · '+(li+1),clip:'poem-'+pi+'-'+li+'.mp3'})));
  Object.values(load('onlineSaved',{})).forEach(d=>{
    (d.pages||d.lines||[]).forEach((l,i)=>list.push({label:d.titleZh+' · '+(i+1),text:l.zh}))});
  return list;
}
function renderListening(){
  const list=listeningPlaylist();let idx=0,playing=false,shuffleOn=false;
  chrome('Listening','熏听','<div class="panel" style="margin:auto;width:76%">'+
   '<div class="big-panda">'+PANDA_SVG+'</div><div style="font-size:6vh">🎧</div><div class="en" id="nowLabel" style="font-size:3.6vh;font-weight:800">Press play · 按播放</div>'+
   '<div class="row" style="justify-content:center">'+
   '<button class="btn grey" id="prevBtn">⏮ Prev</button>'+
   '<button class="btn" id="playBtn">▶️ Play 播放</button>'+
   '<button class="btn grey" id="nextBtn">⏭ Next</button>'+
   '<button class="btn alt" id="shuffleBtn">🔀 Shuffle 随机: Off</button>'+
   '<button class="btn pink" id="dimBtn">🌙 Dim screen 息屏听</button></div>'+
   '<p class="small-note">Stories, songs, phrases and Tang poems play one after another. 故事、儿歌、句子、唐诗连续播放，磨耳朵。</p></div>',
   {focus:'#playBtn'});
  function playAt(i){
    idx=(i+list.length)%list.length;playing=true;
    $('#playBtn').textContent='⏸ Pause 暂停';
    $('#nowLabel').textContent=list[idx].label;
    speak([list[idx].clip?clip(list[idx].clip):sayZh(list[idx].text)],()=>{markPlan('listen');
      if(playing)playAt(shuffleOn?Math.floor(Math.random()*list.length):idx+1)});
  }
  $('#playBtn').onclick=()=>{if(playing){playing=false;stopAudio();$('#playBtn').textContent='▶️ Play 播放'}
    else playAt(idx)};
  $('#nextBtn').onclick=()=>playAt(idx+1);
  $('#prevBtn').onclick=()=>playAt(idx-1);
  $('#shuffleBtn').onclick=e=>{shuffleOn=!shuffleOn;e.target.textContent='🔀 Shuffle 随机: '+(shuffleOn?'On 开':'Off 关')};
  $('#dimBtn').onclick=()=>{
    overlayOpen=true;
    $('#overlay').innerHTML='<div class="overlay dim"><button class="btn grey" id="wakeBtn">🌙 Tap / OK to wake 点亮屏幕</button></div>';
    $('#wakeBtn').onclick=closeDialog;focusFirst('#wakeBtn');
  };
}


/* ---------- online content catalog + dual-source race (v1.7) ----------
   GitHub is often unreachable in China, so the repo is mirrored on
   Gitee (sddxac/little-panda-chinese, master). Update check and the
   online catalog race GitHub vs Gitee simultaneously: fastest valid
   response wins, one side failing/invalid just waits for the other,
   an error is shown only when both fail. The APK then downloads from
   the winning source first, falling back to the other mirror.
   Gitee raw sends no CORS header, so in the TV app JSON is fetched
   through the native bridge (host-whitelisted, redirects re-checked)
   like Kids Learning Park; the web version uses fetch() (GitHub raw
   allows CORS, Gitee simply loses the race there). */
const ONLINE_BASE='https://raw.githubusercontent.com/sddxac/little-panda-chinese/main/';
const ONLINE_BASE_GITEE='https://gitee.com/sddxac/little-panda-chinese/raw/master/';
const UPDATE_URL=ONLINE_BASE+'releases/version.json';
const UPDATE_URL_GITEE=ONLINE_BASE_GITEE+'releases/version.json';
const DOWNLOAD_URL='https://github.com/sddxac/little-panda-chinese/releases/latest/download/little-panda-chinese.apk';
const UPDATE_APK_URL_PREFIX='https://github.com/sddxac/little-panda-chinese/releases/download/';
const UPDATE_APK_URL_PREFIX_GITEE='https://gitee.com/sddxac/little-panda-chinese/releases/download/';
async function fetchJsonTimeout(url,ms){
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const t=ctl?setTimeout(()=>ctl.abort(),ms||8000):null;
  try{const r=await fetch(url,{cache:'no-store',signal:ctl?ctl.signal:undefined});
    if(!r.ok)throw new Error(r.status);return await r.json()}
  finally{if(t)clearTimeout(t)}
}
let nativeCbSeq=0;const nativeCbMap={};
window.__nativeCb=function(id,payload){
  const fn=nativeCbMap[id];delete nativeCbMap[id];if(fn)fn(payload)};
function nativeFetchJson(url,ms){
  if(isNative()&&AndroidBridge.fetchText){
    return new Promise((resolve,reject)=>{
      const id='cb'+(++nativeCbSeq);
      const t=setTimeout(()=>{if(nativeCbMap[id]){delete nativeCbMap[id];
        reject(new Error('timeout'))}},ms||15000);
      nativeCbMap[id]=payload=>{clearTimeout(t);
        try{const j=JSON.parse(payload);
          if(j&&j.error&&Object.keys(j).length===1)reject(new Error(j.error));
          else resolve(j)}
        catch(e){reject(e)}};
      try{AndroidBridge.fetchText(url,id)}catch(e){clearTimeout(t);reject(e)}
    });
  }
  return fetchJsonTimeout(url,ms);
}
/* Race [{url,source}] simultaneously; fastest response passing
   validate() wins; rejects only when every source fails/invalid. */
function raceJson(sources,validate,ms){
  return new Promise((resolve,reject)=>{
    let settled=false,failed=0;
    const fail=()=>{if(!settled&&++failed>=sources.length)
      reject(new Error('all sources failed'))};
    sources.forEach(({url,source})=>{
      nativeFetchJson(url,ms).then(data=>{
        if(settled)return;
        if(validate&&!validate(data)){fail();return}
        settled=true;resolve({data:data,source:source});
      }).catch(fail);
    });
  });
}
function fetchOnlineJson(path,ms,validate){
  return raceJson([{url:ONLINE_BASE+path,source:'github'},
                   {url:ONLINE_BASE_GITEE+path,source:'gitee'}],validate,ms);
}
/* Only this repo's release-download prefixes are trusted for APKs. */
function validApkUrl(url,prefix){
  return typeof url==='string'&&url.indexOf(prefix)===0&&
    /^[A-Za-z0-9._\/-]+\.apk$/.test(url.slice(prefix.length));
}
function updateApkUrl(remote,source){
  if(source==='gitee'&&remote&&validApkUrl(remote.apkUrlGitee,UPDATE_APK_URL_PREFIX_GITEE))
    return remote.apkUrlGitee;
  if(remote&&validApkUrl(remote.apkUrl,UPDATE_APK_URL_PREFIX))
    return remote.apkUrl;
  if(remote&&validApkUrl(remote.apkUrlGitee,UPDATE_APK_URL_PREFIX_GITEE))
    return remote.apkUrlGitee;
  return DOWNLOAD_URL;
}
/* Ordered download candidates: winning source first, other as fallback. */
function updateApkUrls(remote,source){
  const urls=[updateApkUrl(remote,source)];
  const other=updateApkUrl(remote,source==='gitee'?'github':'gitee');
  if(other&&urls.indexOf(other)<0)urls.push(other);
  return urls;
}
function onlineSaved(){return load('onlineSaved',{})}
const ONLINE_CATS=[['all','🌈 All 全部'],['animals','🐼 Animals 动物'],['daily','🏠 Daily 日常'],['festival','🧧 Festival 节日'],['nature','🌿 Nature 自然'],['family','👨‍👩‍👧 Family 家庭']];
const onlineState={story:{cat:'all',q:'',sortNew:false,seed:0},rhyme:{cat:'all',q:'',sortNew:false,seed:0},poem:{cat:'all',q:'',sortNew:false,seed:0}};
function normSearch(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\u4e00-\u9fff]+/g,'')}
async function fillOnline(type,sel){
  const box=$(sel);if(!box)return;
  const st=onlineState[type];
  const renderItems=(items,note)=>{
    if(!$(sel))return;
    const saved=onlineSaved();
    let list=items.filter(x=>x.type===type);
    const total=list.length;
    if(st.cat!=='all')list=list.filter(x=>(x.category||'daily')===st.cat);
    if(st.q){const q=normSearch(st.q);list=list.filter(x=>normSearch([x.titleEn,x.titleZh,x.titlePinyin,x.poet,x.poetEn,x.poetPy,(x.tags||[]).join(' ')].join(' ')).includes(q))}
    if(st.sortNew)list=list.slice().sort((a,b)=>String(b.added||'').localeCompare(String(a.added||'')));
    if(st.seed){list=list.slice();let seed=st.seed;
      for(let i=list.length-1;i>0;i--){seed=(seed*9301+49297)%233280;const j=Math.floor(seed/233280*(i+1));[list[i],list[j]]=[list[j],list[i]]}}
    const cats=ONLINE_CATS.filter(([c])=>c==='all'||items.some(x=>x.type===type&&(x.category||'daily')===c));
    $(sel).innerHTML=
      '<div class="lib-tools"><input class="lib-search" data-lib-search="'+type+'" type="search" placeholder="🔍 Search title / poet / 拼音 / 中文…" value="'+esc(st.q)+'" aria-label="Search online library 搜索在线书库">'+
      '<button class="btn small alt" data-lib-shuffle="'+type+'">🔀 换一批 Shuffle</button>'+
      '<button class="btn small '+(st.sortNew?'':'grey')+'" data-lib-sort="'+type+'">🆕 Newest 最新'+(st.sortNew?' ✓':'')+'</button></div>'+
      '<div class="lib-chips">'+cats.map(([c,label])=>'<button class="chip'+(st.cat===c?' on':'')+'" data-lib-cat="'+c+'">'+label+'</button>').join('')+'</div>'+
      '<p class="small-note">'+list.length+' / '+total+' '+(type==='story'?'stories 本绘本':type==='poem'?'poems 首唐诗':'rhymes 首童谣')+' · Pick any you like — only the one you tap downloads. 想下哪本点哪本，只下载选中的。</p>'+
      (list.length?'<div class="grid menu-grid">'+list.map(x=>
        '<button class="card menu-card" data-online="'+esc(x.id)+'"><div class="emoji">'+esc(x.emoji||'📖')+
        '</div><div class="en">'+esc(x.titleEn)+'</div><div class="zh">'+esc(x.titleZh)+
        (x.poet?' · 唐 · '+esc(x.poet):'')+
        (x.level?' · Level '+esc(x.level)+' 第'+esc(x.level)+'级':'')+'</div>'+
        '<div class="online-pill">🌐 ONLINE 在线 · '+
        (saved[x.id]?'✅ Saved 已保存':'⬇️ Tap to download 点开下载')+'</div></button>').join('')+'</div>'
        :'<p class="small-note">Nothing matches — try another search or category. 没有找到，换个词或分类试试。</p>')+
      (note?'<p class="small-note">'+esc(note)+'</p>':'');
    const rerender=()=>renderItems(items,note);
    document.querySelectorAll(sel+' [data-lib-cat]').forEach(b=>b.onclick=()=>{st.cat=b.dataset.libCat;rerender()});
    const sh=$(sel+' [data-lib-shuffle]');if(sh)sh.onclick=()=>{st.seed=(st.seed||1)+7;rerender()};
    const so=$(sel+' [data-lib-sort]');if(so)so.onclick=()=>{st.sortNew=!st.sortNew;rerender()};
    const inp=$(sel+' [data-lib-search]');
    if(inp)inp.oninput=()=>{st.q=inp.value;const pos=inp.selectionStart;rerender();
      const n=$(sel+' [data-lib-search]');if(n){setFocus(n);try{n.setSelectionRange(pos,pos)}catch(e){}}};
    document.querySelectorAll(sel+' [data-online]').forEach(b=>b.onclick=()=>{
      const item=list.find(x=>x.id===b.dataset.online);
      openOnlineItem(item,list.map(x=>({id:x.id,type:x.type,titleEn:x.titleEn,
        titleZh:x.titleZh,emoji:x.emoji,url:x.url,audio:x.audio})))});
  };
  const cached=load('onlineCatalog',null);
  if(cached&&cached.items)renderItems(cached.items,'');
  try{
    const got=await fetchOnlineJson('content/catalog.json',8000,
      c=>c&&Array.isArray(c.items));
    save('onlineCatalog',got.data);
    const savedNow=onlineSaved();
    got.data.items.forEach(x=>{if(savedNow[x.id])
      mergeOnlineAudio(savedNow[x.id],x.audio)});
    renderItems(got.data.items,'')
  }catch(e){
    const saved=onlineSaved();
    const savedItems=Object.values(saved).filter(d=>d.type===type)
      .map(d=>({id:d.id,type:d.type,titleEn:d.titleEn,titleZh:d.titleZh,emoji:d.emoji}));
    if(cached&&cached.items)renderItems(cached.items,'Offline — showing saved list · 没网，显示已保存列表');
    else if(savedItems.length)renderItems(savedItems,'Offline — saved on this device · 没网，显示本机已保存');
    else if($(sel))$(sel).innerHTML='<p class="small-note">Could not load online content (offline?). Built-in stories still work!<br>在线内容加载失败（没网？），内置绘本照常看。</p>';
  }
}
/* Online narration offline (v1.8 TTS cache; v1.9 Azure child voice):
   downloading a story/rhyme/poem also downloads its narration, so
   "saved" really means readable AND listenable offline. Each catalog
   item lists deterministic content/audio/<id>-<n>.mp3 paths (poems:
   -title first, then lines); narration is fetched by racing GitHub
   raw vs Gitee raw (fastest valid MP3 wins) and cached in persistent
   storage (TV app files/online-audio; web Cache Storage). A missing/
   failed clip falls back to the online TTS endpoint (cached the v1.8
   way), so future items without audio still narrate. Reading a saved
   item plays the cached clip; an uncached clip races the mirrors at
   play time, then falls back to TTS. Stops caching at the first total
   failure so an offline tap cannot hang line by line. */
const ONLINE_AUDIO_CACHE='lpc-online-audio-v1';
function validOnlineAudioPath(path){
  return typeof path==='string'&&
    /^content\/audio\/[a-z0-9-]+\.mp3$/.test(path);
}
/* [{path|null,text}] in play order: poem title, then pages/lines.
   path is null when the item lists no (valid) audio -> TTS fallback. */
function onlineNarrationItems(doc){
  const parts=(doc.pages||doc.lines||[]).map(x=>x.zh).filter(Boolean);
  const texts=parts.slice();
  if(doc.type==='poem'&&doc.titleZh)
    texts.unshift(doc.titleZh.replace(/·.*$/,'')+'，唐，'+
      String(doc.poet||'').replace(/（.*）$/,'')+'。');
  const audio=Array.isArray(doc.audio)?doc.audio:[];
  return texts.map((text,i)=>({
    path:validOnlineAudioPath(audio[i])?audio[i]:null,text:text}));
}
function onlineNarrationTexts(doc){
  return Array.from(new Set(onlineNarrationItems(doc).map(x=>x.text)));
}
/* Playback item for narration slot i (reader page / rhyme line /
   poem title=0, lines=1..). No audio path -> plain TTS item. */
function onlineAudioItem(doc,i,text){
  const path=doc&&Array.isArray(doc.audio)?doc.audio[i]:null;
  return validOnlineAudioPath(path)
    ?{onlineAudio:path,text:text,lang:'zh'}:sayZh(text);
}
/* Race GitHub raw vs Gitee raw for one MP3; fastest valid blob wins,
   rejects only when both fail/invalid. (Web: Gitee sends no CORS
   header so it normally loses there; the TV app races natively.) */
function raceOnlineAudioBlob(path){
  return new Promise((resolve,reject)=>{
    let settled=false,failed=0;
    const sources=[ONLINE_BASE+path,ONLINE_BASE_GITEE+path];
    const fail=()=>{if(!settled&&++failed>=sources.length)
      reject(new Error('audio sources failed'))};
    sources.forEach(url=>{
      const ctl=(typeof AbortController!=='undefined')
        ?new AbortController():null;
      const t=ctl?setTimeout(()=>ctl.abort(),15000):null;
      fetch(url,{cache:'no-store',signal:ctl?ctl.signal:undefined})
        .then(r=>{if(!r.ok)throw new Error(r.status);return r.blob()})
        .then(b=>{if(t)clearTimeout(t);
          if(settled)return;
          if(!b||b.size<500){fail();return}
          settled=true;resolve(b)})
        .catch(()=>{if(t)clearTimeout(t);fail()});
    });
  });
}
async function cacheOnlineAudioPath(path){
  if(!(window.caches&&caches.open))return false;
  const c=await caches.open(ONLINE_AUDIO_CACHE);
  const key=ONLINE_BASE+path;
  if(await c.match(key))return true;
  const blob=await raceOnlineAudioBlob(path);
  await c.put(key,new Response(blob,
    {headers:{'Content-Type':'audio/mpeg'}}));
  return true;
}
function playOnlineAudioWeb(item,cb){
  const gen=audioGen;
  const playBlob=b=>{
    if(gen!==audioGen){cb(false);return}
    const a=new Audio(URL.createObjectURL(b));window._audioEl=a;
    a.playbackRate=settings.rate;
    a.onended=()=>cb(true);a.onerror=()=>cb(false);
    a.play().catch(()=>cb(false))};
  const fallback=()=>{if(gen===audioGen)playTtsWeb(item,cb)};
  (async()=>{
    try{
      if(window.caches&&caches.open){
        const c=await caches.open(ONLINE_AUDIO_CACHE);
        const hit=await c.match(ONLINE_BASE+item.onlineAudio);
        if(hit){playBlob(await hit.blob());return}
      }
      const blob=await raceOnlineAudioBlob(item.onlineAudio);
      try{await cacheOnlineAudioPath(item.onlineAudio)}catch(e){}
      playBlob(blob);
    }catch(e){fallback()}
  })();
}
function nativeCacheTts(text){
  return new Promise(resolve=>{
    const id='cb'+(++nativeCbSeq);
    const t=setTimeout(()=>{if(nativeCbMap[id]){delete nativeCbMap[id];resolve(false)}},20000);
    nativeCbMap[id]=payload=>{clearTimeout(t);
      try{resolve(!!JSON.parse(payload).ok)}catch(e){resolve(false)}};
    try{AndroidBridge.cacheTts(text,'zh',id)}catch(e){clearTimeout(t);resolve(false)}
  });
}
function nativeCacheOnlineAudio(path){
  return new Promise(resolve=>{
    const id='cb'+(++nativeCbSeq);
    const t=setTimeout(()=>{if(nativeCbMap[id]){delete nativeCbMap[id];resolve(false)}},30000);
    nativeCbMap[id]=payload=>{clearTimeout(t);
      try{resolve(!!JSON.parse(payload).ok)}catch(e){resolve(false)}};
    try{AndroidBridge.cacheOnlineAudio(path,id)}
    catch(e){clearTimeout(t);resolve(false)}
  });
}
async function cacheOnlineNarration(doc){
  const items=onlineNarrationItems(doc);let ok=0;
  for(const it of items){
    let done=false;
    if(it.path){
      try{
        if(isNative()&&AndroidBridge.cacheOnlineAudio)
          done=await nativeCacheOnlineAudio(it.path);
        else if(!isNative())done=await cacheOnlineAudioPath(it.path);
      }catch(e){done=false}
    }
    if(!done){ /* missing/failed clip -> online TTS fallback, cached */
      try{
        if(isNative()&&AndroidBridge.cacheTts)
          done=await nativeCacheTts(it.text);
        else if(window.caches&&caches.open){
          const c=await caches.open(TTS_CACHE);
          if(await c.match(ttsUrl(it.text,'zh')))done=true;
          else{await c.add(ttsUrl(it.text,'zh'));done=true}
        }
      }catch(e){done=false}
    }
    if(!done)break;
    ok++;
  }
  if(items.length&&ok===items.length){
    const all=onlineSaved();
    if(all[doc.id]){all[doc.id].narrationCached=true;save('onlineSaved',all)}
    doc.narrationCached=true;
  }
  return ok;
}
function narrationNote(doc){
  return doc&&doc.narrationCached
    ?'saved with narration · works offline 已保存（含朗读）· 没网也能听'
    :'saved on this device · narration may need internet 已保存在本机 · 朗读可能需要网络';
}
/* Merge catalog audio paths into a previously saved doc (pre-v1.9
   saves have none) and re-cache so it upgrades to the child voice. */
function mergeOnlineAudio(doc,audio){
  if(!doc||!Array.isArray(audio)||!audio.length)return false;
  if(JSON.stringify(doc.audio||[])===JSON.stringify(audio))return false;
  doc.audio=audio.slice();doc.narrationCached=false;
  const all=onlineSaved();
  if(all[doc.id]){all[doc.id]=doc;save('onlineSaved',all)}
  return true;
}
async function openOnlineItem(item,listMeta){
  if(!item)return;
  const saved=onlineSaved();
  if(saved[item.id]){
    const doc=saved[item.id];
    mergeOnlineAudio(doc,item.audio);
    /* Open first, cache narration in the background (after the first
       page starts reading) so opening never waits on the TTS endpoint. */
    if(!doc.narrationCached)setTimeout(()=>cacheOnlineNarration(doc),1000);
    if(item.type==='story')go('onlineReader',{doc:doc,list:listMeta});
    else if(item.type==='poem')go('onlinePoem',doc);
    else go('onlineRhyme',doc);
    return}
  if(!/^content\/(stories|rhymes|poems)\/[a-z0-9-]+\.json$/.test(item.url||'')){
    toast('Bad content link · 内容链接不对');return}
  toast('Downloading… 下载中…');
  try{
    const doc=(await fetchOnlineJson(item.url,10000,
      d=>d&&d.id===item.id&&(d.pages||d.lines))).data;
    if(!doc.audio&&item.audio)doc.audio=item.audio;
    const all=onlineSaved();all[doc.id]=doc;save('onlineSaved',all);
    toast('Saved ✅ 已保存 · downloading narration for offline listening 正在下载朗读…');
    setTimeout(()=>cacheOnlineNarration(doc).then(cached=>{
      if(cached)toast('Narration saved ✅ 朗读已保存，没网也能听')}),1000);
    if(doc.type==='story')go('onlineReader',{doc:doc,list:listMeta});
    else if(doc.type==='poem')go('onlinePoem',doc);
    else go('onlineRhyme',doc);
  }catch(e){toast('Download failed (offline?) 下载失败，可能没网')}
}
async function openOnlineDoc(meta,list,isCancelled){
  const saved=onlineSaved();
  if(saved[meta.id]){
    const doc=saved[meta.id];
    if(mergeOnlineAudio(doc,meta.audio))
      setTimeout(()=>cacheOnlineNarration(doc),1000);
    if(!isCancelled())render('onlineReader',{doc:doc,list:list,auto:true});
    return}
  if(!/^content\/(stories|rhymes|poems)\/[a-z0-9-]+\.json$/.test(meta.url||''))
    throw new Error('bad url');
  const doc=(await fetchOnlineJson(meta.url,10000,
    d=>d&&d.id===meta.id&&d.pages)).data;
  if(!doc.audio&&meta.audio)doc.audio=meta.audio;
  const all=onlineSaved();all[doc.id]=doc;save('onlineSaved',all);
  if(!isCancelled()){render('onlineReader',{doc:doc,list:list,auto:true});
    setTimeout(()=>cacheOnlineNarration(doc),1000)}
}
function renderOnlineReader(arg){
  const b=(arg&&arg.doc)?arg.doc:arg;
  const listMeta=(arg&&arg.list)||null;
  const gen=screenGen;let page=0,auto=!!(arg&&arg.auto),finished=false;
  function finish(){
    if(finished||gen!==screenGen)return;finished=true;markPlan('book');
    let list=listMeta;
    if(!list||!list.length){
      const cat=load('onlineCatalog',null);
      list=(cat&&cat.items?cat.items.filter(x=>x.type==='story')
        :Object.values(onlineSaved()).filter(d=>d.type==='story'))
        .map(x=>({id:x.id,type:'story',titleEn:x.titleEn,titleZh:x.titleZh,
          emoji:x.emoji,url:x.url,audio:x.audio}));
    }
    const i=list.findIndex(x=>x.id===b.id);
    const meta=i>=0?list[i+1]||null:null;
    showBookFinished({titleEn:b.titleEn,titleZh:b.titleZh,
      next:meta?{titleEn:meta.titleEn,titleZh:meta.titleZh,
        open:isCancelled=>openOnlineDoc(meta,list,isCancelled)}:null,
      readAgain:()=>render('onlineReader',{doc:b,list:listMeta,auto:auto})});
  }
  function show(){
    finished=false;
    const p=b.pages[page];
    chrome(b.titleEn,b.titleZh,
     '<div class="reader"><div class="scene">'+esc(p.emoji||b.emoji||'📖')+'</div>'+
     '<div class="page-text scrollable" tabindex="0"><div class="zh">'+esc(p.zh)+'</div>'+
     (settings.pinyin&&p.py?'<div class="py">'+esc(p.py)+'</div>':'')+
     '<div class="en">'+esc(p.en||'')+'</div>'+
     '<div class="small-note">🌐 Online story · '+narrationNote(b)+' · Page '+(page+1)+' / '+b.pages.length+'</div></div></div>'+
     '<div class="controls"><button class="btn grey" id="prevBtn">⬅ Prev 上一页</button>'+
     '<button class="btn" id="readBtn">🔊 Read to me 读给我听</button>'+
     '<button class="btn alt" id="pyBtn">拼音 Pinyin: '+(settings.pinyin?'On 开':'Off 关')+'</button>'+
     '<button class="btn pink" id="autoBtn">🔁 Auto-turn 自动翻页: '+(auto?'On 开':'Off 关')+'</button>'+
     '<button class="btn grey" id="nextBtn">Next 下一页 ➡</button></div>',{focus:'#readBtn'});
    const read=()=>speak([onlineAudioItem(b,page,p.zh)],()=>{
      if(gen!==screenGen)return;
      if(page<b.pages.length-1){
        if(auto)setTimeout(()=>{if(gen===screenGen){page++;show()}},700);
      }else finish()});
    $('#readBtn').onclick=read;
    $('#prevBtn').onclick=()=>{if(page>0){page--;show()}};
    $('#nextBtn').onclick=()=>{if(page<b.pages.length-1){page++;show()}
      else{suppressCancelOnce=true;finish()}};
    $('#pyBtn').onclick=()=>{settings.pinyin=!settings.pinyin;save('settings',settings);show()};
    $('#autoBtn').onclick=()=>{auto=!auto;show()};
    setTimeout(()=>{if(gen===screenGen)read()},300);
  }
  show();
}
function renderOnlineRhyme(s){
  chrome(s.titleEn,s.titleZh,'<div class="scroll">'+
   s.lines.map((l,i)=>'<button class="line-row" data-i="'+i+'"><div class="zh">'+esc(l.zh)+'</div>'+
     (settings.pinyin&&l.py?'<div class="py">'+esc(l.py)+'</div>':'')+
     '<div class="en">'+esc(l.en||'')+'</div></button>').join('')+
   '<div class="controls"><button class="btn" id="playAllBtn">🎵 Sing along 一起唱</button></div>'+
   '<p class="small-note" style="text-align:center">🌐 Online rhyme · '+narrationNote(s)+'</p></div>');
  document.querySelectorAll('.line-row').forEach(b=>b.onclick=()=>
    speak([onlineAudioItem(s,+b.dataset.i,s.lines[+b.dataset.i].zh)]));
  $('#playAllBtn').onclick=()=>speak(s.lines.map((l,i)=>onlineAudioItem(s,i,l.zh)),()=>markPlan('listen'));
}


/* ---------- Tang poetry 唐诗朗读 (v1.5) ---------- */
let poemQuery='';
function poemMatches(pm,q){
  if(!q)return true;
  const hay=normSearch([pm.titleZh,pm.titleEn,pm.poet,pm.poetEn,pm.poetPy,
    pm.lines.map(l=>l.py).join(' ')].join(' '));
  return hay.includes(normSearch(q));
}
function renderPoems(){
  const list=DATA.poems.map((pm,i)=>({pm:pm,i:i})).filter(x=>poemMatches(x.pm,poemQuery));
  chrome('Tang Poems','唐诗朗读','<div class="scroll">'+
   '<div class="section-head">📜 Built-in Tang Poems 内置唐诗 <span class="badge builtin">✅ '+DATA.poems.length+' poems · works offline '+DATA.poems.length+' 首 · 没网也能听</span></div>'+
   '<p class="section-note">Famous Tang-dynasty poems with pinyin and English meaning. Tap a poem to hear it, then record yourself reciting. 唐诗带拼音和英文意思，点开听朗读，再录下自己背。</p>'+
   '<div class="lib-tools"><input class="lib-search" id="poemSearch" type="search" placeholder="🔍 Search title / poet / 拼音 / 中文… 搜诗名或诗人，如 李白 / libai" value="'+esc(poemQuery)+'" aria-label="Search Tang poems 搜索唐诗">'+
   '<span class="small-note">'+list.length+' / '+DATA.poems.length+' poems 首</span></div>'+
   (list.length?'<div class="grid menu-grid section-builtin">'+list.map(x=>
     menuCard('poem',String(x.i),x.pm.emoji,x.pm.titleZh+' · 唐 · '+x.pm.poet,x.pm.titleEn,x.pm.poetPy)).join('')+'</div>'
    :'<p class="small-note">No poem matches — try 李白, libai or 静夜思. 没有找到，换个词试试。</p>')+
   '<div class="section-head">🌐 Online Tang Poems 在线唐诗 <span class="badge online">🌐 ONLINE 在线 · more poems without updating 不用更新就有新唐诗</span></div>'+
   '<p class="section-note">Tap a blue dashed card to download it once — after that it is saved on this device and works offline, narration included in the TV app (web narration may need internet). 点蓝色虚线卡片下载一次，之后保存在本机，没网也能听，电视版朗读一起下载（网页版朗读可能需要网络）。</p>'+
   '<div id="onlinePoems"><p class="small-note">Loading… 加载中…</p></div></div>');
  bindMenu();fillOnline('poem','#onlinePoems');
  const inp=$('#poemSearch');
  if(inp)inp.oninput=()=>{poemQuery=inp.value;const pos=inp.selectionStart;
    const gen=screenGen;renderPoems();
    if(gen===screenGen){const n=$('#poemSearch');if(n){setFocus(n);
      try{n.setSelectionRange(pos,pos)}catch(e){}}}};
}
function renderPoemDetail(pm,opts){
  stopRecordingIfActive();
  opts=opts||{};const gen=screenGen;let reciting=false;
  chrome(pm.titleZh,'唐 · '+pm.poet,'<div class="scroll">'+
   '<div class="panel" style="flex:none;margin-bottom:1.6vh">'+
   '<div style="font-size:7vh">'+esc(pm.emoji||'📜')+'</div>'+
   '<div class="en" style="font-size:4.4vh;font-weight:800">'+esc(pm.titleZh)+' · 唐 · '+esc(pm.poet)+'</div>'+
   '<div class="py" style="font-size:3vh">'+esc(pm.poetPy||'')+'</div>'+
   '<div class="en">'+esc(pm.titleEn)+' — '+esc(pm.poetEn)+'</div>'+
   '<div class="hint">'+esc(pm.meaningEn||'')+'<br>'+esc(pm.meaningZh||'')+'</div>'+
   (opts.online?'<div class="small-note">🌐 Online poem · '+narrationNote(pm)+'</div>':'')+
   '</div>'+
   pm.lines.map((l,i)=>'<button class="line-row" data-i="'+i+'"><div class="zh">'+esc(l.zh)+'</div>'+
     (settings.pinyin&&l.py?'<div class="py">'+esc(l.py)+'</div>':'')+
     '<div class="en">'+esc(l.en||'')+'</div></button>').join('')+
   '<div class="controls"><button class="btn" id="reciteBtn">🔊 Recite 朗读全诗</button>'+
   '<button class="btn pink" id="recBtn" data-label="🎤 Record me 跟读录音">🎤 Record me 跟读录音</button>'+
   '<button class="btn alt" id="playRecBtn">▶️ My voice 我的录音</button>'+
   '<button class="btn grey" id="pyBtn">拼音 Pinyin: '+(settings.pinyin?'On 开':'Off 关')+'</button></div>'+
   '<p class="small-note" style="text-align:center">Tap a line to hear it. Listen to the whole poem, then record yourself and compare. 点句子听一句；听完全诗，再录下自己跟读对比。</p></div>',
   {focus:'#reciteBtn'});
  const lineItem=i=>opts.clipPrefix?clip(opts.clipPrefix+i+'.mp3'):onlineAudioItem(pm,i+1,pm.lines[i].zh);
  document.querySelectorAll('.line-row').forEach(b=>b.onclick=()=>{
    reciting=false;speak([lineItem(+b.dataset.i)])});
  function recite(){
    if(reciting){reciting=false;stopAudio();
      $('#reciteBtn').textContent='🔊 Recite 朗读全诗';return}
    reciting=true;$('#reciteBtn').textContent='⏹️ Stop 停止朗读';
    const items=[opts.clipPrefix?clip(opts.clipPrefix+'title.mp3')
      :onlineAudioItem(pm,0,pm.titleZh.replace(/·.*$/,'')+'，唐，'+pm.poet.replace(/（.*）$/,'')+'。')]
      .concat(pm.lines.map((l,i)=>lineItem(i)));
    let i=0;
    (function next(){
      if(!reciting||gen!==screenGen)return;
      document.querySelectorAll('.line-row').forEach((el,j)=>
        el.classList.toggle('reciting',j===i-1));
      if(i>=items.length){reciting=false;
        document.querySelectorAll('.line-row').forEach(el=>el.classList.remove('reciting'));
        const b=$('#reciteBtn');if(b)b.textContent='🔊 Recite 朗读全诗';
        addStars(1);markPlan('listen');
        toast('Well recited! +1 ⭐ 朗读完成！');return}
      const it=items[i++];
      speak([it],()=>{if(reciting&&gen===screenGen)setTimeout(next,250)});
    })();
  }
  $('#reciteBtn').onclick=recite;
  const recBtn=$('#recBtn');
  recBtn.onclick=()=>{
    if(recState==='recording'){stopRecording();return}
    reciting=false;stopAudio();
    startRecording(ok=>{if(ok){recState='recording';recBtn.textContent='⏹️ Stop 停止录音'}
      else toast('Microphone not available here · 这里没有麦克风')});
  };
  $('#playRecBtn').onclick=()=>playRecording();
  $('#pyBtn').onclick=()=>{settings.pinyin=!settings.pinyin;save('settings',settings);
    renderPoemDetail(pm,opts)};
}
function renderPoem(idx){
  const pm=DATA.poems[idx];if(!pm){renderPoems();return}
  renderPoemDetail(pm,{clipPrefix:'poem-'+idx+'-'});
}
function renderOnlinePoem(doc){
  if(!doc||!doc.lines){renderPoems();return}
  renderPoemDetail(doc,{online:true});
}

/* ---------- weak words ---------- */
function weakItems(){
  const all=[];
  pyItems('initials').concat(pyItems('finals')).concat(pyItems('blends')).forEach(x=>
    all.push({key:x.key,label:x.show+' · '+(x.say||''),clip:x.clip}));
  charItems().forEach(x=>all.push({key:x.key,label:x.c+' '+x.py+' · '+x.en,clip:x.clip}));
  return all.filter(x=>{const p=progress[x.key];return p&&(p.r+p.w)>=2&&p.r/(p.r+p.w)<0.7});
}
function renderWeak(){
  const weak=weakItems();
  chrome('Weak Words','错词本','<div class="scroll">'+
   (weak.length?weak.map((x,i)=>'<button class="plan-step" data-i="'+i+'"><span class="ic">🎯</span>'+
     '<span class="tx">'+esc(x.label)+'</span><span class="tick">🔊</span></button>').join('')+
     '<p class="small-note">Tap to hear it. Answer it correctly in a game to clear it — tapping alone does not. 点一点听发音；在游戏里答对才会离开错词本，只点卡片不算。</p>'
    :'<div class="panel"><div style="font-size:11vh">🏆</div><div class="en">Nothing here yet — great job!<br>错词本是空的，太棒了！</div></div>')+
   '</div>');
  document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
    const x=weak[+b.dataset.i];speak([clip(x.clip)])});
}

function confirmDeleteBook(book,after){
  const a=3+Math.floor(Math.random()*6),b=3+Math.floor(Math.random()*6);
  dialog('Delete book? 删除绘本？','<p>'+esc(cleanTitle(book.title))+'</p><p>Grown-ups: what is '+a+' × '+b+' ? 家长验证</p>',
   shuffle([a*b,a*b+a,a*b-b]).map(v=>({label:String(v),cls:v===a*b?'pink':'grey',fn:()=>{
     if(v!==a*b){toast('Try again · 再试试');return}
     closeDialog();stopAudio();
     if(book.source==='native'){window.__bookDeleted=after;AndroidBridge.deleteMyBook(book.id)}
     else{myBooksWeb=myBooksWeb.filter(x=>x.id!==book.id);save('myBooksWeb',myBooksWeb);after()}
   }})));
}
/* ---------- parents ---------- */
let parentUnlocked=false;
function renderParents(){
  if(!parentUnlocked){
    const a=3+Math.floor(Math.random()*6),b=3+Math.floor(Math.random()*6);
    chrome('Parents','家长区','<div class="panel" style="margin:auto;width:64%">'+
     '<div class="en" style="font-size:3.6vh;font-weight:800">Grown-ups only 家长验证</div>'+
     '<div class="en">What is '+a+' × '+b+' ?</div>'+
     '<div class="row" style="justify-content:center">'+
     shuffle([a*b,a*b+a,a*b-b,a*b+2]).map(v=>'<button class="btn" data-v="'+v+'">'+v+'</button>').join('')+
     '</div></div>');
    document.querySelectorAll('[data-v]').forEach(btn=>btn.onclick=()=>{
      if(+btn.dataset.v===a*b){parentUnlocked=true;renderParents()}
      else toast('Try again · 再试试')});
    return;
  }
  const mine=allMyBooks();
  chrome('Parents','家长区','<div class="scroll">'+
   '<div class="grid menu-grid">'+
   '<button class="card menu-card" id="importBtn"><div class="emoji">📥</div><div class="en">Import a book</div><div class="zh">导入绘本 PDF/照片'+(isNative()?' + OCR 识字':'（网页版仅照片）')+'</div></button>'+
   '<button class="card menu-card" id="breakBtn"><div class="emoji">👀</div><div class="en">Eye rest: '+(settings.breakMin?settings.breakMin+' min':'Off')+'</div><div class="zh">护眼休息提醒</div></button>'+
   '<button class="card menu-card" id="pyBtn"><div class="emoji">拼音</div><div class="en">Pinyin: '+(settings.pinyin?'On':'Off')+'</div><div class="zh">拼音标注开关</div></button>'+
   '<button class="card menu-card" id="autoNextBtn"><div class="emoji">⏭️</div><div class="en">Auto next book: '+(settings.autoNext!==false?'On':'Off')+'</div><div class="zh">读完自动下一本：'+(settings.autoNext!==false?'开':'关')+'</div></button>'+
   '<button class="card menu-card" id="soundBtn"><div class="emoji">🔊</div><div class="en">Sound test</div><div class="zh">声音测试</div></button>'+
   '<button class="card menu-card" id="backupBtn"><div class="emoji">💾</div><div class="en">Backup</div><div class="zh">导出/导入备份</div></button>'+
   (isNative()?'':'<button class="card menu-card" id="dlApkBtn"><div class="emoji">⬇️</div><div class="en">Download TV APK</div><div class="zh">下载电视版 APK</div></button>')+
   '<button class="card menu-card" id="updateBtn"><div class="emoji">🔄</div><div class="en">Check for updates</div><div class="zh">检查更新 v1.9</div></button>'+
   '</div>'+
   (mine.length?'<h2 style="font-size:3.2vh">My Books 我的绘本</h2>'+mine.map((b,i)=>
     '<div class="plan-step"><span class="ic">📕</span><span class="tx">'+esc(cleanTitle(b.title))+' · '+b.pages.length+' pages</span>'+
     '<button class="btn small pink" data-del="'+i+'">🗑 Delete 删除</button></div>').join(''):'')+
   '<p class="small-note">About: Little Panda Chinese helps overseas children who speak English learn Chinese — pinyin, characters with stroke order, speaking, stories, songs and Tang poetry recitation. No ads, no account, progress stays on this device. Imported books are your responsibility: only import content you created or have the right to use, for family use; files stay on this device and are never uploaded.<br>'+
   '关于：为英文较好的海外华人孩子学中文设计。无广告、无账号，进度只存本机。导入内容请确保为自创或有权使用，仅供家庭使用，文件不上传。<br>'+
   'Credits: narration is a synthetic (AI-generated) child voice — Microsoft Azure AI Speech zh-CN-XiaoyouNeural / en-GB-MaisieNeural, paid S0 tier. Stroke-order data from Make Me a Hanzi (Arphic Public License, subsetted); OCR by Google ML Kit (on-device); PDF by PdfBox-Android (Apache-2.0). Full credits in CREDITS.md.</p>'+
   '</div>');
  $('#importBtn').onclick=importBook;
  $('#breakBtn').onclick=()=>{const opts=[0,10,15,20,30];
    settings.breakMin=opts[(opts.indexOf(settings.breakMin)+1)%opts.length];
    save('settings',settings);activeSec=0;renderParents()};
  $('#pyBtn').onclick=()=>{settings.pinyin=!settings.pinyin;save('settings',settings);renderParents()};
  $('#autoNextBtn').onclick=()=>{settings.autoNext=settings.autoNext===false;
    save('settings',settings);renderParents()};
  $('#soundBtn').onclick=()=>speak([clip('ui-hello-en.mp3'),clip('ui-hello-zh.mp3')]);
  $('#updateBtn').onclick=checkUpdate;
  const dlApk=$('#dlApkBtn');if(dlApk)dlApk.onclick=()=>window.open(DOWNLOAD_URL,'_blank');
  $('#backupBtn').onclick=backupDialog;
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
    const book=mine[+b.dataset.del];
    dialog('Delete book? 删除绘本？','<p>'+esc(cleanTitle(book.title))+'</p>',
      [{label:'Delete 删除',cls:'pink',fn:()=>{closeDialog();
        if(book.source==='native'){window.__bookDeleted=()=>renderParents();AndroidBridge.deleteMyBook(book.id)}
        else{myBooksWeb=myBooksWeb.filter(x=>x.id!==book.id);save('myBooksWeb',myBooksWeb);renderParents()}}},
       {label:'Cancel 取消',cls:'grey',fn:closeDialog}]);
  });
}
const APP_VERSION_CODE=13, APP_VERSION='1.9';
let updateInfo=load('updateInfo',null);
/* Race GitHub vs Gitee version.json; remember the winning source on
   the saved updateInfo so the banner downloads from it first. */
async function fetchUpdateInfo(){
  const got=await raceJson(
    [{url:UPDATE_URL,source:'github'},{url:UPDATE_URL_GITEE,source:'gitee'}],
    v=>v&&typeof v.versionCode==='number'&&
       /^[A-Za-z0-9._-]+\.apk$/.test(String(v.apkFile||'')),15000);
  got.data.source=got.source;
  return got.data;
}
function showUpdateBanner(){
  const el=$('#updateBanner');if(!el)return;
  if(!isNative()||!updateInfo||!(updateInfo.versionCode>APP_VERSION_CODE)||
     load('updateDismissed',0)>=updateInfo.versionCode){el.innerHTML='';return}
  el.innerHTML='<div class="update-banner"><span>🔄 New version v'+esc(updateInfo.versionName)+
    ' 有新版本！'+esc(updateInfo.notesZh||'')+'</span>'+
    '<button class="btn small" id="bannerUpdateBtn">⬇️ Update 更新</button>'+
    '<button class="btn small grey" id="bannerLaterBtn">Later 稍后</button></div>';
  $('#bannerUpdateBtn').onclick=()=>startUpdateDownload(updateInfo);
  $('#bannerLaterBtn').onclick=()=>{save('updateDismissed',updateInfo.versionCode);showUpdateBanner()};
}
async function silentUpdateCheck(){
  if(!isNative())return;
  if(load('lastUpdateCheck','')===today())return;
  save('lastUpdateCheck',today());
  try{const v=await fetchUpdateInfo();
    if(v.versionCode>APP_VERSION_CODE){updateInfo=v;save('updateInfo',v);showUpdateBanner()}
  }catch(e){/* silent: offline is fine */}
}
function startUpdateDownload(v){
  if(!isNative()||!AndroidBridge.downloadUpdate){
    window.open(DOWNLOAD_URL,'_blank');return}
  const cancelUpd=()=>{const el=$('#updStage');if(el)el.textContent='Cancelling… 正在取消…';AndroidBridge.cancelUpdateDownload()};
  dialog('Downloading update 下载更新中',
   '<p id="updStage">Downloading v'+esc(v.versionName)+'… 正在下载…</p>',
   [{label:'✖ Cancel 取消',cls:'grey',fn:cancelUpd}],{onCancel:cancelUpd});
  window.__updateProgress=pct=>{const el=$('#updStage');
    if(el)el.textContent='Downloading… '+pct+'% · 正在下载 '+pct+'%'};
  /* Winning source first; on failure fall back to the other mirror,
     error only after every candidate fails. */
  const apkUrls=updateApkUrls(v,v.source);let urlIdx=0,retries=0;
  const attempt=()=>{
    window.__updateDone=(ok,err)=>{
      if(ok){closeDialog(true);
        toast('Downloaded — please confirm install · 下载完成，请确认安装')}
      else if(err==='cancelled'){closeDialog(true);toast('Cancelled 已取消')}
      else if(err==='install-not-allowed'){closeDialog(true);
        dialog('Allow installs 允许安装',
         '<p>Please allow Little Panda Chinese to install apps, then tap Update again.<br>'+
         '请允许小熊猫学中文安装应用，然后再点更新。</p>',
         [{label:'Open settings 打开设置',fn:()=>{closeDialog();AndroidBridge.openInstallSettings()}},
          {label:'Later 稍后',cls:'grey',fn:closeDialog}]);
      }
      else if(err==='already-running'&&retries<40){
        retries++;setTimeout(attempt,500)}
      else if(urlIdx+1<apkUrls.length){
        urlIdx++;retries=0;
        const el=$('#updStage');
        if(el)el.textContent='Trying the other download source… 换一个下载源…';
        attempt();
      }
      else{closeDialog(true);toast('Download failed 下载失败: '+err)}};
    AndroidBridge.downloadUpdate(apkUrls[urlIdx],v.apkSize||0);
  };
  attempt();
}
async function checkUpdate(){
  toast('Checking… 检查中…');
  try{
    const v=await fetchUpdateInfo();
    if(v.versionCode>APP_VERSION_CODE){
      updateInfo=v;save('updateInfo',v);
      dialog('Update available 有新版本','<p>v'+esc(v.versionName)+' · '+esc(v.notesEn||'')+'<br>'+esc(v.notesZh||'')+'</p>',
        [{label:'⬇️ Update now 现在更新',fn:()=>{closeDialog();startUpdateDownload(v)}},
         {label:'Later 稍后',cls:'grey',fn:closeDialog}]);
    } else toast('You are on the latest v'+APP_VERSION+' 已是最新版');
  }catch(e){ toast('Could not check (offline?) 检查失败，可能没网'); }
}
window.LPC_STATE={progress:()=>progress,settings:()=>settings};
window.LPC_UPDATE={fetchUpdateInfo,fetchOnlineJson,raceJson,validApkUrl,cacheOnlineNarration,onlineNarrationTexts,onlineNarrationItems,onlineAudioItem,validOnlineAudioPath,raceOnlineAudioBlob,cacheOnlineAudioPath,narrationNote,
  updateApkUrl,updateApkUrls,startUpdateDownload,checkUpdate,
  UPDATE_URL,UPDATE_URL_GITEE,ONLINE_BASE,ONLINE_BASE_GITEE};
function backupDialog(){
  const data=JSON.stringify({stars,progress,settings,planDone,myBooksWeb});
  dialog('Backup 备份','<p>Copy this text somewhere safe, or paste a backup to restore.<br>复制保存，或粘贴备份恢复。</p>'+
   '<input type="text" id="backupText" value="'+esc(data)+'">',
   [{label:'Restore 恢复',fn:()=>{try{const d=JSON.parse($('#backupText').value);
      stars=d.stars||0;progress=d.progress||{};settings=Object.assign(settings,d.settings||{});
      planDone=d.planDone||planDone;myBooksWeb=d.myBooksWeb||[];
      save('stars',stars);save('progress',progress);save('settings',settings);
      save('planDone',planDone);save('myBooksWeb',myBooksWeb);
      closeDialog();toast('Restored 恢复成功');renderParents();
    }catch(e){toast('Invalid backup 备份无效')}}},
    {label:'Close 关闭',cls:'grey',fn:closeDialog}]);
}
function importBook(){
  dialog('Import a book 导入绘本',
   '<p>Only import books you created or have the right to use, for family use. Files stay on this device.<br>'+
   '只导入自创或有权使用的内容，仅供家庭使用，文件只存本机。</p>',
   [{label:'I understand, continue 我确认，继续',fn:()=>{closeDialog();doImport()}},
    {label:'Cancel 取消',cls:'grey',fn:closeDialog}]);
}
function doImport(){
  if(isNative()){
    const cancelImp=()=>{const el=$('#impStage');if(el)el.textContent='Cancelling… 正在取消…';AndroidBridge.cancelImport()};
    dialog('Importing… 导入中','<p id="impStage">Reading pages and recognising text (OCR)…<br>正在读页面并识字…</p>',
      [{label:'✖ Cancel 取消',cls:'grey',fn:cancelImp}],{onCancel:cancelImp});
    window.__importProgress=(done,total,stage)=>{const el=$('#impStage');
      if(el)el.textContent='Page '+done+' / '+total+' · 第 '+done+' / '+total+' 页'};
    window.__importDone=(json,err)=>{closeDialog(true);
      if(json){let warn='';try{const m=JSON.parse(json);if(m.ocrFailed)warn=' · '+m.ocrFailed+' page(s) could not be read 有'+m.ocrFailed+'页没认出字'}catch(e){}
        toast('Book imported! 导入成功'+warn);renderParents()}
      else if(err==='ocr-failed')toast('Could not read text from these pages · 没认出文字，请换更清晰的照片');
      else if(err!=='cancelled')toast('Import failed 导入失败: '+err)};
    AndroidBridge.importBook();return;
  }
  // web: photos only (PDF/OCR in TV app for now)
  const input=document.createElement('input');
  input.type='file';input.accept='image/*';input.multiple=true;
  input.onchange=()=>{
    const files=Array.from(input.files||[]).slice(0,30);if(!files.length)return;
    const pages=[];let done=0;
    files.forEach((f,i)=>{const r=new FileReader();
      r.onload=()=>{pages[i]={img:r.result,text:''};done++;
        if(done===files.length){
          myBooksWeb.push({id:'w'+Date.now(),title:cleanTitle(f.name),pages});
          save('myBooksWeb',myBooksWeb);toast('Book imported! 导入成功');renderParents()}};
      r.readAsDataURL(f)});
  };
  input.click();
}

/* ---------- router ---------- */
function render(name,arg,fromBack){
  stopRecordingIfActive();
  clearNextCountdown();
  screenGen++;screen=name;curArg=arg;stopAudio();clearInterval(strokeTimer);
  const R={home:renderHome,plan:renderPlan,pinyinMenu:renderPinyinMenu,pyLearn:()=>renderPyLearn(arg),
    charsMenu:renderCharsMenu,charsLevel:()=>renderCharsLevel(arg),charDetail:()=>renderCharDetail(arg),
    quiz:()=>renderQuiz(arg),speaking:renderSpeaking,scene:()=>renderScene(+arg),
    books:renderBooks,reader:()=>{const a=(arg&&typeof arg==='object')?arg:{idx:+arg};renderReader(+a.idx,a)},myReader:()=>renderMyReader(arg),
    songs:renderSongs,song:()=>renderSong(+arg),poems:renderPoems,poem:()=>renderPoem(+arg),onlinePoem:()=>renderOnlinePoem(arg),onlineReader:()=>renderOnlineReader(arg),onlineRhyme:()=>renderOnlineRhyme(arg),listening:renderListening,
    weak:renderWeak,parents:renderParents};
  (R[name]||renderHome)();
}
render('home');
