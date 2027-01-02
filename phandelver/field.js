(()=>{
function legs(city) {
  let distance=0
  return city.route.slice(1).map(([x,y,z],i)=>{
    const [a,b,c]=city.route[i]
    const length=Math.hypot(x-a,y-b,z-c)
    const start=distance
    distance+=length
    if (!Number.isFinite(distance) || distance<=start || (x===a && z===c))
      throw new RangeError('route leg '+i+' needs finite horizontal travel')
    return {from:[a,b,c],to:[x,y,z],length,start,end:distance,yaw:Math.atan2(x-a,c-z)}
  })
}

const mix = (a,b,t) => t===0 ? a : t===1 ? b : a+(b-a)*t
function point(city,t) {
  if (!Number.isFinite(t) || t<0 || t>1) throw new RangeError('walk fraction must be in [0,1]')
  const path=legs(city), last=path.at(-1)
  const distance=t*last.end
  const {from:[a,b,c],to:[x,y,z],start,length,yaw}=path.find(l=>t<l.end/last.end) ?? last
  const f=t===1 ? 1 : Math.max(0, Math.min(1,(distance-start)/length))
  return {x:mix(a,x,f),y:mix(b,y,f),z:mix(c,z,f),yaw}
}

const lines={"atlas": ["The river mouth to town", [[201, 0, 346], [247, 0, 379], [308, 0, 470], [343, 0, 511], [353, 0, 577], [442, 0, 568], [523, 0, 550], [532, 0, 596], [559, 0, 633]]], "neverwinter": ["River steps to south road", [[56, 0, 0], [56, 0, 42], [63, 0, 65], [63, 0, 88]]], "wilds": ["West to east ruts", [[0, 0, 62], [29, 0, 64], [54, 0, 55], [85, 0, 53], [120, 0, 45]]], "ambush": ["Through the wooded bend", [[0, 0, 77.5], [24, 0, 77.5], [29, 0, 75], [40, 0, 55], [45, 0, 52.5], [102.5, 0, 52.5], [160, 0, 47.5]]], "goblin-trail": ["From the bend into the woods", [[78, 0, 86], [69, 0, 70], [50, 0, 61], [44, 0, 46], [34, 0, 38], [23, 0, 33], [16, 0, 15], [5, 0, 0]]], "hideout": ["West approach to cave mouth", [[37.5, 0, 87.5], [46, 0, 76], [56, 0, 71], [61, 0, 60]]], "phandalin": ["Green to the inn sign", [[401, 0, 318], [424, 0, 312], [427.968, 0, 311.776], [433.344, 0, 311.328], [439.93600000000004, 0, 310.992], [447.552, 0, 311.104], [456, 0, 312], [460.66392318244175, 0, 313.0068587105624], [465.06447187928666, 0, 314.40054869684496], [469.48148148148147, 0, 316.0740740740741], [470.01779781669126, 0, 316.28416772578277], [474.9442458992863, 0, 307.751309345878], [477.9442458992863, 0, 302.5551569231713]]], "stonehill": ["Common room to upper passage", [[2.5, 0, 22.5], [36, 0, 22.5], [36, 0, 37.5], [46, 0, 37.5], [46, 0, 35], [46, 10, 20], [46, 10, 17.5], [36, 10, 17.5]]], "redbrand": ["Upper landing to cellar", [[152.5, 15, 72.5], [122.5, 0, 72.5], [112.5, 0, 72.5]]], "conyberry": ["Across the ruined village", [[8, 0, 66], [39, 0, 61], [65, 0, 62], [80, 0, 62], [95, 0, 62], [126, 0, 64], [152, 0, 58]]], "agatha": ["The old path to the couch", [[42, 0, 55], [35, 0, 48], [26, 0, 44], [26, 0, 37], [26, 0, 31.5], [24.4, 0, 25.5], [23, 0, 19], [22, 0, 12]]], "owl": ["Ridge to western breach", [[62.5, 8.452165959703827, 102.5], [55, 6.678931420759016, 97.5], [47.5, 3.278898066800411, 92.5], [40, 0.6107974559050583, 87.5], [32.5, 0.0, 82.5]]], "thundertree": ["From the warning to the square", [[6, 0, 32], [22, 0, 36], [40, 0, 35], [57, 0, 36], [73, 0, 42], [90, 0, 50], [98, 0, 65], [100, 0, 85], [109, 0, 103], [136, 0, 106]]], "tor": ["Ridge to the cave mouth", [[22.5, 16.625, 62.5], [73, 7.03, 62.5], [110, 0, 62.5], [160, 0, 62.5], [172.5, 0, 62.5]]], "castle": ["West verge to the terrace", [[-22, -6, 50], [12, 0, 50], [31, 0, 44]]], "wave": ["Entrance cave to the rope", [[62.5, 0, 382.5], [62.5, 0, 367.5], [72.5, 0, 357.5], [77, 0, 345]]]};
const key=document.documentElement.dataset.map,base=new URL('.',document.currentScript.src);
const url=p=>new URL(p,base).href;
const host=document.createElement('ph-tools');
document.body.append(host);
const s=host.attachShadow({mode:'open'});
s.innerHTML=`<style>
:host{all:initial;display:block;font:15px/1.45 system-ui;color:#142f31}
*{box-sizing:border-box}
button,select{padding:.55em .75em;border:1px solid #8d977e;border-radius:6px;background:#fffbee;color:#173835;cursor:pointer;font:inherit}
button:disabled{opacity:.55;cursor:auto}
button:hover:enabled{color:white;background:#265748}
#open{position:fixed;bottom:10px;right:10px;z-index:2147483646;background:#113c36;color:#ffefc4;box-shadow:0 1px 7px #09160959;font-weight:bold;font-size:14px}
dialog{margin:auto 12px auto auto;background:#fff8e8;color:#142f31;border-radius:12px;box-shadow:0 15px 90px #10221ed9;border:1px solid #91744f;padding:20px;max-height:90dvh;width:min(410px,calc(100vw - 24px));overscroll-behavior:contain}
dialog::backdrop{background:#00181155}
#close{float:right}
h2,h3{font:26px Georgia;margin:4px 0 10px}h3{font-size:20px}
p{margin:6px 0 12px}a{color:#7e381b}article,section,nav{border-top:1px solid #ccbda5;padding-top:12px;margin-top:14px}
svg{background:#f2e7cd;width:100%;border-radius:6px}input{width:100%;accent-color:#a13c1f}small{display:block;font-size:12px;margin-top:10px}
section button,section select{font-size:14px;margin:3px 4px 3px 0}output{display:block;font-variant-numeric:tabular-nums}
@media print{:host{display:none}}
</style>
<button id="open" aria-haspopup="dialog">✧ Field kit</button>
<dialog aria-label="Phandelver field kit"><button id="close">Close</button><h2>Field kit</h2><a id="back">Phandelver maps</a> · <a href="${url('changelog.html')}">1.0 changes</a>
<div id="survey"></div><section id="recover"></section>
<nav>Game master views may reveal secrets. <a id="log">Trail journal</a> · <a id="book">Encounters</a></nav>
<small>Unofficial Fan Content permitted under the <a href="https://company.wizards.com/en/legal/fancontentpolicy">Fan Content Policy</a>. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.</small>
</dialog>`;
const $=q=>s.querySelector(q), d=$('dialog');
$('#open').onclick=()=>{
 const p=document.querySelector('select#party')?.value||document.querySelector('button#party')?.innerText.match(/Party ([AB])/)?.[1]||new URLSearchParams(location.search).get('party');
 for(const [id,path] of [['back',''],['log','campaign/'],['book','encounters/']])$('#'+id).href=url(path+'index.html?party='+(p==='B'?'B':'A'));
 d.showModal()
};
$('#close').onclick=()=>d.close();
for(const k of ['keydown','keyup','keypress'])s.addEventListener(k,e=>e.stopPropagation());
if(lines[key]){
 const [title,route]=lines[key],city={route},path=legs(city),end=path.at(-1).end,
 unit=key==='atlas'?'chart units':'ft',flat=route.every(p=>p[1]===0);
 $('#survey').innerHTML=`<article><label>${key==='atlas'?'Relief':'3D finish'} <select id="look"><option value="full">Lantern light</option><option value="lite">Lightweight</option><option value="original">Original</option></select></label></article>
 <article><h3>${title}</h3><svg viewBox="0 0 340 115" aria-label="North-up survey line"><path stroke="#245347" stroke-width="3" fill="none"/><circle r="6" stroke="white" stroke-width="2" fill="#ae4424"/><text x="310" y="22" fill="#665129">N ↑</text></svg>
 <input type="range" id="ruler" value="0" min="0" max="1000" aria-label="Distance along the survey">
 <output></output><small>${flat?'Plan distance':'Distance including rise'} along an illustrative line on the initial layout. Measuring here leaves the party in place. Check access on the map.</small></article>`;
 const xs=route.map(a=>a[0]),zs=route.map(a=>a[2]),minX=Math.min(...xs),minZ=Math.min(...zs),w=Math.max(...xs)-minX,h=Math.max(...zs)-minZ,k=Math.min(269/w,86/h);
 const X=x=>150+(x-minX-w/2)*k,Z=z=>57+(z-minZ-h/2)*k;
 $('path').setAttribute('d','M'+route.map(([x,y,z])=>[X(x),Z(z)].join(',')).join(' L'));
 const draw=()=>{
  const t=+$('#ruler').value/1000,{x,y,z,yaw}=point(city,t);
  $('circle').setAttribute('cx',X(x));$('circle').setAttribute('cy',Z(z));
  $('output').textContent=(end*t).toFixed(1)+' / '+end.toFixed(1)+' '+unit+' · '+Math.round((yaw*180/Math.PI+360)%360)%360+'°'+(flat?'':' · height '+y.toFixed(1)+' ft')
 };
 $('#ruler').oninput=draw;draw();
 $('#look').onchange=e=>phLight.set(e.target.value)
}
if(key!=='encounters')phState.mount($('#recover'));else $('#recover').remove();

})();