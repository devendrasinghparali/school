const SUBJ={hi:'हिंदी',en:'अंग्रेज़ी',ma:'गणित',ev:'पर्यावरण अध्ययन',sc:'विज्ञान',ss:'सामाजिक विज्ञान',sa:'संस्कृत'};
const EXAMS=['त्रैमासिक','अर्धवार्षिक','वार्षिक'];
const subjOf=c=>+c<=5?['hi','en','ma','ev']:['hi','en','ma','sc','ss','sa'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opts=(a,ph)=>`<option value="">${ph}</option>`+a.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('');
const kk=(c,s,e)=>`${c}_${s}_${e}`;
function page(on,cb){
  document.body.insertAdjacentHTML('afterbegin',`<header><h1>सीखने के प्रतिफल | GMS HARIPURA</h1><nav>${[['pratifal-master.html','मास्टर सेटअप'],['pratifal-entry.html','अंक भरें'],['pratifal-report.html','रिपोर्ट'],['../home.html','होम']].map(([h,t])=>`<a href="${h}"${h==on?' class="on"':''}>${t}</a>`).join('')}<button id="out">लॉगआउट</button></nav></header>`);
  $('out').onclick=async()=>{await auth.signOut();location.href='../index.html'};
  auth.onAuthStateChanged(u=>u?cb(u):location.href='../index.html');
}
function bar(cb){
  const c=$('c'),s=$('s'),e=$('e');
  c.innerHTML=opts([3,4,5,6,7,8].map(x=>[x,'कक्षा '+x]),'कक्षा');
  s.innerHTML=opts([],'विषय');
  e.innerHTML=opts(EXAMS.map(x=>[x,x]),'परीक्षा');
  const go=()=>{if(c.value&&s.value&&e.value)cb(c.value,s.value,e.value)};
  c.onchange=()=>{s.innerHTML=opts(c.value?subjOf(c.value).map(k=>[k,SUBJ[k]]):[],'विषय');go()};
  s.onchange=e.onchange=go;
}
async function outcomes(c,s){
  const l=(LO_DATA[c+'_'+s]||[]).map(([code,text])=>({code,text}));
  const d=await db.collection('lo_outcomes').doc(c+'_'+s).get();
  if(d.exists)l.push(...d.data().list);
  return l;
}
async function cfg(){
  const d=await db.collection('lo_settings').doc('main').get();
  return{hi:70,lo:40,...(d.exists?d.data():{})};
}
const chip=(p,g)=>{const[t,k]=p>=g.hi?['प्राप्त','ok']:p>=g.lo?['आंशिक','pt']:['अप्राप्त','no'];return`<span class="chip ${k}">${t}</span>`};
const stOf=(p,g)=>p>=g.hi?0:p>=g.lo?1:2;
