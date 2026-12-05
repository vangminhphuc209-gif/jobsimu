(() => {
  'use strict';
  const node = document.getElementById('journey-tour-config');
  if (!node) return;
  const config = JSON.parse(node.textContent);
  const key = `jobsimu:tour:${config.user}:${config.version}`;
  let saved = {status: config.status, seen: config.seen, revision: config.revision};
  try { if (!config.storageReady) saved = JSON.parse(localStorage.getItem(key)) || saved; } catch (_) {}
  let cleanup = () => {}, open = false, busy = false;
  const announce = document.createElement('span'); announce.setAttribute('role','status');
  document.getElementById('journey-guide').append(announce);
  async function persist(status, seen = null) {
    if (busy) return false;
    busy = true;
    try {
      if (!config.storageReady) throw new Error('offline');
      const response = await fetch(config.endpoint, {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json','X-CSRF-Token':config.csrf},body:JSON.stringify({status,seen,revision:saved.revision})});
      const data = await response.json();
      if (response.status === 409) { saved = data; cleanup(); announce.textContent = 'Hướng dẫn đã thay đổi ở tab khác. Mở lại để tiếp tục.'; return false; }
      if (!response.ok || !data.success) throw new Error('save');
      saved = data;
    } catch (_) {
      saved = {...saved,status,seen:{...saved.seen,...(seen ? {[seen]:true} : {})}};
      announce.textContent = 'Hướng dẫn tạm lưu trên thiết bị; kết quả học tập không thay đổi.';
    } finally { busy = false; }
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch (_) {}
    return true;
  }
  function close() { cleanup(); void persist('paused'); }
  function show(welcome = false) {
    cleanup(); open = true;
    const previous = document.activeElement;
    const card = document.createElement('section'); card.className='jt-card'; card.setAttribute('role','dialog'); card.setAttribute('aria-labelledby','jt-title');
    card.innerHTML='<h2 id="jt-title"></h2><p></p><nav><button class="jt-primary" type="button"></button><button type="button" class="jt-close">Để sau</button></nav>';
    card.querySelector('h2').textContent = welcome ? 'Cùng khám phá hướng đi của bạn' : config.step.title;
    card.querySelector('p').textContent = welcome ? 'Tìm hiểu nghề, tự đánh giá, trải nghiệm và lập kế hoạch. Bạn có thể tạm dừng hoặc mở lại hướng dẫn bất cứ lúc nào.' : config.step.content;
    const action=card.querySelector('.jt-primary'); action.textContent=welcome?'Bắt đầu hướng dẫn':'Đi tới bước này';
    action.onclick=async()=>{if(welcome){if(await persist('active'))show(false);}else{await persist('active');location.assign(config.step.route);}};
    card.querySelector('.jt-close').onclick=close;
    const masks=Array.from({length:4},()=>{const e=document.createElement('div');e.className='jt-mask';document.body.append(e);return e;});
    const ring=document.createElement('div');ring.className='jt-ring';
    const arrow=document.createElement('div');arrow.className='jt-arrow';
    document.body.append(ring,card,arrow);
    let target = welcome ? null : document.querySelector(config.step.selector);
    let timer, frame;
    function place() {
      const vw=window.visualViewport?.width||innerWidth,vh=window.visualViewport?.height||innerHeight;
      const vx=window.visualViewport?.offsetLeft||0,vy=window.visualViewport?.offsetTop||0;
      const rect=target?.getBoundingClientRect();
      const usable=rect && rect.width>0 && rect.height>0 && rect.bottom>vy && rect.top<vy+vh;
      const b=usable ? {left:Math.max(vx,rect.left-5),right:Math.min(vx+vw,rect.right+5),top:Math.max(vy,rect.top-5),bottom:Math.min(vy+vh,rect.bottom+5)} : {left:vx,right:vx,top:vy,bottom:vy};
      const boxes=usable?[[0,0,innerWidth,b.top],[0,b.bottom,innerWidth,Math.max(0,innerHeight-b.bottom)],[0,b.top,b.left,b.bottom-b.top],[b.right,b.top,Math.max(0,innerWidth-b.right),b.bottom-b.top]]:[[0,0,innerWidth,innerHeight],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
      boxes.forEach((v,i)=>Object.assign(masks[i].style,{left:v[0]+'px',top:v[1]+'px',width:v[2]+'px',height:v[3]+'px'}));
      Object.assign(ring.style,{display:usable?'block':'none',left:b.left+'px',top:b.top+'px',width:(b.right-b.left)+'px',height:(b.bottom-b.top)+'px'});
      const h=card.offsetHeight,w=card.offsetWidth;
      const x=Math.max(vx+12,Math.min(vx+vw-w-12,usable?b.left:vx+(vw-w)/2));
      const above=usable && b.top-h-20>=vy+12;
      const y=usable?(above?b.top-h-20:b.bottom+20):vy+(vh-h)/2;
      const safeY=Math.max(vy+12,Math.min(vy+vh-h-12,y));
      Object.assign(card.style,{left:x+'px',top:safeY+'px'});
      const noOverlap=!usable || safeY+h<b.top || safeY>b.bottom;
      arrow.style.display=usable&&noOverlap?'block':'none';
      Object.assign(arrow.style,{left:Math.max(x+16,Math.min(x+w-24,(b.left+b.right)/2-7))+'px',top:(above?safeY+h-7:safeY-7)+'px'});
      // Small/virtual-keyboard viewport: avoid covering the clickable target by centering a fallback with its own action.
      if(usable&&!noOverlap){ring.style.display='none';masks[0].style.cssText='left:0;top:0;width:100vw;height:100dvh';masks.slice(1).forEach(m=>m.style.width='0');}
    }
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(place);};
    const observer=new MutationObserver(()=>{if((!target||!target.isConnected)&&!welcome)target=document.querySelector(config.step.selector);schedule();});
    observer.observe(document.body,{childList:true,subtree:true});
    const resize=new ResizeObserver(schedule);resize.observe(card);if(target)resize.observe(target);
    const keydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){
      const items=[...card.querySelectorAll('button,a'),...(target?[target]:[])].filter(e=>!e.disabled);
      const i=items.indexOf(document.activeElement);e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();
    }};
    window.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);document.addEventListener('keydown',keydown);
    timer=setTimeout(()=>{if(!welcome&&!target){card.querySelector('p').textContent+=' Bạn có thể đi thẳng tới trang bằng nút bên dưới.';schedule();}},2000);
    cleanup=()=>{open=false;clearTimeout(timer);cancelAnimationFrame(frame);observer.disconnect();resize.disconnect();window.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);document.removeEventListener('keydown',keydown);[...masks,ring,card,arrow].forEach(e=>e.remove());if(previous?.isConnected)previous.focus();};
    target?.scrollIntoView({block:'center',behavior:'instant'});place();action.focus();
  }
  document.getElementById('journey-tour-open').onclick=()=>show(saved.status==='new');
  window.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{saved=JSON.parse(e.newValue);if(open)cleanup();}catch(_){}}});
  window.addEventListener('pagehide',()=>cleanup());
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  // Read-only pages may be acknowledged; this is guidance progress, never task completion.
  const visits={'knowledge-hub':'knowledge','assessment-report':'report','lookup':'lookup','university-explorer':'lookup','compare':'compare','university-compare':'compare','ai-roadmap':'plan'};
  if(visits[config.page]&&!saved.seen?.[visits[config.page]])void persist(saved.status==='new'?'paused':saved.status,visits[config.page]);
  // Results remain readable: continue only after an explicit click.
  if(saved.status==='new'&&['dashboard','home'].includes(config.page))show(true);
  else if(saved.status==='active'&&!['assessment-result','assessment-report','result','simulation-result'].includes(config.page)){
    const shownKey=key+':shown:'+config.page+':'+config.step.id;
    try { if(!localStorage.getItem(shownKey)){localStorage.setItem(shownKey,'1');show(false);} } catch (_) { /* Explicit open still works. */ }
  }
})();
