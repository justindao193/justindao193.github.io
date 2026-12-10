// About photo frame: soft blue colour fields drifting like a screen saver,
// matched to Justin's reference image, with a fine, soft grain.
(function(){
  var box=document.querySelector('.a4-photos');if(!box)return;
  var cv=document.createElement('canvas');cv.className='a4-flow';cv.setAttribute('aria-hidden','true');
  var gl=cv.getContext('webgl',{antialias:false})||cv.getContext('experimental-webgl');if(!gl)return;
  var vs='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var fs=[
  'precision highp float;varying vec2 v;uniform float time;uniform vec2 res;uniform float dpr;',
  'float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}',
  'float blob(vec2 p,vec2 c,vec2 r,float a){vec2 d=p-c;float s=sin(a),k=cos(a);d=vec2(k*d.x-s*d.y,s*d.x+k*d.y)/r;return exp(-dot(d,d));}',
  'void main(){',
  ' vec2 p=vec2(v.x,1.-v.y);float ar=res.x/res.y;p.x*=ar;',
  ' float t=time;',
  ' p+=.035*vec2(sin(p.y*4.+t*.35),cos(p.x*3.5-t*.3));', // soft liquid wobble
  ' vec3 col=vec3(.886,.914,.945);',                       // #E2E9F1 base
  ' col=mix(col,vec3(.922,.933,.949),.5*blob(p,vec2(ar*.9,.05),vec2(.6,.35),0.));',
  ' float sw=blob(p,vec2(ar*(.72+.12*sin(t*.21)),.33+.1*sin(t*.17+1.)),vec2(.42,.13),-.5+.35*sin(t*.13));', // the deep swirl
  ' float sw2=blob(p,vec2(ar*(.55+.1*cos(t*.19)),.24+.08*cos(t*.23)),vec2(.25,.12),.4+.3*cos(t*.11));',
  ' float tl=blob(p,vec2(ar*(.18+.1*sin(t*.15+2.)),.28+.12*cos(t*.12)),vec2(.38,.42),.2);',
  ' float bl=blob(p,vec2(ar*(.28+.12*cos(t*.14+1.)),.74+.08*sin(t*.18)),vec2(.36,.22),.6+.2*sin(t*.1));',
  ' float wm=blob(p,vec2(ar*(.42+.1*sin(t*.16+3.)),.38+.1*cos(t*.2+2.)),vec2(.22,.26),0.);',
  ' col=mix(col,vec3(.733,.847,.961),clamp(tl*.9,0.,1.));',  // #BBD8F5
  ' col=mix(col,vec3(.714,.835,.965),clamp(bl*.85,0.,1.));', // #B6D5F6
  ' col=mix(col,vec3(.788,.871,.961),clamp(sw2*.7,0.,1.));',
  ' col=mix(col,vec3(.40,.64,.95),clamp(sw*.9,0.,1.));',      // deep swirl blue
  ' col=mix(col,vec3(.859,.871,.882),clamp(wm*.75,0.,1.));',  // warm grey #DBDEE1
  ' float g=h(floor(gl_FragCoord.xy/dpr)+fract(t*7.)*97.)-.5;', // fine, soft grain (1 CSS px)
  ' col+=g*.045;',
  ' gl_FragColor=vec4(col,1.);}'].join('\n');
  function sh(ty,src){var o=gl.createShader(ty);gl.shaderSource(o,src);gl.compileShader(o);return o}
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;gl.useProgram(pr);
  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  var lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  var uT=gl.getUniformLocation(pr,'time'),uR=gl.getUniformLocation(pr,'res'),uD=gl.getUniformLocation(pr,'dpr');
  box.insertBefore(cv,box.firstChild);box.classList.add('flow-on');
  var rm=matchMedia('(prefers-reduced-motion: reduce)'),vis=false,raf=0,t0=performance.now()-20000;
  function size(){var r=box.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),hh=Math.max(1,Math.round(r.height*d));
    if(cv.width!==w||cv.height!==hh){cv.width=w;cv.height=hh;gl.viewport(0,0,w,hh)}gl.uniform2f(uR,w,hh);gl.uniform1f(uD,d)}
  function draw(now){size();gl.uniform1f(uT,(now-t0)/1000);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  function loop(now){draw(now);raf=vis&&!document.hidden&&!rm.matches?requestAnimationFrame(loop):0}
  new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(vis&&!raf)raf=requestAnimationFrame(loop)}).observe(box);
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&vis&&!raf)raf=requestAnimationFrame(loop)});
  addEventListener('resize',function(){if(!raf)draw(performance.now())});draw(performance.now());
})();
