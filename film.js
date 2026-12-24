/* A strip of 35 mm film. The mesh is sampled by distance along a 3D
   Catmull–Rom spline. UVs move through the gate independently of the camera. */
(() => {
  'use strict';
  // Keep the optional renderer on the same release as the WebGL film.
  const version = document.currentScript?.src ? new URL(document.currentScript.src).search : '';
  const shot=window.sequence,hero=document.querySelector('.hero');
  const {ramp,mix}=shot;
  const scene = document.querySelector('.film-scene');
  const canvas = scene.querySelector('canvas');
  const range = document.querySelector('#scrub');
  const toggle = document.querySelector('.preview-toggle');
  const tc = document.querySelector('.timecode');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shots = [17,23,12,31,17,29,22,2];
  const length = 64, fps = 25;
  let time = 0, playing = !reduced.matches, visible = false, dragging = false;
  let x = 0, y = 0, targetX = 0, targetY = 0, raf = 0, last = 0;
  let render = null, dirty = true, surface=canvas;

  const vertex = `#version 300 es
    precision highp float;
    in vec3 point, normal;
    in vec2 coordinates;
    out vec2 uv;
    out vec3 pos, norm;
    uniform vec4 camera;
    uniform float phase;
    uniform vec4 projection;
    uniform float motion;
    uniform vec4 reel;
    out float localY,frameNumber;
    mat2 rot(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
    void main() {
      vec3 p=point, n=normal;
      if(reel.x>.5) {
        float d=(coordinates.x-.5)*359.8;
        float radius=604./max(.001,reel.y);
        float a=clamp(d/radius,-1.7,1.7);
        float dist=d-a*radius;
        // Cylindrical bend with straight tangential tails.
        p=vec3(radius*sin(a)+cos(a)*dist, (coordinates.y-.5)*257.,166.-2.*radius*pow(abs(sin(a*.5)),2.)-sin(a)*dist);
        n=vec3(sin(a),0.,cos(a));
      }
      float wave=sin(phase*6.2831853+coordinates.x*.85)*motion;
      float yaw=camera.x+wave*.038;
      float pitch=camera.y;
      p.xz=rot(yaw)*p.xz; n.xz=rot(yaw)*n.xz;
      p.yz=rot(pitch)*p.yz; n.yz=rot(pitch)*n.yz;
      p.xy=rot(camera.z)*p.xy; n.xy=rot(camera.z)*n.xy;
      p.y+=10.*wave;
      float w=1.-p.z/1320.;
      gl_Position=vec4(projection.xy*w+p.xy*projection.zw,-p.z/1900.,w);
      localY=.5-p.y/(w*900.);
      frameNumber=coordinates.x;
      uv=coordinates+vec2(camera.w,0.);
      pos=p;
      norm=n;
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    in vec3 pos,norm;
    uniform highp sampler2DArray frames;
    uniform sampler2D printMap;
    uniform highp sampler2DArray marks;
    uniform sampler2D portrait;
    uniform vec4 reel;
    in float localY,frameNumber;
    uniform vec4 fade;
    uniform vec4 dissolve;
    out vec4 outColor;
    float sq(float x){return x*x;}
    float box(vec2 p, vec2 h, float r){
      vec2 d=abs(p)-h+r;
      return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
    }
    float hash(vec2 p) {
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main() {
      float u=fract(uv.x),v=uv.y;
      float h=min(v,1.-v);
      float id=mod(floor(uv.x),8.);
      float aa=clamp(fwidth(v)*.68,.0006,.025);
      float holes=box(vec2((fract(uv.x*10.)-.5)*.14,h-.067),vec2(.036,.024),.007);
      if(holes<-.5*aa)discard;
      vec3 n=normalize(norm);
      vec3 eye=normalize(vec3(0.,0.,1320.)-pos);
      float incidence=abs(dot(n,eye));
      vec3 r=reflect(-eye,n);
      float f=pow(1.-incidence,3.);
      float depth=smoothstep(-540.,160.,pos.z);
      vec2 film=vec2((u-.5)/.972+.5,(.5-v)/.765+.5);
      float gate=box(vec2((u-.5)*1.4,v-.5),vec2(.680,.3825),.012);
      float mask=1.-smoothstep(-aa,aa,gate);
      float blur=2.1*(1.-depth);
      float lod=clamp(log2(max(.001,length(fwidth(uv)*vec2(896.,655.))))+blur-1.1,0.,7.);
      vec3 photo=textureLod(frames,vec3(clamp(film,0.,1.),id),lod).rgb;
      if(reel.x>.5) {
        float brand=mod(floor(uv.x),float(textureSize(marks,0).z+1));
        if(brand==0.) {
          // Match the 4:5 print's object-fit crop while it is in the 16:9 gate.
          float heightRatio=1307./(1800.*.8);
          vec2 pUV=vec2(film.x, .39*(1.-heightRatio)+heightRatio*(.275+film.y*.45));
          vec3 rgb=textureLod(portrait,clamp(pUV,0.,1.),max(0.,lod-.6)).rgb;
          rgb=mix(rgb,vec3(dot(rgb,vec3(.2126,.7152,.0722))),reel.z);
          photo=clamp((rgb-.5)*1.1+.5,0.,1.);
        } else {
          vec3 mark=textureLod(marks,vec3(clamp(film,0.,1.),brand-1.),max(0.,lod-.28)).rgb;
          photo=mark+vec3(.036,.052,.11)+vec3(.034,.026,.067)*film.y;
        }
      }
      float ink=texture(printMap,vec2((u+id)/8.,1.-v)).r;
      float top=pow(max(0.,r.y*.5+.5),4.);
      float glint=exp(-sq((r.x+.42+r.y*.3)*6.));
      float soft=exp(-sq((r.x-.42-r.y*.2)*2.7));
      vec3 silver=vec3(.80,.88,1.);
      vec3 indigo=mix(vec3(.25,.43,1.),vec3(.59,.35,1.),smoothstep(-335.,310.,pos.x));
      float edge=1.-smoothstep(0.,.009+aa,h);
      float line=1.-smoothstep(.0004,.0015+aa,abs(h-.018));
      float rim=1.-smoothstep(.0,.004+aa,abs(holes));
      float hot=exp(-sq((pos.x+295.)*.007)-sq((pos.y-60.)*.006));
      float hot2=exp(-sq((pos.x-360.)*.009)-sq((pos.y+55.)*.006));
      vec3 base=vec3(.017,.021,.060)+vec3(.047,.046,.103)*(.35+top);
      base+=ink*vec3(.64,.68,1.)*1.1;
      base+=vec3(.067,.078,.213)*(1.-smoothstep(.0,.054,h));
      float light=.68+.25*incidence;
      vec3 color=mix(base,photo*light,mask);
      color+=silver*(glint*.26+soft*.11+f*.28+top*.11)*mix(1.,.35,mask);
      color+=silver*(edge*(.23+glint*.65+soft*.39+f)+rim*(.12+glint*.3)+line*.16);
      color+=indigo*(hot+hot2)*(.20+f*.54+edge*1.25+rim*.36)*mix(1.,.12,mask);
      color*=.19+.84*depth;
      color+=indigo*(hot+hot2)*(.10+edge*.67+.34*exp(-h*16.))*mix(1.,.3,mask);
      color+=vec3(hash(gl_FragCoord.xy)-.5)*.046;
      float visible=smoothstep(fade.x,fade.y,localY)*(1.-smoothstep(fade.z,fade.w,localY));
      float alpha=mix(visible,1.,dissolve.x);
      // At the film gate a single exposure becomes the flat project image.
      color=mix(color,photo,dissolve.y*mask);
      alpha*=mix(1.,mask*(1.-step(.5,abs(frameNumber-.5))),dissolve.z);
      alpha*=1.-dissolve.w;
      outColor=vec4(color*alpha,alpha);
    }`;

  function geometry() {
    // Control points in scene units, with the bank angle in radians.
    const path = [
      [890,470,-200,.25], [575,365,-360,.6], [228,363,-410,.57],
      [-108,307,-390,.64], [-307,184,-258,.53], [-321,12,-19,.22],
      [-202,-75,122,-.01], [0,-24,166,-.12], [225,82,120,-.23],
      [431,111,-20,-.12], [470,-4,-240,.14], [335,-201,-412,.38],
      [130,-319,-421,.54],[-140,-412,-280,.68],[-420,-600,-70,.47],[-555,-744,30,0]
    ];
    const sample=t=>{
      const k=Math.floor(t), u=t-k, a=path[k-1],b=path[k],c=path[k+1],d=path[k+2];
      return b.map((p,i)=>p+.5*u*((c[i]-a[i])+u*((2*a[i]-5*p+4*c[i]-d[i])+u*(3*p-3*c[i]+d[i]-a[i]))));
    };
    const sub=(a,b)=>a.slice(0,3).map((q,i)=>q-b[i]);
    const unit=a=>{const m=Math.hypot(...a);return a.map(v=>v/m)};
    const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
    const rows=[];
    let distance=0,center=0,prev;
    for(let i=0;i<13*48;i++){
      const t=1+i/48, p=sample(t), tilt=p[3];
      const tangent=unit(sub(sample(Math.min(13.999,t+.001)),sample(Math.max(1,t-.001))));
      const face=unit(cross(tangent,[0,1,0])), up=cross(face,tangent);
      const axis=up.map((q,j)=>q*Math.cos(tilt)+face[j]*Math.sin(tilt));
      const n=cross(tangent,axis);
      if(prev)distance+=Math.hypot(...sub(p,prev));
      if(t===7)center=distance;
      prev=p;
      rows.push({p,axis,n,distance,tangent,tilt});
    }
    // Integrate a smoothly changing tangent along arc length. Keeping the
    // distance between samples constant lets the film unspool without stretching.
    const width=257, mid=rows.findIndex(r=>r.distance===center);
    const mesh=new Float32Array(rows.length*16);
    for(let i=0;i<rows.length;i++){
      const r=rows[i],[dx,dy,dz]=r.tangent;
      r.yaw=Math.atan2(dz,dx);
      r.pitch=Math.asin(dy);
      r.dir=new Float64Array(3);
      r.point=new Float64Array(3);
      mesh[i*16+6]=mesh[i*16+14]=(r.distance-center)/(width*1.4)+.5;
      mesh[i*16+15]=1;
    }
    for(const step of [-1,1]){
      for(let i=mid+step;rows[i];i+=step){
        const r=rows[i],prev=rows[i-step];
        while(r.yaw-prev.yaw>Math.PI)r.yaw-=2*Math.PI;
        while(r.yaw-prev.yaw< -Math.PI)r.yaw+=2*Math.PI;
      }
    }
    let last=-1;
    function bend(amount){
      if(last===amount)return false;
      last=amount;
      const curved=1-amount;
      for(let i=0;i<rows.length;i++){
        const row=rows[i],a=row.yaw*curved,b=row.pitch*curved;
        const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
        const cv=Math.cos(row.tilt*curved),sv=Math.sin(row.tilt*curved);
        const axis=row.axis,n=row.n,d=row.dir;
        d[0]=ca*cb;d[1]=sb;d[2]=sa*cb;
        axis[0]=-ca*sb*cv-sa*sv;axis[1]=cb*cv;axis[2]=-sa*sb*cv+ca*sv;
        n[0]=-sa*cv+ca*sb*sv;n[1]=-cb*sv;n[2]=ca*cv+sa*sb*sv;
      }
      rows[mid].point.set([0,-24*curved,166]);
      for(const step of [-1,1]){
        for(let i=mid+step;rows[i];i+=step){
          const r=rows[i],prev=rows[i-step],delta=(r.distance-prev.distance)*.5;
          for(let j=0;j<3;j++) r.point[j]=prev.point[j]+(r.dir[j]+prev.dir[j])*delta;
        }
      }
      for(let i=0;i<rows.length;i++){
        const r=rows[i],m=i*16;
        for(let j=0;j<3;j++){
          const v=r.axis[j]*width*.5;
          mesh[m+j]=r.point[j]-v;mesh[m+j+8]=r.point[j]+v;
          mesh[m+j+3]=mesh[m+j+11]=r.n[j];
        }
      }
      return true;
    }
    bend(0);
    return {mesh,bend};
  }
  function edgePrint() {
    const plate=document.createElement('canvas');
    plate.width=4096; plate.height=384;
    const c=plate.getContext('2d');
    c.fillStyle='black'; c.fillRect(0,0,4096,384);
    c.fillStyle='white'; c.font='600 10px Outfit, sans-serif';
    for(let i=0;i<8;i++){
      const start=i*512;
      c.fillText('ICB   •   35MM',start+22,14);
      c.fillText('0'+(i+1)+' A',start+243,14);
      c.fillText('VISION   500T',start+385,14);
      c.fillText('0'+(i+1)+'   ►',start+12,378);
      c.fillText('ICB     52  19',start+150,378);
      c.fillText('0'+(i+1)+' A    ►',start+280,378);
      for(let j=0;j<37;j++)c.fillRect(start+367+j*3,370,1+((j+i)%3===1),8);
    }
    return plate;
  }
  async function makeMarks(gl,program) {
    const texture=async (name,src)=>{
      const el=new Image();
      el.src=window.negative?.[name]||src;
      await el.decode();
      return el;
    };
    const names=window.portfolio.reelMarks;
    const logos=await Promise.all(names.map(n=>texture(n,'assets/logos/'+n+'.svg?v=40')));
    const photo=await texture('portrait',window.portfolio.portrait.src);
    const surface=document.createElement('canvas');
    surface.width=640; surface.height=360;
    const ctx=surface.getContext('2d');
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,640,360,logos.length);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    logos.forEach((logo,i)=>{
      const aspect=logo.naturalWidth/logo.naturalHeight;
      const w=Math.min(378,aspect*186),h=w/aspect;
      ctx.clearRect(0,0,640,360);
      ctx.drawImage(logo,(640-w)/2,(360-h)/2,w,h);
      ctx.globalCompositeOperation='source-in';ctx.fillStyle='#f1f3ff';ctx.fillRect(0,0,640,360);
      ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#000';ctx.fillRect(0,0,640,360);
      ctx.globalCompositeOperation='source-over';
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,640,360,1,gl.RGBA,gl.UNSIGNED_BYTE,surface);
    });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.uniform1i(gl.getUniformLocation(program,'marks'),2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(gl.getUniformLocation(program,'portrait'),3);
  }
  async function setup(){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL 2 unavailable');
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,source); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s); gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const {mesh,bend}=geometry();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.DYNAMIC_DRAW);
    for(const [name,offset,count] of [['point',0,3],['normal',12,3],['coordinates',24,2]]){
      const id=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,count,gl.FLOAT,false,32,offset);
    }
    if(window.localPack) await window.localPack;
    const images=await Promise.all(shots.map(async id=>{
      const el=new Image();
      el.src=window.negative?.[id] || 'assets/frames/'+id+'.jpg';
      await el.decode();
      return el;
    }));
    const src=document.createElement('canvas');
    src.width=hero.clientWidth<650?896:1120;
    src.height=src.width*9/16;
    const ctx=src.getContext('2d');
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.floor(Math.log2(src.width))+1,gl.RGBA8,src.width,src.height,8);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    images.forEach((el,i)=>{
      ctx.drawImage(el,0,0,src.width,src.height);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,src.width,src.height,1,gl.RGBA,gl.UNSIGNED_BYTE,src);
    });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.uniform1i(gl.getUniformLocation(program,'frames'),0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,edgePrint());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(gl.getUniformLocation(program,'printMap'),1);
    await makeMarks(gl,program);
    const reel=gl.getUniformLocation(program,'reel');
    const camera=gl.getUniformLocation(program,'camera'), phase=gl.getUniformLocation(program,'phase');
    const uniform=name=>gl.getUniformLocation(program,name);
    const projection=uniform('projection'),motion=uniform('motion'),fade=uniform('fade'),dissolve=uniform('dissolve');
    gl.enable(gl.DEPTH_TEST);
    mount(canvas,(w,h)=>gl.viewport(0,0,w,h),(field,params)=>{
      if(field.active) {
        gl.uniform4f(reel,1,field.curve,field.desat,0);
        gl.uniform4f(camera,0,0,field.spin,field.offset);
        gl.uniform1f(motion,0);
        gl.uniform1f(phase,0);
        gl.uniform4fv(projection,field.projection);
        gl.uniform4f(fade,-2,-1,2,3);
        gl.uniform4f(dissolve,1,field.art,field.art,field.hide);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        if(field.hide<1)gl.drawArrays(gl.TRIANGLE_STRIP,0,mesh.length/8);
        return;
      }
      gl.uniform4f(reel,0,0,0,0);
      if(bend(shot.straight))gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh);
      gl.uniform1f(phase,params.phase);
      gl.uniform1f(motion,params.motion);
      gl.uniform4fv(projection,shot.projection);
      gl.uniform4fv(fade,shot.mask);
      gl.uniform4f(dissolve,shot.shade,shot.wash,shot.drop,shot.end);
      gl.uniform4fv(camera,params.camera);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(shot.end<1)gl.drawArrays(gl.TRIANGLE_STRIP,0,mesh.length/8);
    });
  }

  // The two drawing paths share the same timebase, mesh and shot framing.
  function pose(){
    const f=1-shot.straight, orbit=Math.sin(shot.straight*Math.PI);
    const align=shot.ease(.012,.436,shot.progress),offset=time/8;
    const gate=Math.round(offset/4)*4;
    const camera=[x*.157*f+.245*orbit,y*.142*f-.092*orbit,-.12*orbit,mix(offset,gate,align)];
    return {phase:time/length*3,motion:f,camera};
  }
  function mount(target,onSize,draw,software=false){
    const field=window.commercial.field;
    let mounted=null,blank=false;
    hero.classList.add('has-gl');
    if(surface!==target)surface.remove();
    surface=target;
    surface.setAttribute('aria-hidden','true');
    const resize=()=>{
      const host=field.active?field.stage:hero;
      const scale=software?Math.min(1.12,1440/host.clientWidth,1240/host.clientHeight):
        Math.min(Math.max(1.38,Math.min(2,devicePixelRatio)),2048/host.clientWidth,1860/host.clientHeight);
      const w=Math.round(host.clientWidth*scale),h=Math.round(host.clientHeight*scale);
      mounted=host;blank=false;
      if(surface.parentElement!==host)host.prepend(surface);
      if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;onSize(w,h)}
      dirty=true;request();
    };
    render=()=>{
      if(mounted!==(field.active?field.stage:hero))resize();
      if(!field.active&&shot.end>=1&&blank)return;
      blank=!field.active&&shot.end>=1;
      draw(field,pose());
      scene.classList.add('ready');
    };
    shot.paint=()=>{shot.project();dirty=false;display()};
    shot.connect(resize);
  }
  async function useCanvas(){
    if(!window.filmCanvas)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='film-canvas.js'+version;script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
    const target=document.createElement('canvas');
    if(window.localPack)await window.localPack;
    const draw=await window.filmCanvas(target,geometry(),shots);
    mount(target,()=>{},draw,true);
  }

  function format(v){
    const count=Math.floor(v*fps);
    return [0,Math.floor(count/1500),Math.floor(count/25)%60,count%25].map(x=>String(x).padStart(2,'0')).join(':');
  }
  let lastFrame=-1;
  function display(){
    // Scroll updates do not change the editor clock. Keep the playhead and
    // accessible timecode out of the hot path until the next 25 fps tick.
    const frame=Math.floor(time*fps);
    if(lastFrame!==frame){
    lastFrame=frame;range.value=frame;
    tc.textContent=format(time);
    range.parentElement.style.setProperty('--progress',(time/length*100)+'%');
    range.setAttribute('aria-valuetext',format(time));
    }
    if(render)render();
    else scene.style.setProperty('--drift', (Math.sin(time/length*Math.PI*4)*4)+'deg');
  }
  function blocked(){return document.hidden||document.querySelector('dialog[open]');}
  function tick(now){
    raf=0;
    const settling=shot.smoothing;
    shot.project(now);
    if(blocked()||(!visible&&shot.progress===0&&scrollY>innerHeight)){last=0;return;}
    const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    const running=playing&&!dragging&&shot.progress===0&&visible;
    if(!visible||shot.progress>.14||dragging)stopCoast();
    const rolling=!!coast;
    if(rolling){
      const t=Math.max(0,(now-coast.start)/1000);
      time=wrap(coast.at+picture*coast.path.distance(t));
      if(t>=coast.path.duration)stopCoast();
    }else if(running)time=wrap(time+dt);
    const damp=1-Math.exp(-dt*7);
    x+=(targetX-x)*damp;y+=(targetY-y)*damp;
    const moving=Math.abs(x-targetX)+Math.abs(y-targetY)>.001;
    if(dirty||running||rolling||moving||settling||shot.smoothing){display();dirty=false;}
    if(running||coast||moving||shot.smoothing)request();else last=0;
  }
  function request(){if(!raf)raf=requestAnimationFrame(tick);}
  function state(on){
    stopCoast();playing=on;
    toggle.setAttribute('aria-label',on?'Pause film animation':'Play film animation');
    toggle.title=toggle.getAttribute('aria-label');
    toggle.classList.toggle('paused',!on);
    if(!on){targetX=x;targetY=y;}
    last=0;dirty=true;request();
  }
  toggle.addEventListener('click',()=>state(!playing));
  range.max=length*fps;
  const grip=scene.querySelector('.film-grip');
  const picture=8; // eight timeline seconds between successive pictures
  const wrap=value=>((value%length)+length)%length;
  let coast=null,scrubId=null;
  function stopCoast(){coast=null}
  const interrupt=shot.grabStrip(grip,{
    span:()=>scene.clientWidth*.36,
    position:()=>time/picture,
    hold(){
      stopCoast();dragging=true;last=0;
      targetX=x;targetY=y;
    },
    move(position){
      time=wrap(position*picture);dirty=true;request();
    },
    release(speed){
      dragging=scrubId!==null;last=0;
      const path=!dragging&&shot.glide(speed,playing?1/picture:0);
      coast=path?{path,at:time,start:performance.now()}:null;
      dirty=true;request();
    },
    stop:stopCoast
  });
  range.addEventListener('input',()=>{
    stopCoast();time=Number(range.value)/fps;dirty=true;request();
  });
  range.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    interrupt();scrubId=e.pointerId;dragging=true;
  });
  const endScrub=e=>{
    if(scrubId===null||(e.pointerId!==undefined&&e.pointerId!==scrubId))return;
    scrubId=null;dragging=false;last=0;request();
  };
  for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,endScrub);
  range.addEventListener('lostpointercapture',endScrub);
  const loupe=document.querySelector('.loupe');
  const thumb=loupe.querySelector('img'), mark=loupe.querySelector('small');
  range.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const r=range.getBoundingClientRect();
    const progress=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));
    const id=shots[Math.round(progress*shots.length)%shots.length];
    const url='assets/frames/'+id+'.jpg';
    if(thumb.getAttribute('src')!==url)thumb.src=url;
    mark.textContent=format(progress*length);
    range.parentElement.style.setProperty('--seek',progress*100+'%');
  });
  range.addEventListener('keydown',e=>{
    if(e.key===' '){e.preventDefault();state(!playing)}
    else if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End','PageDown','PageUp'].includes(e.key))state(false);
  });
  document.addEventListener('pointermove',e=>{
    if(!visible||shot.progress>.15||dragging||reduced.matches||!playing||e.pointerType==='touch')return;
    targetX=e.clientX/innerWidth*2-1;targetY=e.clientY/innerHeight*2-1;request();
  },{passive:true});
  function reposition(){
    dirty=true;request();
  }
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;reposition()}).observe(hero);
  addEventListener('scroll',reposition,{passive:true});
  document.addEventListener('visibilitychange',request);
  const dialogs=new MutationObserver(()=>{
    if(blocked()){interrupt();window.commercial.interrupt()}
    last=0;request();
  });
  dialogs.observe(document.body,{childList:true});
  document.querySelectorAll('dialog').forEach(el=>dialogs.observe(el,{attributes:true,attributeFilter:['open']}));
  reduced.addEventListener('change',()=>{state(!reduced.matches);reposition()});
  state(!reduced.matches);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt();window.commercial.interrupt();render=null;scene.classList.remove('ready');shot.reset()});
  const init=()=>setup().catch(useCanvas).catch(e=>console.warn('Using still film artwork.',e));
  canvas.addEventListener('webglcontextrestored',init);
  init();
})();
