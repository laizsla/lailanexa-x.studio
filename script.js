const views=[
 {n:1,label:"Three-quarter perspective",kicker:"Layered outer shell",title:"Purposeful curves.",text:"Sweeping surfaces and recessed lighting form a distinct visual identity while keeping the exterior compact and cohesive."},
 {n:2,label:"Alternate perspective",kicker:"Recessed LED lighting",title:"A distinct light signature.",text:"Pink recessed light channels accent the shell and express the proposed status-lighting system."},
 {n:3,label:"Side view",kicker:"Ventilation and wheels",title:"Form meets function.",text:"A series of elongated slots is integrated into the side panel, while the wheel housing maintains the compact profile."},
 {n:4,label:"Front view",kicker:"Central sensor array",title:"A focus on sensing.",text:"Three circular sensor details are aligned on the central strip, framed by balanced lighting and symmetrical surfaces."},
 {n:5,label:"Rear view",kicker:"Perforated ventilation panel",title:"Airflow, integrated.",text:"The perforated rear panel introduces a functional detail into the organic silhouette, supporting the intended internal airflow."}
];
let active=0;
const options=[...document.querySelectorAll(".view-option")];
const activeImage=document.querySelector("#active-view");
function selectView(i){
 active=(i+views.length)%views.length;const v=views[active];
 activeImage.src="assets/NEXA-X-enhanced-"+v.n+".webp";
 activeImage.alt="NEXA-X "+v.label.toLowerCase();
 document.querySelector("#angle-index").textContent=String(active+1).padStart(2,"0")+" / "+String(views.length).padStart(2,"0");
 document.querySelector("#view-label").textContent=v.label;
 document.querySelector("#detail-kicker").textContent=v.kicker;document.querySelector("#detail-title").textContent=v.title;document.querySelector("#detail-text").textContent=v.text;
 options.forEach((b,n)=>{b.classList.toggle("selected",n===active);b.setAttribute("aria-pressed",String(n===active));});
}
options.forEach((b,i)=>b.addEventListener("click",()=>selectView(i)));
document.querySelector("#prev-view").addEventListener("click",()=>selectView(active-1));
document.querySelector("#next-view").addEventListener("click",()=>selectView(active+1));
const tabs=[...document.querySelectorAll(".process-tab")];
function switchTab(tab,focus=false){
 tabs.forEach(t=>{let isCurrent=t===tab;t.classList.toggle("current",isCurrent);t.setAttribute("aria-selected",String(isCurrent));t.tabIndex=isCurrent?0:-1;document.getElementById(t.dataset.panel).hidden=!isCurrent;});if(focus)tab.focus()
}
tabs.forEach((t,i)=>{t.addEventListener("click",()=>switchTab(t));t.addEventListener("keydown",e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();switchTab(tabs[(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length],true)}})});
switchTab(tabs[0]);
const menu=document.querySelector(".menu-toggle"), nav=document.querySelector("#site-nav");
function closeMenu(){nav.classList.remove("open");menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Open menu")}
menu.addEventListener("click",()=>{if(nav.classList.contains("open"))closeMenu();else{nav.classList.add("open");menu.setAttribute("aria-expanded","true");menu.setAttribute("aria-label","Close menu")}});
nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",closeMenu));document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu()});

// Drag among the supplied renders; these are discrete views rather than 3D geometry.
const stage = document.querySelector(".view-stage");
let pointer = null, dragStart = 0, dragIndex = 0;
stage.addEventListener("pointerdown", e => {
 if(e.button!==0 || pointer!==null)return;
 pointer=e.pointerId; dragStart=e.clientX; dragIndex=active;
 stage.setPointerCapture(e.pointerId); stage.classList.add("dragging");
});
stage.addEventListener("pointermove", e => {
 if(pointer!==e.pointerId)return;
 const steps=Math.trunc((dragStart-e.clientX)/55);
 const n=((dragIndex+steps)%views.length+views.length)%views.length;
 if(n!==active)selectView(n);
});
function stopDrag(e){if(pointer!==e.pointerId)return;pointer=null;stage.classList.remove("dragging");if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId)}
stage.addEventListener("pointerup",stopDrag);stage.addEventListener("pointercancel",stopDrag);stage.addEventListener("lostpointercapture",stopDrag);
stage.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();selectView(active+(e.key==="ArrowRight"?1:-1))}});
