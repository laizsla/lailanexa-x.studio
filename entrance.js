(() => {
  const gate=document.querySelector('#entrance');
  if(!gate)return;
  const links=[...gate.querySelectorAll('[data-enter]')];
  const replay=document.querySelector('[data-replay-entrance]');
  const pause=gate.querySelector('#entrance-pause');
  const pauseText=gate.querySelector('#entrance-pause-text');
  const underlying=[document.querySelector('header.site-header'),document.querySelector('main'),document.querySelector('footer'),document.querySelector('.skip')].filter(Boolean);
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let active=false,opening=false,playing=!reduce.matches,timer=null,revealTimer=null;
  function stopTimer(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function schedule(){
    stopTimer();
    if(!active||opening||!playing||reduce.matches||document.hidden)return;
    timer=setTimeout(()=>{gate.classList.toggle('is-second');schedule();},4400);
  }
  function setPlaying(value){
    playing=value;pause.classList.toggle('is-paused',!playing);
    pauseText.textContent=playing?'Pause':'Play';
    pause.setAttribute('aria-label',playing?'Pause advertising animation':'Play advertising animation');
    schedule();
  }
  function lock(value){
    document.documentElement.classList.toggle('entrance-locked',value);
    document.body.classList.toggle('entrance-locked',value);
    underlying.forEach(el=>{el.inert=value;});
  }
  function replaceHash(hash){
    try{history.replaceState(history.state,'',location.pathname+location.search+hash);}catch(_){}
  }
  function show({focus=false}={}){
    clearTimeout(revealTimer);opening=false;active=true;
    gate.classList.remove('is-opening','is-second');gate.hidden=false;
    lock(false);
    window.scrollTo({top:0,behavior:'instant'});
    lock(true);
    setPlaying(!reduce.matches);
    if(focus)links[0]?.focus({preventScroll:true});
  }
  function finish(){
    stopTimer();gate.hidden=true;gate.classList.remove('is-opening','is-second');active=false;opening=false;
    lock(false);replaceHash('#home');
    window.scrollTo({top:0,behavior:'instant'});
    const h=document.querySelector('#home h1');
    if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
  }
  function enter(){
    if(!active||opening)return;
    opening=true;stopTimer();
    if(reduce.matches){finish();return;}
    gate.classList.add('is-opening');
    revealTimer=setTimeout(finish,1220);
  }
  links.forEach(link=>link.addEventListener('click',enter));
  pause.addEventListener('click',()=>setPlaying(!playing));
  replay?.addEventListener('click',e=>{
    e.preventDefault();
    show({focus:true});
    replaceHash('#intro');
  });
  document.addEventListener('keydown',e=>{
    if(!active)return;
    if(e.key==='Escape'){e.preventDefault();enter();return;}
    // Retain keyboard focus in the welcome screen while the portfolio is inert.
    if(e.key==='Tab'&&!opening){
      const items=[...gate.querySelectorAll('button')].filter(b=>b.offsetWidth>0);
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus();}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus();}
    }
  });
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',()=>{if(reduce.matches){setPlaying(false);if(opening)finish();}});
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#intro'&&!active)show({focus:true});
    else if(active&&location.hash&&location.hash!=='#intro'){
      // A link to a section always bypasses the introduction.
      stopTimer();clearTimeout(revealTimer);gate.hidden=true;active=false;opening=false;lock(false);
      gate.classList.remove('is-opening','is-second');
      document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
    }
  });
  if(!location.hash||location.hash==='#intro')show();
})();
