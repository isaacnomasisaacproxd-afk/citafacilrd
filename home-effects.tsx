// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck: animaciones que manipulan el DOM directamente
"use client";

import { useEffect } from "react";

export function HomeEffects() {
  useEffect(() => {
    const root = document.querySelector(".hm");
    if (!root) return;
    const ac = new AbortController();
    let alive = true, renderer = null, timer = 0;
    const observers = [];
    const addEventListener = (type, fn, options) => window.addEventListener(type, fn, { ...options, signal: ac.signal });
    const requestAnimationFrame = (fn) => alive && window.requestAnimationFrame(fn);
    const setInterval = (fn, ms) => (timer = window.setInterval(fn, ms));
    const IntersectionObserver = function (fn, options) {
      const io = new window.IntersectionObserver(fn, options);
      observers.push(io);
      return io;
    };
const T=[
['n','Comparte tu enlace','Tu página muestra servicios, profesionales y horarios disponibles.','#0F3D47','#F5F8FA'],
['c','Reserva desde el celular','Tus clientes eligen el servicio y la hora que les conviene.','#F59E7B','#0F3D47'],
['n','Organiza tu día','Consulta la agenda, confirma pagos y mantén tus horarios al día.','#c9dbe0','#0F3D47'],
['n','Coordina tu equipo','Asigna servicios y horarios a cada profesional.','#1d5663','#F5F8FA']];
const $=s=>root.querySelector(s),calm=matchMedia('(prefers-reduced-motion:reduce)');
const vt=f=>document.startViewTransition&&!calm.matches?document.startViewTransition(f):(f(),null);
const tiles=[...root.querySelectorAll('.tile')];
root.querySelectorAll('nav.f button').forEach(b=>b.onclick=()=>vt(()=>{
 root.querySelectorAll('nav.f button').forEach(o=>o.setAttribute('aria-pressed',o===b));
 tiles.forEach(t=>{t.classList.remove('hin');t.hidden=b.dataset.f!=='all'&&t.dataset.f!==b.dataset.f})
}));
let from;
tiles.forEach(el=>el.onclick=()=>{
 from=el;const n=el.style.viewTransitionName,t=T[el.dataset.i];
 vt(()=>{el.style.viewTransitionName='none';$('#dt').textContent=t[1];$('#dp').textContent=t[2];$('#dlg').style.viewTransitionName=n;$('#dlg').showModal()})
});
function close(){const d=$('#dlg');const r=vt(()=>{d.close();d.style.viewTransitionName='';from.style.viewTransitionName='t'+from.dataset.i});r||from.focus()}
$('#x').onclick=close;$('#dlg').oncancel=e=>{e.preventDefault();close()};
const links=[...$('#dock').children];
$('#dock').onpointermove=e=>{if(calm.matches||e.pointerType!=='mouse')return;links.forEach(a=>{const r=a.getBoundingClientRect(),d=Math.abs(e.clientX-r.x-r.width/2);a.style.setProperty('--s',1+Math.max(0,1-d/120)*.35)})};
$('#dock').onpointerleave=()=>links.forEach(a=>a.style.removeProperty('--s'));
addEventListener('scroll',()=>$('#bar').style.transform=`scaleX(${scrollY/(document.documentElement.scrollHeight-innerHeight)||0})`,{passive:true});
if(!calm.matches&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target)}}),{threshold:.1});root.querySelectorAll('.rv').forEach(s=>io.observe(s))}else root.querySelectorAll('.rv').forEach(s=>s.classList.add('on'));
root.querySelectorAll('.opts button').forEach(b=>b.onclick=()=>vt(()=>{[...b.parentNode.children].forEach(o=>o.setAttribute('aria-pressed',o===b));$(b.parentNode.dataset.k==='s'?'#ts':'#th').textContent=b.textContent;$('#te').textContent='Demostración: no se crea ninguna cita.'}));
$('#ok').onclick=()=>{vt(()=>$('#te').textContent='✓ Así se vería tu confirmación.');if(!calm.matches)$('.ticket').animate([{transform:'perspective(800px) rotateY(0)'},{transform:'perspective(800px) rotateY(360deg)'}],{duration:900,easing:'cubic-bezier(.2,.8,.2,1)'})};
addEventListener('pointerdown',e=>{const b=e.target.closest('.btn');if(!b||calm.matches)return;const r=b.getBoundingClientRect(),i=document.createElement('i');i.className='rip';i.style.left=e.clientX-r.left+'px';i.style.top=e.clientY-r.top+'px';b.append(i);setTimeout(()=>i.remove(),600)});

