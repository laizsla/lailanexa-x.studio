(() => {
  const section=document.querySelector('#campaign');
  const scroll=document.querySelector('#campaign-scroll');
  const sticky=scroll?.querySelector('.campaign-sticky');
  const stage=document.querySelector('#campaign-stage');
  if(!section || !scroll || !sticky || !stage) return;
  const buttons=[...section.querySelectorAll('[data-campaign]')];
  const header=document.querySelector('.site-header');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  let active=0, frame=0, current=0;
  const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  function setSlide(value){
    current=clamp(value);
    section.style.setProperty('--campaign-slide',current.toFixed(5));
    const dynamics={
      out:ease(current/.65),
      in:ease((current-.30)/.70),
      'word-out':ease((current-.06)/.52),
      'word-in':ease((current-.49)/.51),
      mix:Math.sin(Math.PI*current)**2
    };
    Object.entries(dynamics).forEach(([key,val])=>section.style.setProperty('--campaign-'+key,val.toFixed(5)));
    const next=current>=.5?1:0;
    if(active!==next){
      active=next;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
    }
  }
  function measure(){
    section.style.setProperty('--campaign-sticky-top',(header?.offsetHeight||75)+'px');
  }
  function topOffset(){
    return parseFloat(getComputedStyle(sticky).top)||0;
  }
  function render(){
    frame=0;
    if(reduced.matches)return;
    const rect=scroll.getBoundingClientRect();
    const distance=Math.max(1,scroll.offsetHeight-sticky.offsetHeight);
    const p=clamp((topOffset()-rect.top)/distance);
    // Hold each composition before and after the gentle, scroll-controlled transition.
    const u=clamp((p-.13)/.68);
    setSlide(u*u*(3-2*u));
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render);}
  function choose(index){
    index=clamp(index,0,1);
    if(reduced.matches){setSlide(index);return;}
    const start=window.scrollY+scroll.getBoundingClientRect().top-topOffset();
    const distance=Math.max(1,scroll.offsetHeight-sticky.offsetHeight);
    window.scrollTo({top:start+distance*(index===0?.08:.88),behavior:'smooth'});
  }
  buttons.forEach((button,index)=>button.addEventListener('click',()=>choose(index)));
  stage.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();choose(e.key==='ArrowRight'?1:0);
    }
  });
  let touchStart=null;
  stage.addEventListener('touchstart',e=>{touchStart={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY};},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!touchStart)return;
    const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)choose(dx<0?1:0);
    touchStart=null;
  },{passive:true});
  section.classList.add('campaign-enhanced');
  measure();schedule();
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',()=>{measure();schedule();},{passive:true});
  reduced.addEventListener('change',()=>{if(reduced.matches)setSlide(active);else schedule();});
})();
