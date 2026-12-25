(() => {
  const showcase=document.querySelector('#details');
  if(!showcase)return;
  const shell=showcase.querySelector('.macro-shell'),stage=showcase.querySelector('#macro-stage');
  const slides=[...showcase.querySelectorAll('.macro-slide')],buttons=[...showcase.querySelectorAll('[data-macro]')];
  const play=showcase.querySelector('#macro-play'),playLabel=showcase.querySelector('#macro-play-label');
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let index=0,playing=!reduce.matches,visible=false,timer=null,hovered=false;
  const stopTimer=()=>{if(timer!==null){clearTimeout(timer);timer=null;}};
  function setPlaying(value){
    playing=value;play.classList.toggle('is-paused',!playing);
    playLabel.textContent=playing?'Pause':'Play';
    play.setAttribute('aria-label',playing?'Pause detail animation':'Play detail animation');
    schedule();
  }
  function select(i,manual=false){
    index=(i+slides.length)%slides.length;
    shell.style.setProperty('--macro-index',String(index));
    buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===index)));
    slides.forEach((slide,n)=>slide.setAttribute('aria-hidden',String(n!==index)));
    if(manual)setPlaying(false);else schedule();
  }
  function schedule(){
    stopTimer();
    if(!playing||!visible||document.hidden||hovered||reduce.matches)return;
    timer=setTimeout(()=>{
      if(index===slides.length-1){setPlaying(false);return;}
      select(index+1);
    },5200);
  }
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting&&entries[0].intersectionRatio>=.42;schedule();
  },{threshold:[0,.42]});
  observer.observe(stage);
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i,true)));
  play.addEventListener('click',()=>{
    if(playing){setPlaying(false);return;}
    if(reduce.matches){select(index+1,true);return;}
    if(index===slides.length-1)select(0);
    setPlaying(true);
  });
  stage.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1),true);
    }
  });
  let drag=null;
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.pointerType==='mouse')return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    if(e.pointerType==='mouse')stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)select(index+(dx<0?1:-1),true);
    drag=null;
  });
  stage.addEventListener('pointercancel',()=>{drag=null;});
  stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=true;schedule();}});
  stage.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovered=false;schedule();}});
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',()=>{if(reduce.matches)setPlaying(false);});
  select(0);
  setPlaying(playing);
})();
