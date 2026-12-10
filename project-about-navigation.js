/* Carry the About avatar across a normal project-page navigation. */
(function(){
 var reduce=matchMedia('(prefers-reduced-motion: reduce)'),busy=false,runs=[],prefetched=false;
 function warm(link){if(prefetched)return;prefetched=true;var url=new URL(link.href);url.hash='';var hint=document.createElement('link');hint.rel='prefetch';hint.href=url.href;document.head.appendChild(hint)}
 document.querySelectorAll('nav a[href$="index.html#about"]').forEach(function(link){
  link.addEventListener('pointerenter',function(){warm(link)},{once:true});
  link.addEventListener('focus',function(){warm(link)},{once:true});
  link.addEventListener('click',async function(event){
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||reduce.matches)return;
   event.preventDefault();if(busy)return;busy=true;
   var icon=link.querySelector('.nav-avatar'),r=(icon&&icon.getBoundingClientRect())||link.getBoundingClientRect(),label=link.getBoundingClientRect();
   var start={time:Date.now(),x:(r.width>2?r.left+r.width/2:label.left-14)/innerWidth,y:(label.top+label.height/2)/innerHeight};
   try{sessionStorage.setItem('jd-about-arrival',JSON.stringify(start))}catch(error){}
   var url=new URL(link.href);url.searchParams.set('entry','about');
   runs=[...document.querySelectorAll('main,.side')].map(function(el){return el.animate([{opacity:getComputedStyle(el).opacity},{opacity:0}],{duration:115,easing:'ease-in',fill:'forwards'})});
   await Promise.allSettled(runs.map(function(a){return a.finished}));location.assign(url.href);
  });
 });
 addEventListener('pageshow',function(){busy=false;runs.forEach(function(a){a.cancel()});runs=[]});
})();
