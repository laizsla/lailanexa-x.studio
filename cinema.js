const sceneData=[
 {kicker:"The concept",title:"Detecting<br><em>the unseen.</em>",desc:"An autonomous household monitoring robot concept, brought to life through its real CAD geometry.",detail:"Scroll to watch the form transform.",caption:"Assembled exterior",side:"left",x:19,yaw:.65,pitch:.22,zoom:1.04,explosion:0},
 {kicker:"Organic surface design",title:"Sculpted<br>to <em>fit.</em>",desc:"Sweeping surfaces, integrated ventilation and a compact wheeled housing create a cohesive silhouette.",detail:"Side profile and surface form.",caption:"Side and top geometry",side:"right",x:-20,yaw:1.7,pitch:.28,zoom:1.13,explosion:0},
 {kicker:"Sensing & interaction",title:"Focus on<br><em>the details.</em>",desc:"A centralised sensor array and recessed pink lighting express the robot’s intended sensing and status-alert functions.",detail:"Three circular sensor details.",caption:"Front sensor strip",side:"left",x:20,yaw:0,pitch:.08,zoom:1.26,explosion:0},
 {kicker:"CAD anatomy",title:"Every detail,<br><em>revealed.</em>",desc:"The original side panels, trim and central sensing details move outward around the main housing.",detail:"The main housing remains intact as one solid body.",caption:"Exploded CAD-body study",side:"left",x:19,yaw:.76,pitch:.29,zoom:.82,explosion:1},
 {kicker:"Refined external form",title:"Together,<br><em>by design.</em>",desc:"The body returns to its assembled form: a distinctive combination of organic geometry, metallic styling and a recognisable light signature.",detail:"Explore the model freely in the interactive viewer.",caption:"Reassembled exterior",side:"right",x:-19,yaw:2*Math.PI+.65,pitch:.22,zoom:1.05,explosion:0}
];
const section=document.querySelector("#cinema-scroll"),stage=document.querySelector("#cinema-stage"),copy=document.querySelector("#cinema-copy"),buttons=[...document.querySelectorAll("[data-scene]")],bar=document.querySelector("#cinema-progress"),next=document.querySelector("#cinema-next");
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
let lastScene=-1,request=0;const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
function headerHeight(){return document.querySelector(".site-header").offsetHeight}
function distance(){return Math.max(1,section.offsetHeight-stage.offsetHeight)}
function updateSceneCopy(index){
 const s=sceneData[index];
 if(index===lastScene)return;
 lastScene=index;copy.dataset.side=s.side;document.querySelector("#cinema-kicker").textContent=s.kicker;document.querySelector("#cinema-title").innerHTML=s.title;document.querySelector("#cinema-desc").textContent=s.desc;document.querySelector("#cinema-detail").textContent=s.detail;document.querySelector("#cinema-model-caption").textContent=s.caption;
 copy.classList.remove("scene-in");requestAnimationFrame(()=>copy.classList.add("scene-in"));
 buttons.forEach((b,i)=>{b.classList.toggle("active",i===index);if(i===index)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current")});
 next.innerHTML=index===sceneData.length-1?"Explore the project <span class='down'></span>":"Next scene <span class='down'></span>";next.setAttribute("aria-label",index===sceneData.length-1?"Continue to project links":"Next scene")
}
function animate(){
 request=0;const p=clamp((headerHeight()-section.getBoundingClientRect().top)/distance(),0,1);
 const scaled=p*(sceneData.length-1),index=Math.min(sceneData.length-1,Math.round(scaled)),from=Math.min(sceneData.length-1,Math.floor(scaled)),to=Math.min(sceneData.length-1,from+1),t=reduced.matches?Math.round(scaled)-from:smooth(scaled-from);
 const a=sceneData[from],b=sceneData[to],pose={yaw:lerp(a.yaw,b.yaw,t),pitch:lerp(a.pitch,b.pitch,t),zoom:lerp(a.zoom,b.zoom,t),explosion:lerp(a.explosion,b.explosion,t)};
 // Shift the metallic model itself across the viewport between story beats.
 stage.style.setProperty("--model-x",lerp(a.x,b.x,t).toFixed(2)+"%");
 bar.style.width=(p*100).toFixed(2)+"%";
 updateSceneCopy(index);document.dispatchEvent(new CustomEvent("nexa-cinema-pose",{detail:pose}))
}
function queue(){if(!request)request=requestAnimationFrame(animate)}
function go(index){
 const top=section.getBoundingClientRect().top+window.scrollY-headerHeight();
 window.scrollTo({top:top+distance()*index/(sceneData.length-1),behavior:reduced.matches?"instant":"smooth"})
}
buttons.forEach(b=>b.addEventListener("click",()=>go(Number(b.dataset.scene))));
next.addEventListener("click",()=>{if(lastScene===sceneData.length-1){document.querySelector(".cinema-end").scrollIntoView({behavior:reduced.matches?"instant":"smooth"});}else go(lastScene+1)});
window.addEventListener("scroll",queue,{passive:true});window.addEventListener("resize",queue,{passive:true});window.addEventListener("load",queue);reduced.addEventListener("change",queue);queue();