(async()=>{const no=()=>root.classList.add('no3d');const net=navigator.connection;if(net?.saveData||/2g/.test(net?.effectiveType??'')||(navigator.deviceMemory??8)<=2)return no();
await new Promise((done)=>{const idle=()=>window.requestIdleCallback?window.requestIdleCallback(done,{timeout:1500}):window.setTimeout(done,300);if(document.readyState==='complete')idle();else addEventListener('load',idle,{once:true})});if(!alive)return;
const T=await new Promise((done)=>{if(window.THREE)return done(window.THREE);const tag=document.createElement('script');tag.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';tag.onload=()=>done(window.THREE);tag.onerror=()=>done(null);document.head.append(tag)});if(!T)return no();if(!alive)return;const c=$('#gl');let r;try{r=new T.WebGLRenderer({canvas:c,antialias:true,alpha:true})}catch(e){return no()}
renderer=r;
c.addEventListener('webglcontextlost',no);
r.setPixelRatio(Math.min(devicePixelRatio,window.innerWidth<761?1.5:2));
const sc=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.1,60),g=new T.Group();cam.position.z=15;sc.add(g,new T.AmbientLight(0x7fa8b0,.6));
const L=(col,i,x,y,z)=>{const l=new T.PointLight(col,i);l.position.set(x,y,z);sc.add(l)};L(0xffffff,1,5,6,8);L(0xF59E7B,1.2,-6,-3,4);L(0x3fd0e0,1,6,-4,-2);
const M=col=>new T.MeshStandardMaterial({color:col,metalness:.45,roughness:.22}),P=M(0xF59E7B),D=M(0x17606f),I=M(0xF5F8FA);
const add=(geo,m,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
const rings=[add(new T.TorusGeometry(2.1,.2,20,90,4.6),P,-1,1.4,0),add(new T.TorusGeometry(1.55,.14,20,90,5),I,-1,1.4,.3),add(new T.TorusGeometry(3,.32,20,90,3.4),D,1,-.3,-1)];
const hand=add(new T.BoxGeometry(.14,1.3,.14),I,-1,1.4,.5);hand.geometry.translate(0,.65,0);
const tube=(pts,w,m)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),90,w,14),m,0,0,0);
tube([[-1,0,0],[.6,.2,1],[2,-1,.2],[3.6,-.6,.8],[4.5,1,0]],.3,P);tube([[-3,-2.6,0],[-.5,-1.6,1],[1.8,-2.8,0],[5,-1.8,-.5]],.18,D);tube([[-3.5,3,-1],[0,3.3,0],[3,2.2,.5],[5.5,3,-1]],.07,I);
add(new T.CylinderGeometry(.09,.09,4.6,16),I,-1,-1,0);
const discs=[P,D,I,P].map((m,i)=>add(new T.CylinderGeometry(.75-i*.06,.75-i*.06,.22,40),m,-1,-.6-i*.6,0));
const ball=add(new T.SphereGeometry(.28,32,32),I,0,0,0),path=new T.CatmullRomCurve3([[-1,.3,.4],[.6,.5,1.3],[2,-.7,.5],[3.6,-.3,1.1],[4.5,1.3,.3]].map(p=>new T.Vector3(...p)));
let mx=0,my=0;addEventListener('touchmove',e=>{mx=e.touches[0].clientX/innerWidth-.5;my=e.touches[0].clientY/innerHeight-.5},{passive:true});addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5});
let seen=true;const watch=new window.IntersectionObserver(([e])=>{seen=e.isIntersecting});watch.observe(c);observers.push(watch);
const draw=ms=>{const t=calm.matches?0:ms/1000,w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.floor(w*r.getPixelRatio())){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
g.scale.setScalar(Math.min(1,w/h));rings.forEach((o,i)=>o.rotation.z=t*(i%2?-.4:.25)+i);hand.rotation.z=-t;discs.forEach((o,i)=>o.position.y=-.6-i*.6+Math.sin(t*2+i)*.14);ball.position.copy(path.getPoint((t*.25)%1));
if(!calm.matches){g.rotation.y+=(mx*.6-.2+scrollY*.0016-g.rotation.y)*.05;g.position.y=Math.sin(t)*.18;g.rotation.x+=(my*.35-g.rotation.x)*.05}if(seen)r.render(sc,cam);if(!calm.matches)requestAnimationFrame(draw)};requestAnimationFrame(draw)})();

