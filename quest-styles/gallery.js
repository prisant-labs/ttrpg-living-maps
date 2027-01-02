const picker=document.getElementById('party');
const requested=new URLSearchParams(location.search).get('party');
let saved;
try{saved=localStorage.getItem('living-maps:styles-preview:1:desk')}catch{}
picker.value=(requested||saved)==='B'?'B':'A';
function activate(){
 for(const a of document.querySelectorAll('a[data-party]'))a.search='?party='+picker.value;
 try{localStorage.setItem('living-maps:styles-preview:1:desk',picker.value)}catch{}
}
picker.onchange=()=>{activate();history.replaceState(null,'','?party='+picker.value+location.hash)};
activate();
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
 for(const other of document.querySelectorAll('[data-mode]'))other.setAttribute('aria-pressed',String(other===b));
 for(const img of document.querySelectorAll('img[data-key]')){
  img.src='plates/'+img.dataset.key+'-'+b.dataset.mode+'.jpg';
  img.alt=img.closest('article').querySelector('h3').textContent+' · '+(img.dataset.key==='atlas'&&b.dataset.mode==='walk'?'Close-up':b.textContent);
  img.parentNode.hash=b.dataset.mode
 }
};