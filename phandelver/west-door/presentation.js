var LivingMaps=(()=>{var ee=Object.defineProperty;var we=Object.getOwnPropertyDescriptor;var ke=Object.getOwnPropertyNames;var Me=Object.prototype.hasOwnProperty;var Ce=(e,t)=>{for(var n in t)ee(e,n,{get:t[n],enumerable:!0})},Ee=(e,t,n,o)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of ke(t))!Me.call(e,i)&&i!==n&&ee(e,i,{get:()=>t[i],enumerable:!(o=we(t,i))||o.enumerable});return e};var Ae=e=>Ee(ee({},"__esModule",{value:!0}),e);var Ge={};Ce(Ge,{edition:()=>te,length:()=>ye,mount:()=>Ne,sample:()=>ve,start:()=>Oe});var te="1.1.0",Se=Object.freeze(["player-window","staged-reveal","ink","blackout","ambient","pause","guided-motion"]);function re(e){if(!e||e.version!==te||!/^[a-z][a-z0-9-]*$/.test(e.id||"")||!["outdoor","woodland","river","atlas","inn","cave"].includes(e.profile)||!["scene","relief","software"].includes(e.view)||!Array.isArray(e.features)||!Se.every(t=>e.features.includes(t))||!Array.isArray(e.sheets)||!e.sheets.length||e.sheets.some(t=>!t||typeof t.title!="string"||!t.title.trim()||!/^[a-z0-9-]+$/.test(t.key)))throw new Error("Missing map support, incompatible edition or invalid player sheet");return e}// Private Field adapter. The GM drawing, stroke history and state live in this window only.
function Pe(preview,staged,marks,field,onChange) {
  const {width,height}=preview
  const plate=se(width,height),mask=se(width,height),stencil=se(width,height)
  const context=c=>c.getContext('2d',{willReadFrequently:true})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const still=()=>reduced.matches || !!window.phase1?.still
  const identity=()=>{
    const inn=window.innVisit?.()
    return inn?[inn.party,inn.sheet,inn.pose?.floor].join('/'):window.trial?.state?.party
  }
  const owner=identity()
  const engine=window.createMaskedPlayer
  let player=null,monitor=null,generation=0,animated=false,sent=null,revision=0,stagedVersion=-1,refreshTimer
  const effect=field('effect')
  const paintBlack=c=>{
    const g=context(c)
    g.save();g.globalCompositeOperation='copy';g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.restore()
  }
  const state=note=>field('effectHint').textContent=note
  const safe=()=>!document.hidden&&identity()===owner&&window.innVisit?.()?.pose?.floor!=='stair'
  function ready(){
    try{
      if(player && !player.win.closed && player.win.document===player.doc &&
        player.doc.body.firstElementChild===player.canvas && player.doc.body.childElementCount===1 &&
        player.canvas.width===width && player.canvas.height===height) return true
    }catch{}
    if(player)close()
    return false
  }
  function black(){
    if(!player)return false
    animated=false;sent=null
    try{player.engine?.blackout()}catch{try{player.engine?.dispose()}catch{}player.engine=null}
    try{paintBlack(player.canvas)}catch{try{player.win.close()}catch{}}
    field('freeze').disabled=true
    return true
  }
  function close(){
    clearTimeout(refreshTimer)
    monitor?.dispose();monitor=null
    if(!player)return
    black()
    const old=player
    player=null
    try{old.engine?.dispose()}catch{}
    try{old.win.close()}catch{}
  }
  function open(win){
    if(!win||win.closed)return false
    try{
      const doc=win.document
      win.opener=null
      doc.title='Player display'
      doc.body.style.cssText='margin:0;background:black;overflow:hidden'
      const c=doc.createElement('canvas')
      c.width=width;c.height=height
      c.style.cssText='display:block;width:100vw;height:100vh;object-fit:contain;image-rendering:pixelated'
      doc.body.replaceChildren(c)
      c.getContext('2d',{alpha:false})
      paintBlack(c)
      player={win,doc,canvas:c,engine:engine?.(c)}
      // The audience document owns its own dead-man timer in case the sender disappears.
      const guard=doc.createElement('script')
      guard.textContent='(()=>{let t=performance.now();addEventListener("pulse",()=>t=performance.now());setInterval(()=>{if(performance.now()-t>3500){document.body.replaceChildren();window.close()}},500);document.currentScript.remove()})()'
      doc.body.appendChild(guard)
      const invalidate=()=>{if(player?.canvas===c){black();onChange()}}
      win.addEventListener('pagehide',invalidate)
      doc.addEventListener('visibilitychange',()=>{if(doc.hidden)invalidate()})
      c.addEventListener('contextlost',invalidate)
      win.addEventListener('resize',invalidate)
      return true
    }catch{close();win.close();return false}
  }
  function snapshot(){
    if(stagedVersion===revision)return
    // Replay only disclosure strokes, independently of ink and pin placement.
    const source=context(stencil)
    source.clearRect(0,0,width,height)
    Le(marks,(mark,first,last)=>{
      if(mark.tool==='unfog'||mark.tool==='cover')ze(source,'white',mark,first,last)
    })
    const image=source.getImageData(0,0,width,height)
    for(let i=0;i<image.data.length;i+=4){
      const value=image.data[i+3]===255?255:0
      image.data[i]=image.data[i+1]=image.data[i+2]=image.data[i+3]=value
    }
    context(mask).putImageData(image,0,0)
    const out=context(plate)
    out.clearRect(0,0,width,height)
    out.drawImage(staged,0,0)
    out.save();out.globalCompositeOperation='destination-in';out.drawImage(mask,0,0);out.restore()
    out.save();out.globalCompositeOperation='destination-over';out.fillStyle='black';out.fillRect(0,0,width,height);out.restore()
    stagedVersion=revision
  }
  const previewOk=()=>preview.isConnected && !context(preview).isContextLost?.() &&
    getComputedStyle(preview).filter==='none' && preview.width===width && preview.height===height
  function losePreview(){
    stagedVersion=-1; clearTimeout(refreshTimer);black()
    preview.style.filter='brightness(0)';state('Preview lost. Recheck the drawing before sending.')
    onChange()
  }
  preview.addEventListener('contextlost',losePreview)
  preview.addEventListener('contextrestored',losePreview)
  function refresh(){
    try{
      snapshot()
      const motion=effect.value!=='still'&&!still()&&!!engine
      if(motion){
        monitor??=engine(preview)
        if(!monitor.send({image:plate,mask,motion:true,weather:effect.value==='rain'?'rain':'clear',generation:++generation}))throw Error('Preview failed')
      }else{
        monitor?.blackout()
        if(context(preview).isContextLost?.())throw Error("Preview lost")
        context(preview).drawImage(plate,0,0)
        preview.style.filter="none"
      }
      state(!engine?'Still only · motion unavailable.':still()?'Still only · motion paused.':motion?'Preview moves. Send to update the table.':'Still image · choose an effect to preview.')
      return true
    }catch{
      stagedVersion=-1;monitor?.blackout();paintBlack(preview)
      state('Cannot verify this preview. End the session and reopen.')
      return false
    }
  }
  function stage(){
    revision++
    clearTimeout(refreshTimer)
    if(effect.value==='still'||still()||!engine){refresh();return}
    monitor?.blackout()
    refreshTimer=setTimeout(()=>{refresh();onChange('stage')},45)
  }
  function send(){
    if(!ready()||!safe()||!previewOk()||player.doc.hidden||stagedVersion!==revision){black();return false}
    try{
      const motion=!!player.engine&&effect.value!=='still'&&!still()
      if(motion&&!monitor?.status().active){black();state('Preview expired. Choose the effect again.');return false}
      const copy=se(width,height)
      context(copy).drawImage(plate,0,0)
      if(player.engine){
        if(!player.engine.send({image:copy,mask,motion,weather:effect.value==='rain'?'rain':'clear',generation:++generation}))throw Error('Denied')
      }else context(player.canvas).drawImage(copy,0,0)
      const disclosure=se(width,height)
      context(disclosure).drawImage(mask,0,0)
      sent={image:copy,mask:disclosure}
      animated=motion&&player.engine.status().animated
      field('freeze').disabled=!animated
      return true
    }catch{black();return false}
  }
  function freeze(){
    if(!sent||!animated||!ready()||!safe()||!player.engine?.status().active){black();onChange();return}
    const original=sent
    // Render the last approved still, never a newly staged drawing.
    if(!player.engine.send({...original,motion:false,generation:++generation})){black();onChange();return}
    animated=false;field('freeze').disabled=true;onChange('freeze')
  }
  field('freeze').onclick=freeze
  function heartbeat(){
    if(!ready())return false
    try{
      if(!safe()||player.doc.hidden){black();return false}
      if(sent&&player.engine&&!player.engine.status().active){black();return false}
      if(animated&&still())freeze()
      player.win.dispatchEvent(new player.win.Event('pulse'))
      return !!sent
    }catch{close();return false}
  }
  return {ready,open,close,black,send,stage,heartbeat,get animated(){return animated},get staged(){return stagedVersion===revision && previewOk()}}
}
function le(e,t,n,o,i){if(![e,t,n.left,n.top,n.width,n.height,o,i].every(Number.isFinite)||Math.min(n.width,n.height,o,i)<=0)return null;let a=(e-n.left)/n.width,r=(t-n.top)/n.height;return a<0||a>1||r<0||r>1?null:[a*o,r*i]}function Le(e,t){let n=e.findLastIndex(i=>i.tool==="token"),o=Math.max(0,e.findLastIndex(i=>i.tool==="clear"));for(let i=o;i<e.length;i++){let a=e[i];a.tool==="clear"||a.tool==="token"&&i!==n||a.points.forEach((r,l)=>t(a,a.points[l-1]||r,r))}}function ze(e,t,{tool:n,size:o,color:i},[a,r],[l,d]){e.save(),n==="token"?(e.beginPath(),e.arc(l,d,13,0,Math.PI*2),e.fillStyle="#dba039",e.fill(),e.strokeStyle="#231b17",e.lineWidth=4,e.stroke(),e.beginPath(),e.arc(l,d,5,0,Math.PI*2),e.fillStyle="#fff6db",e.fill()):(n==="cover"&&(e.globalCompositeOperation="destination-out"),e.fillStyle=e.strokeStyle=n==="unfog"?t:i,e.beginPath(),a===l&&r===d?(e.arc(a,r,o/2,0,Math.PI*2),e.fill()):(e.moveTo(a,r),e.lineTo(l,d),e.lineWidth=o,e.lineCap="round",e.stroke())),e.restore()}function se(e,t){let n=document.createElement("canvas");return n.width=e,n.height=t,n}var ne;function de({image:e,title:t}){let n=e?.naturalWidth??e?.width,o=e?.naturalHeight??e?.height;if(!(e instanceof HTMLImageElement||e instanceof HTMLCanvasElement)||!n||!o)throw new Error("Load a player plate before opening DM mode.");let i=Math.min(1,1920/Math.max(n,o)),a=Math.max(1,Math.round(n*i)),r=Math.max(1,Math.round(o*i)),l=se(a,r),d=l.getContext("2d");d.drawImage(e,0,0,a,r),d.getImageData(0,0,1,1),ne?.();let h=document.createElement("lm-display"),f=h.attachShadow({mode:"open"});f.innerHTML=Ie;let s=c=>f.getElementById(c),k=s("table");s("place").textContent=t||"Map";let g=s("dmArt"),x=s("nextFrame");for(let c of[g,x])c.width=a,c.height=r;let b=x.getContext("2d",{alpha:!1}),p=g.getContext("2d",{alpha:!1}),w=se(a,r),y=w.getContext("2d"),u=y.createPattern(l,"no-repeat"),m=[],v=Pe(x,w,m,s,why=>{if(!why)B=null;H()}),A=["unfog","cover","ink","token"],M="unfog",C=[a/2,r/2],P=null,q=0,B=null,O=!1,R=!1,L=()=>M==="ink"?Math.max(2,s("radius").valueAsNumber/12):M==="token"?26:s("radius").valueAsNumber;function H(){let c=v.ready();if(!v.heartbeat())B=null;s("sendFrame").disabled=!c||!v.staged;s("blackout").disabled=!c,s("audience").disabled=c;let S=c?B===null?"Blackout · preview is private":(v.animated?"Live motion":"Live still")+(B===q?" · staged image sent":" · new edits staged"):R?"Allow popups, then open again.":"Player window closed";s("onAir").textContent!==S&&(s("onAir").textContent=S)}function $(){v.black(),B=null,H()}s("audience").onclick=()=>{R=!v.open(window.open("","_blank","popup,width=1080,height=760")),B=null,H()},s("sendFrame").onclick=()=>{B=v.send()?q:null,H()},s("blackout").onclick=$,s("saveFrame").onclick=()=>{let c=document.createElement("a");c.download="player-map.png",c.href=x.toDataURL("image/png"),c.click()};function G(){p.fillStyle="#0d201f",p.fillRect(0,0,a,r),p.globalAlpha=.47,p.drawImage(l,0,0),p.globalAlpha=1,p.drawImage(w,0,0),p.beginPath(),p.arc(...C,L()/2,0,Math.PI*2);for(let[c,S]of[[4,"#15201f"],[2,"#fff6c0"]])p.lineWidth=c,p.strokeStyle=S,p.stroke()}function U(){v.stage(),s("backStroke").disabled=!m.length,q++,H(),G()}let V=(...c)=>ze(y,u,...c);function E(){y.clearRect(0,0,a,r),Le(m,V),U()}function D(){let c={tool:M,size:L(),color:s("inkColor").value,points:[C]};m.push(c),M==="token"?E():(V(c,C,C),U())}function F(c){let S=le(c.clientX,c.clientY,g.getBoundingClientRect(),a,r);if(!S){P=null;return}if(C=S,P===null)return G();let T=m.at(-1);T.tool==="token"?(T.points[0]=C,E()):(V(T,T.points.at(-1),C),T.points.push(C),U())}g.onpointerdown=c=>{if(c.button!==0||!c.isPrimary||P!==null)return;let S=le(c.clientX,c.clientY,g.getBoundingClientRect(),a,r);S&&(g.focus({preventScroll:!0}),C=S,g.setPointerCapture(c.pointerId),P=c.pointerId,D())},g.onpointermove=c=>{c.isPrimary&&(P===null||P===c.pointerId)&&F(c)},g.onpointerup=g.onpointercancel=g.onlostpointercapture=c=>{P===c.pointerId&&(P=null)},s("radius").oninput=G,s("inkColor").oninput=()=>s("ink").click();for(let c of A)s(c).onclick=()=>{M=c;for(let S of A)s(S).setAttribute("aria-pressed",S===M);G()};s("backStroke").onclick=()=>{P=null,m.pop(),E()},s("clearStrokes").onclick=()=>{P=null,m.push({tool:"clear"}),E()};let z={ArrowDown:[0,1],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]};k.onkeydown=c=>{if(c.stopPropagation(),c.key==="Enter"&&c.ctrlKey||c.target!==s("cueNote")&&c.key.toLowerCase()==="b")c.preventDefault(),$();else if(c.target===g&&P===null)if(Object.hasOwn(z,c.key)){c.preventDefault();let S=c.shiftKey?1:Math.ceil(L()/3);C=C.map((T,X)=>Math.min(X?r:a,Math.max(0,T+z[c.key][X]*S))),G()}else c.key===" "&&(c.preventDefault(),c.repeat||D())},k.onkeyup=k.onkeypress=c=>c.stopPropagation();s("effect").onchange=()=>{U()};let I=setInterval(H,200);function N(){O||(O=!0,clearInterval(I),v.close(),window.removeEventListener("phase1:invalidate",N),window.removeEventListener("pagehide",N),m.length=0,s("cueNote").value="",k.close(),h.remove(),ne=null)}return window.addEventListener("phase1:invalidate",N),window.addEventListener("pagehide",N),ne=k.onclose=s("endShow").onclick=N,k.oncancel=c=>{c.preventDefault(),N()},document.body.append(h),U(),k.showModal(),N}var Ie=`
<style>
:host{all:initial}
*{box-sizing:border-box}
dialog{width:min(1450px,97vw);max-width:none;max-height:96vh;max-height:96dvh;overscroll-behavior:contain;
 padding:0;border:1px solid #a19372;border-radius:13px;background:#faf5e7;color:#223e38;
 font:15px/1.4 system-ui,sans-serif;box-shadow:0 25px 85px #03151399;color-scheme:light}
dialog::backdrop{background:#061716b5}
header,nav,.line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{background:#103d35;color:#fff6dc;padding:13px 19px;position:sticky;z-index:1;top:0}
h2{font:26px/1.2 Georgia,serif;margin:0;overflow-wrap:anywhere}
.place{flex:1;min-width:120px}
small{display:block;text-transform:uppercase;letter-spacing:.12em;font-size:11px;font-weight:700}
header small{color:#edbf78}
button,textarea{font:inherit;color:inherit;border:1px solid #b2a890;border-radius:6px;background:#fffdf5}
button{cursor:pointer;font-weight:600;min-height:40px;padding:7px 12px;line-height:1.2}
button:disabled{opacity:.55;cursor:default}
button:hover:enabled{box-shadow:inset 0 0 0 2px #bd8538}
button[aria-pressed=true],#sendFrame{background:#155345;border-color:#155345;color:white}
#endShow{background:transparent;border-color:#85a19b}
#blackout{background:#060b0c;color:#fff;border-color:#d1b77c}
:focus-visible{outline:3px solid #ec952d;outline-offset:2px}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(295px,26%);gap:20px;padding:18px}
nav{margin-bottom:12px}
label{display:flex;align-items:center;gap:7px}
input[type=range]{width:min(28vw,120px);accent-color:#155345}
input[type=color]{border:1px solid #948a73;width:39px;height:39px;background:#fffcf0;cursor:pointer;border-radius:6px}
.frame{display:grid;grid-template-columns:minmax(0,1fr);place-items:center;background:#1d2f2a;border-radius:8px;padding:7px}
canvas{display:block;max-width:100%;height:auto;max-height:58vh}
#dmArt{cursor:crosshair;touch-action:none;user-select:none}
#nextFrame{max-height:28vh}
aside{display:flex;flex-direction:column;gap:10px}
#effect{font:inherit;flex:1;max-width:100%;height:44px;background:#fffdf7;color:#143d34;border-radius:6px;border:1px solid #a2987d;padding:4px 8px}
#effectHint{color:#36534c;font-size:14px}
#freeze{background:#214d45;border-color:#91aca3}
aside small{color:#75401a}
aside .frame{background:#000}
aside button{flex:1 0 auto}
#onAir{color:#814016;font-weight:bold}
p{font-size:14px;margin:4px 0}
section p{margin-top:10px}
textarea{width:100%;resize:vertical;padding:9px}
#cue{margin-top:3px;border-top:1px solid #d6cba9;padding-top:12px}
@media(max-width:820px){
 dialog{width:98vw;max-height:97dvh}
 main{display:flex;flex-direction:column;padding:10px;gap:12px}
 header{padding:9px 11px}
 h2{font-size:20px}
 nav,header{gap:5px}
 button{padding:8px;font-size:14px}
 #dmArt{max-height:50dvh}
 #nextFrame{max-height:25dvh}
}
@media(max-width:480px){.place{flex-basis:100%}header button{flex:1;min-height:44px;padding:7px 3px}header small{font-size:10px}nav button,aside button{min-height:44px}aside{min-width:0}}
@media(max-height:520px){header{position:static}}
</style>
<dialog id="table" aria-labelledby="place">
  <header>
    <div class="place"><small>Private · DM mode</small><h2 id="place"></h2></div>
    <button id="freeze" title="Return to the last sent image without animation" disabled>Freeze</button>
    <button id="blackout" disabled aria-keyshortcuts="B Control+Enter" title="B, or Ctrl + Enter while typing">Blackout</button>
    <button id="endShow" title="Close the display and discard the session">End session</button>
  </header>
  <main>
    <section>
      <nav aria-label="Brushes and marks">
        <button id="unfog" aria-pressed="true" autofocus>Reveal</button>
        <button id="cover" aria-pressed="false">Cover</button>
        <button id="ink" aria-pressed="false">Ink</button>
        <input type="color" id="inkColor" value="#ff6639" aria-label="Ink color">
        <button id="token" aria-pressed="false">Party pin</button>
        <label>Brush <input type="range" min="10" max="300" value="105" id="radius"></label>
        <button id="backStroke">Undo</button>
        <button id="clearStrokes">Cover all</button>
      </nav>
      <div class="frame"><canvas id="dmArt" tabindex="0" aria-label="Private guide map" aria-describedby="help"></canvas></div>
      <p id="help">Drag to paint, or use arrow keys and Space. Dim areas stay covered.
      Ink and the party pin appear only on revealed ground. Cover also erases marks.</p>
    </section>
    <aside>
      <small>Staged for players</small>
      <div class="frame"><canvas id="nextFrame" aria-label="Preview of next player image"></canvas></div>
      <label for="effect">Table effect
        <select id="effect">
          <option value="still">Still image</option>
          <option value="lantern">Soft light</option>
          <option value="rain">Rain</option>
        </select>
      </label>
      <div id="effectHint"></div>
      <div id="onAir" role="status"></div>
      <button id="audience">Open player window</button>
      <div class="line">
        <button id="sendFrame" disabled>Show to players</button>
        <button id="saveFrame">Save staged PNG</button>
      </div>
      <p>Share only the player window. Check the preview before sending. Changes wait for <b>Show to players</b>.</p>
      <label id="cue" for="cueNote"><small>Private cue</small></label>
      <textarea id="cueNote" rows="2" maxlength="800" autocomplete="off" placeholder="When the party reaches the crossing…"></textarea>
      <p>Blackout with B or Ctrl + Enter while typing. Ending clears the cue and all marks.</p>
    </aside>
  </main>
</dialog>`;function Re(e){let t=Math.min(1,Math.max(0,e));return t*t*(3-2*t)}function ce(e,t,n=360){return((t-e+n/2)%n+n)%n-n/2}function pe(e,t){let n=e.slice(1).map(([i,a],r)=>Math.hypot(i-e[r][0],a-e[r][1])),o=Math.min(1,Math.max(0,t))*n.reduce((i,a)=>i+a,0);for(let[i,a]of n.entries()){if(a>0&&o<a)return e[i].map((r,l)=>r+(e[i+1][l]-r)*o/a);o-=a}return e.at(-1).slice()}function De(e,t,{line:n,axis:o,height:i}){let a=[e.x,e.z],r=[t.x,t.z],l=Math.min(a[o],r[o]),d=Math.max(a[o],r[o]),h=n.filter(x=>l<x[o]&&x[o]<d),f=Math.sign(r[o]-a[o]);h.sort((x,b)=>f*(x[o]-b[o]));let s=[a,...h,r],k=e.y-i(...a),g=t.y-i(...r)-k;return x=>{let[b,p]=pe(s,x);return[b,i(b,p)+k+g*x,p]}}function ue(e,t,n,o){return!o||![e,t,n].every(Number.isFinite)||e<0||n<0||e>n||e<.001&&Math.abs(t)<3?0:Math.min(1100,195+e*21+Math.abs(t)*2)}function fe(e=window){if(e.livingWalk)return e.livingWalk;let t=e.matchMedia("(prefers-reduced-motion: reduce)"),n=new WeakMap,o={started:0,frames:0,completed:0,cuts:0,active:!1,kind:"idle"},i=null,a=!1,r=()=>a||t.matches||e.document.hidden;function l(){let s=i;s&&(e.cancelAnimationFrame(s.id),i=null,o.active=!1,o.completed++,s.draw(1))}function d(s,k,g="walk"){if(l(),r()||!Number.isFinite(s)||s<=0){o.cuts++,o.kind="cut",k(1);return}let x=e.performance.now(),b={draw:k};i=b,o.active=!0,o.started++,o.kind=g;function p(w){if(i!==b)return;let y=(w-x)/s;if(r()||y>=1)return l();k(Re(y)),o.frames++,i===b&&(b.id=e.requestAnimationFrame(p))}p(x)}function h(s,k,g,x,b,p,w,y,u){l();let v=n.get(s),m=g.clone(),A=L=>{s.render(k,L),e.phLight?.frame(s,k,L)};if(n.set(s,x?{target:m,sector:p,mark:w}:null),!x||!v)return A(g);let M=v.target,C=m.position.distanceTo(M.position),P=m.quaternion.angleTo(M.quaternion)*180/Math.PI,q=v.sector===p&&(!y||y(v.mark,w)),B=ue(C,P,b,q),O=u&&B&&De(M.position,m.position,u),R=m.clone();d(B,L=>{if(L===1)return A(g);O?R.position.set(...O(L)):R.position.lerpVectors(M.position,m.position,L),R.quaternion.slerpQuaternions(M.quaternion,m.quaternion,L),A(R)},C<.001?"turn":"step")}function f(s,k,g,x,b,p){l();let w=n.get(s),y=k.slice();if(n.set(s,g?{target:y,sector:x}:null),!g||!w)return p(y);let u=w.target,v=Math.hypot(u[0]-y[0],u[1]-y[1]),m=ce(u[2],y[2]),A=ue(v,m,52,w.sector===x&&b(u,y));d(A,M=>p(M===1?y:[u[0]+(y[0]-u[0])*M,u[1]+(y[1]-u[1])*M,(u[2]+m*M+360)%360]),"software")}for(let s of["pointerdown","keydown","pagehide","hashchange"])e.addEventListener(s,l,!0);return t.addEventListener("change",l),e.document.addEventListener("visibilitychange",l),e.livingWalk={finish:l,render:h,animate:d,software:f,turn:ce,lineAt:pe,stats:o,reset(s){l(),n.delete(s)},get paused(){return r()},pause(){a=!0,l()},play(){a=!1}},e.livingWalk}function he(e){let t=2166136261;for(let o of String(e))t=Math.imul(t^o.charCodeAt(0),16777619);let n=()=>{t=t+1831565813|0;let o=Math.imul(t^t>>>15,1|t);return o=o+Math.imul(o^o>>>7,61|o)^o,((o^o>>>14)>>>0)/4294967296};return n.range=(o,i)=>o+n()*(i-o),n.pick=o=>o[Math.floor(n()*o.length)],n}var K=(e,t=0,n=1)=>Math.min(n,Math.max(t,e));var j=["clear","mist","rain"],ie=["fire","dust","still"],Q={outdoor:j,woodland:j,river:j,atlas:j,cave:ie,inn:ie},J={full:{fps:30,pixels:16e5,density:1},lite:{fps:15,pixels:42e4,density:.48}},{sin:W,cos:ge,PI:Y}=Math,_=e=>e-Math.floor(e);function Fe(e,t=!1){if(!Object.hasOwn(Q,e))throw new RangeError("Unknown climate");let n=Q[e],o=!t,i=0,a=0,r=!1,l=15,d="full",h=n[0],f;function s(){return{profile:e,playing:o,quality:d,weather:h,frames:a,time:i,hour:r?l:null}}function k(x){let b={...s(),day:r,...x};if(!n.includes(b.weather)||typeof b.quality!="string"||!Object.hasOwn(J,b.quality)||typeof b.playing!="boolean"||typeof b.day!="boolean"||b.day&&n!==j)throw new RangeError("Invalid animation settings");h=b.weather,d=b.quality,o=b.playing,r=b.day,f=void 0}function g(x,b){if(!b||!o||!Number.isFinite(x))return f=void 0,null;let p=f===void 0?0:x-f;if(f!==void 0&&p>=0&&p<1e3/J[d].fps-.5)return null;let w=K(p/1e3,0,.1);return f=x,a++,i+=w,r&&(l=(l+w*.35)%24),{...s(),dt:w}}return{read:s,configure:k,tick:g}}function oe(e,t,n,o,i){e.globalAlpha=i,e.fillStyle=o,e.fillRect(0,0,t,n)}function Z(e,t,n,o,i,a){let r=e.createRadialGradient(t,n,0,t,n,o);r.addColorStop(0,i),r.addColorStop(1,"transparent"),e.globalAlpha=a,e.fillStyle=r,e.fillRect(t-o,n-o,o*2,o*2)}function We(e,t,n,o,i){let{profile:a,weather:r,hour:l,time:d,quality:h}=o,f=Q[a]===ie,s=J[h].density*K(t*n/42e4,.65,1.35),k=Math.min(t,n);if(e.clearRect(0,0,t,n),l!==null){let p=-ge(l*Y/12);oe(e,t,n,"#0b1843",K(.18-.47*p,0,.6)),oe(e,t,n,"#fa8332",.2*K(1-3*Math.abs(p))),p>0&&Z(e,t*(l-6)/12,0,k*.84,"#ffe5ad",p*.18)}if(r==="still")return;let g=r==="fire";if(g){let p=.14+.022*W(d*6)+.018*ge(d*3.83)+.008*W(d*11);Z(e,t*(.45+.035*W(d*2)),n*1.08,k*.96,"#ff932c",p)}if(r==="mist"||r==="rain"){let p=r==="mist";oe(e,t,n,p?"#d0e4dd":"#183553",p?.12:.2);for(let y=0;y<6;y++){let u=i[y],v=_(u.a+d*(.016+.008*u.b));Z(e,(2*v-.5)*t,n*(.32+.45*u.c+.08*W(d*.54+y)),t*.54,"#eafff9",(p?.24:.09)*W(Y*v))}if(p||window.phase1?.streetWeather&&window.trial?.state?.mode!=="plan")return;e.strokeStyle="#e9f8ff";let w=.19+.065*W(d*.83);for(let y=0;y<130*s;y++){let{a:u,b:v,c:m}=i[y],A=(n+34)*_(v+d*(.75+m*.74)),M=t*_(u+w*(n-A)/t-d*.09),C=5+m*15;e.globalAlpha=.24+.37*m,e.lineWidth=.6+m*.8,e.beginPath(),e.moveTo(M,A),e.lineTo(M+w*C,A-C),e.stroke()}return}if(a==="river")for(let p=0;p<25*s;p++){let{a:w,b:y,c:u}=i[p],v=W(d*2+y*24),m=t*_(w+d*.032),A=n*(.77+u*.22)+v*3;e.globalAlpha=.5*v*v,e.fillStyle="#c1f4ff",e.fillRect(m,A,2+y*7,.8+y)}let x=a==="woodland",b=x?11:g?31:f?25:18;for(let p=0;p<b*s;p++){let{a:w,b:y,c:u}=i[p],v=d*(.6+u)+12*y,m=_(y+d*(x?.14:g?.21:.055)*(.5+u)),A=t*_(w+(f?.016:.075)*d+.036*W(v)),M=n*(x?m:g?1-.68*m:1-m)+9*W(v*.7),C=.7+u*1.6;e.globalAlpha=W(Y*m)*(.45+.38*u),x?(e.fillStyle=u<.3?"#93562a":u<.7?"#ddb04f":"#76823c",e.beginPath(),e.ellipse(A,M,C*3.4,C*(.35+Math.abs(W(v))),v*.83,0,Y*2),e.fill()):(e.fillStyle=g?"#ffce70":f?"#cde9ff":"#fff4c6",e.beginPath(),e.arc(A,M,C*.85,0,Y*2),e.fill(),g&&Z(e,A,M,C*4.7,"#ff8820",.37*W(Y*m)))}}function Te(e,t){if(!e?.isConnected||e.checkVisibility?.({visibilityProperty:!0,opacityProperty:!0})===!1)return;let n=e.getBoundingClientRect(),o=Math.max(0,n.left),i=Math.max(0,n.top),a=Math.min(t.innerWidth,n.right),r=Math.min(t.innerHeight,n.bottom);for(let l=e.parentElement;l&&l!==e.ownerDocument.body;l=l.parentElement){let d=t.getComputedStyle(l);if(d.overflowX==="visible"&&d.overflowY==="visible")continue;let h=l.getBoundingClientRect();d.overflowX!=="visible"&&(o=Math.max(o,h.left),a=Math.min(a,h.right)),d.overflowY!=="visible"&&(i=Math.max(i,h.top),r=Math.min(r,h.bottom))}if(a-o>1&&r-i>1)return{left:o,top:i,w:a-o,h:r-i}}function me({root:e,profile:t,surface:n,onTick:o=()=>{}}){let i=e.ownerDocument,a=i.defaultView,r=a.matchMedia("(prefers-reduced-motion: reduce)"),l=Fe(t,r.matches),d=he("sky-"+t),h=Array.from({length:180},()=>({a:d(),b:d(),c:d()})),f=i.createElement("canvas"),s=f.getContext("2d");f.dataset.livingAtmosphere=t,f.setAttribute("aria-hidden","true"),f.style.cssText="display:none;position:fixed;pointer-events:none;z-index:2;max-width:none;max-height:none;border:0;margin:0;padding:0",i.body.append(f);let k=i.createElement("div");k.style.cssText="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center",e.append(k);let g=(E,D,F,z=k)=>{let I=i.createElement(E);return D&&(I.id="motion-"+D),I.textContent=F,z.append(I),I},x=g("button","toggle","");x.type="button";function b(E,D,F){let z=g("select",E,"",g("label","",D+" "));for(let[I,N]of F)g("option","",N,z).value=I;z.onchange=()=>L({[E]:z.value})}let p=Q[t]===j;b("weather",p?"Weather":"Air",Q[t].map(E=>[E,{clear:"Clear",mist:"Mist",rain:"Rain",fire:"Firelight",dust:"Dust",still:"Still"}[E]])),b("quality","Detail",[["full","Full"],["lite","Lightweight"]]);let w;if(p){let E=g("label","",""),D=g("input","day","",E);D.type="checkbox",w=g("span",""," Local sky preview",E),D.onchange=()=>L({day:D.checked})}let y=g("small","hint","");y.style.width="100%";let u,v,m=!1,A,M,C=!1;function P(E){E!==A&&(y.textContent=A=E)}function q(){a.cancelAnimationFrame(u),a.clearTimeout(v),u=void 0,f.style.display="none",l.tick(0,!1)}function B(E){if(u=void 0,m||C||i.hidden||!l.read().playing)return;let D=Te(n(),a);if(!D){q(),P("Ready when you open a 3D view or relief."),v=a.setTimeout(O,170);return}let F=l.tick(E,!0);if(F){let{w:z,h:I,left:N,top:c}=D;if(s){let S=Math.min(a.devicePixelRatio||1,1.5,Math.sqrt(J[F.quality].pixels/(z*I))),T=Math.max(1,Math.floor(z*S)),X=Math.max(1,Math.floor(I*S)),ae=[N,c,z,I,T,X].join(",");ae!==M&&(M=ae,Object.assign(f.style,{left:N+"px",top:c+"px",width:z+"px",height:I+"px"}),f.width=T,f.height=X,s.setTransform(T/z,0,0,X/I,0,0)),f.style.display="block",We(s,z,I,F,h)}if(P(F.weather==="still"?"Ambient effects off.":"Motion follows this view only."),w&&F.hour!==null){let S=" Local sky preview · "+Math.floor(F.hour)+":"+String(Math.floor(F.hour*60)%60).padStart(2,"0");w.textContent!==S&&(w.textContent=S)}o(F)}O()}function O(){u===void 0&&!m&&!C&&!i.hidden&&l.read().playing&&(u=a.requestAnimationFrame(B))}function R(){if(m)return;q();let E=l.read();x.textContent=E.playing?"Pause motion":"Play motion",w&&E.hour===null&&(w.textContent=" Local sky preview"),E.playing||P(r.matches?"Paused · reduced motion enabled.":"Paused · play to see the selected effects."),O()}function L(E){m||(l.configure(E),R())}let H=()=>L({playing:!1}),$=()=>L({playing:!0});x.onclick=()=>l.read().playing?H():$();let G=()=>{r.matches&&H()},U=()=>{C=!0,q()},V=()=>{C=!1,R()};return a.addEventListener("beforeprint",U),a.addEventListener("afterprint",V),r.addEventListener("change",G),i.addEventListener("visibilitychange",R),R(),{pause:H,play:$,refresh:R,get state(){return l.read()},destroy(){m=!0,q(),a.removeEventListener("beforeprint",U),a.removeEventListener("afterprint",V),r.removeEventListener("change",G),i.removeEventListener("visibilitychange",R),f.remove(),k.remove()}}}function qe(e,t,n=0){let o=e.time;return e.weather==="still"?1:t?1+.085*Math.sin(7*o+n)+.052*Math.sin(13*o+n*2)+.028*Math.sin(19*o):(e.hour==null?1:.35+.75*Math.max(0,Math.sin(Math.PI*(e.hour-6)/12)))*(e.weather==="rain"?.8:1)*(.975+.025*Math.cos(o*.85))}function Be(e,t,n){let o=[];try{e.traverseVisible(i=>{i.isLight&&(o.push([i,i.intensity]),i.intensity*=qe(t,!!(i.isPointLight||i.isSpotLight),o.length))}),n()}finally{for(let[i,a]of o)i.intensity=a}}function be(e){let t,n=-1,o=0;function i(r,l,d){l&&d&&(t={renderer:r,scene:l,camera:d})}function a(r,l,d){if(d||!t||r.weather==="still"||r.time-n<(r.quality==="lite"?.24:.095))return;let{renderer:h,scene:f,camera:s}=t;h.domElement!==l||!l.isConnected||h.getContext().isContextLost()||(n=r.time,Be(f,r,()=>{h.render(f,s),e(h),o++}))}return{capture:i,step:a,get frames(){return o}}}function ye(e){return e.slice(1).reduce((t,n,o)=>t+xe(e[o],n),0)}function xe(e,t){return Math.hypot(t.x-e.x,t.y-e.y,t.z-e.z)}function ve(e,t){if(!e.length||!Number.isFinite(t))throw new RangeError("Choose a reachable path and distance");if(e.length===1)return{...e[0],yaw:0};let n=0;for(let o=1;o<e.length;o++){let i=e[o-1],a=e[o],r=xe(i,a);if(!Number.isFinite(r)||i.x===a.x&&i.z===a.z)throw new RangeError("Leg needs horizontal travel");if(t<n+r||o===e.length-1){let l=Math.min(1,Math.max(0,(t-n)/r)),d=h=>l===0?i[h]:l===1?a[h]:i[h]+(a[h]-i[h])*l;return{x:d("x"),y:d("y"),z:d("z"),yaw:Math.atan2(a.x-i.x,i.z-a.z)}}n+=r}}function Ne({map:e,art:t,surface:n,currentSheet:o,available:i,onTick:a,finish:r}){if(re(e),document.querySelector("lm-presentation"))throw new Error("Duplicate presentation");let l=new Map;for(let u of e.sheets){let v=t[u.key];if(typeof v!="string"||!/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+=*$/.test(v))throw new Error("Missing offline player illustration");let m=new Image;m.src=v,l.set(u.key,m)}let d=document.createElement("lm-presentation"),h=d.attachShadow({mode:"open"});h.innerHTML=He,document.body.append(d);let f=u=>h.getElementById(u),s=f("settings"),k,g=!1,x=be(r),b=me({root:f("clock"),profile:e.profile,surface:n,onTick:u=>{document.querySelector("lm-display")||(x.step(u,n(),window.livingWalk.stats.active),a?.(u))}});function p(){let u=b.state.playing;u?window.livingWalk.play():window.livingWalk.pause(),f("motion").textContent=u?"Motion":"Motion off",f("motion").setAttribute("aria-label",u?"Motion settings":"Motion settings, paused"),f("motion").dataset.running=String(u),u||a?.(null)}p();let w=matchMedia("(prefers-reduced-motion: reduce)");w.addEventListener("change",p),f("motion-toggle").addEventListener("click",p),f("motion").onclick=()=>{f("warning").textContent="",s.showModal()},f("fold").onclick=()=>{let u=d.toggleAttribute("data-folded");f("fold").textContent=u?"Tools":"×",f("fold").setAttribute("aria-label",u?"Show tools":"Hide tools"),f("fold").setAttribute("aria-expanded",String(!u)),d.dispatchEvent(new CustomEvent("fold",{detail:u}))},f("done").onclick=()=>s.close();for(let u of["keydown","keypress","keyup"])h.addEventListener(u,v=>v.stopPropagation());f("present").onclick=()=>{let u=o?.()??e.sheets[0].key,v=l.get(u),m=window.innVisit?.()?.pose?.floor==="stair"?"Finish the stairs before choosing a player floor.":i&&!i()?"Discover the route before opening this map.":v?.naturalWidth?"":"Player drawing unavailable. Try again after the map loads.";if(m){f("warning").textContent=m,s.showModal();return}window.livingWalk.finish(),k=de({image:v,title:e.sheets.find(A=>A.key===u).title})};function y(){g||(g=!0,k?.(),b.destroy(),w.removeEventListener("change",p),d.remove())}return{motion:b,scene:x,destroy:y,pause(){b.pause(),p()},play(){b.play(),p()}}}function Oe(){fe()}var He=`<style>
:host{all:initial;font:14px/1.45 system-ui;color:#173c35}
*{box-sizing:border-box}
button,select{background:#fffcf1;color:#163e38;border:1px solid #8c9581;padding:8px 11px;border-radius:6px;font:inherit;cursor:pointer;min-height:36px}
button:focus-visible,select:focus-visible{outline:3px solid #ec932b;outline-offset:2px}
#dock{display:flex;gap:4px;position:fixed;z-index:2147483645;right:115px;bottom:10px}
#dock button{box-shadow:0 2px 7px #152c2850;font-weight:650;background:#113c36;color:#ffefc4;border:1px solid #abb995}
#dock #fold{border-radius:50%;min-width:36px;padding:0;font-size:19px}
:host([data-folded]) #dock{right:8px}
:host([data-folded]) #dock button:not(#fold){display:none}
:host([data-folded]) #dock #fold{font-size:14px;padding:4px 9px;border-radius:6px}
#dock #present{background:#f4c576;color:#142e2a;border-color:#6f5129}
#motion:before{content:"";display:inline-block;border-radius:50%;width:7px;height:7px;margin-right:6px;background:#abb3b0}
#motion[data-running=true]:before{background:#94dfbb}
button:hover{filter:brightness(1.1)}
dialog{margin:auto 12px auto auto;color:#183e38;background:#fff9e8;border:1px solid #bfa882;border-radius:14px;padding:22px;box-shadow:0 12px 60px #07181866;width:min(370px,94vw);max-height:90dvh}
dialog::backdrop{background:#10272255}
h2{font:29px Georgia;margin:0 0 20px}
h3{font:21px Georgia;margin:15px 0 4px}
#warning{color:#962e17}
#done{float:right}
p{margin:.45em 0}
@media(max-width:430px){#dock{right:109px}#dock button{font-size:13px;padding:7px 8px;height:38px}}
@media(max-width:345px){#dock{bottom:56px;right:10px}}
@media screen{#dock{position:static;align-items:center}#dock button{min-height:40px}#dock #fold{min-width:40px}}
@media print{:host{display:none}}
</style>
<div id="dock"><button id="fold" aria-label="Hide tools" aria-expanded="true">×</button><button id="present" aria-haspopup="dialog">DM mode</button><button id="motion" aria-haspopup="dialog">Motion</button></div>
<dialog id="settings" aria-labelledby="head"><button id="done">Done</button>
<h2 id="head">Scene motion</h2><p id="warning" role="status"></p><div id="clock"></div>
<h3>Present a map</h3><p>DM mode starts covered. Paint on the original drawing, check the preview and send only what the party can see. Changes to the live scene stay private.</p>
<p>Share only the player window. Use Blackout to darken it immediately.</p></dialog>`;return Ae(Ge);})();