if(!calm.matches){
const fx=[...root.querySelectorAll('.facts>*,.sheet>*,.row>*,.card span,.steps li,.demo>*,h2.t,footer>*')];
fx.forEach((el,i)=>{el.classList.add('fx');el.style.setProperty('--dx',(i%2?30:-30)+'px');el.style.transitionDelay=(window.innerWidth<761?0:(i%4)*.06)+'s'});
const see=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('on');see.unobserve(e.target)}}),{rootMargin:'0px 0px 10% 0px'});fx.forEach(el=>see.observe(el));
const glow=document.createElement('div');glow.className='glow';root.append(glow);
let wait=false;const move=()=>{wait=false;const h=innerHeight;
root.querySelectorAll('.pic').forEach((p,i)=>{const r=p.getBoundingClientRect(),k=(r.top+r.height/2-h/2)/h;p.style.setProperty('--gx',50+k*(i%2?-90:90)+'%');if(innerWidth>760)p.style.translate='0 '+k*-24+'px';else p.style.scale=1-Math.min(Math.abs(k),1)*.07});
$('.mq').style.translate=(-scrollY*.08%200)+'px';$('.hx h1').style.translate='0 '+Math.min(scrollY,600)*.12+'px'};
addEventListener('scroll',()=>{if(!wait){wait=true;requestAnimationFrame(move)}},{passive:true});move();
addEventListener('pointermove',e=>{glow.style.opacity=1;glow.style.transform=`translate(${e.clientX}px,${e.clientY}px)`;
const el=e.target.closest('.pic,.panel,.biz,.facts>*,.cta,.find .btn');if(!el||e.pointerType!=='mouse')return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5,small=r.width<260;
el.style.transform=small?`translate(${x*10}px,${y*8}px)`:`perspective(900px) rotateX(${-y*7}deg) rotateY(${x*7}deg)`;el.onpointerleave=()=>el.style.transform=''});
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')glow.style.opacity=0});addEventListener('pointercancel',()=>glow.style.opacity=0);
}

(()=>{const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santo_Domingo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}),clk=$('#clk');
let first=true;const tick=()=>{const box=clk.getBoundingClientRect();if(!first&&(box.bottom<0||box.top>window.innerHeight))return;first=false;const d=new Date(),[h,m,sec]=fmt.format(d).split(':').map(Number),f=calm.matches?0:d.getMilliseconds()/1000,S=sec+f;
$('#ss').style.setProperty('--a',S*6+'deg');$('#mm').style.setProperty('--a',(m+S/60)*6+'deg');$('#hh').style.setProperty('--a',(h%12+m/60)*30+'deg');
$('#now').textContent=d.toLocaleTimeString('es-DO',{timeZone:'America/Santo_Domingo',hour:'numeric',minute:'2-digit',second:'2-digit'})};tick();setInterval(tick,calm.matches?1000:50);
if(calm.matches)return;
const aim=(x,y)=>{const r=clk.getBoundingClientRect(),c=v=>Math.max(-1,Math.min(1,v));clk.style.setProperty('--ry',c((x-r.left-r.width/2)/400)*35+'deg');clk.style.setProperty('--rx',-c((y-r.top-r.height/2)/400)*30+'deg')};
addEventListener('pointermove',e=>aim(e.clientX,e.clientY));
addEventListener('touchmove',e=>aim(e.touches[0].clientX,e.touches[0].clientY),{passive:true});
})();

    return () => {
      alive = false;
      ac.abort();
      window.clearInterval(timer);
      observers.forEach((io) => io.disconnect());
      renderer?.dispose();
      root.querySelector(".glow")?.remove();
    };
  }, []);
  return null;
}
