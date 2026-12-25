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
  const head = range.nextElementSibling;
  let trackWidth=0;
  const toggle = document.querySelector('.preview-toggle');
  const tc = document.querySelector('.timecode');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer:coarse)');
  const shots = [17,23,12,31,17,29,22,2];
  const length = 64, fps = 25;
  let time = 0, playing = !reduced.matches, visible = false, dragging = false;
  let x = 0, y = 0, targetX = 0, targetY = 0, raf = 0, last = 0;
  let render = null, dirty = true, surface=canvas;
  let sampleCadence=null;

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
    uniform sampler2D atlas;
    uniform sampler2D feature;
    uniform sampler2D printMap;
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
    // One 4 × 4 sheet. Inset the lookup on small mip levels to avoid
    // carrying colour from the next exposure onto the edge of this one.
    vec3 tile(float index,vec2 st,float level) {
      vec2 pad=vec2(.72/704.,.72/396.)*exp2(ceil(level));
      vec2 cell=vec2(mod(index,4.),floor(index*.25));
      return textureLod(atlas,(cell+clamp(st,pad,1.-pad))*.25,level).rgb;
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
      float f=sq(1.-incidence)*(1.-incidence);
      float depth=smoothstep(-540.,160.,pos.z);
      vec2 film=vec2((u-.5)/.972+.5,(.5-v)/.765+.5);
      float gate=box(vec2((u-.5)*1.4,v-.5),vec2(.680,.3825),.012);
      float mask=1.-smoothstep(-aa,aa,gate);
      float blur=2.1*(1.-depth);
      float lod=clamp(log2(max(.001,length(fwidth(uv)*vec2(896.,655.))))+blur-1.1,0.,7.);
      vec3 photo;
      if(reel.x>.5) {
        float brand=mod(floor(uv.x),11.);
        if(brand==0.&&reel.w<.5) {
          photo=vec3(.036,.052,.11);
        } else if(brand==0.) {
          // Match the 4:5 print's object-fit crop while it is in the 16:9 gate.
          float heightRatio=1307./(1800.*.8);
          vec2 pUV=vec2(film.x, .39*(1.-heightRatio)+heightRatio*(.275+film.y*.45));
          vec3 rgb=textureLod(portrait,clamp(pUV,0.,1.),max(0.,lod-.6)).rgb;
          rgb=mix(rgb,vec3(dot(rgb,vec3(.2126,.7152,.0722))),reel.z);
          photo=clamp((rgb-.5)*1.1+.5,0.,1.);
        } else {
          vec3 mark=tile(brand+5.,film,max(0.,lod-.28));
          photo=mark+vec3(.036,.052,.11)+vec3(.034,.026,.067)*film.y;
        }
      } else if(id==0.||id==4.) {
        photo=textureLod(feature,clamp(film,0.,1.),lod).rgb;
      } else {
        photo=tile(id-1.-step(4.,id),film,max(0.,lod-.32));
      }
      // The plate only stores the two printed edges of the film.
      float margin=v>.5?min(h*6.,.485):max(1.-h*6.,.515);
      float ink=texture(printMap,vec2((u+id)/8.,margin)).r;
      float top=sq(sq(max(0.,r.y*.5+.5)));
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
      // A one-pixel analytic edge stays smooth without multisample buffers.
      alpha*=smoothstep(0.,aa,h);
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
  // Baked 35 mm type and barcodes. See edge-print.js in the editable project.
  const edgePrint='data:image/webp;base64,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';
  async function texture(key,src,priority='high'){
    const options={premultiplyAlpha:'none',colorSpaceConversion:'none'};
    const bitmap=window.createImageBitmap&&!window.negative;
    if(bitmap&&(key==='atlas'||key==='portrait')){
      try{
        let blob;
        if(key==='atlas'&&window.filmSheet){
          const opening=window.filmSheet;
          delete window.filmSheet;
          blob=await opening;
        }else{
          const response=await fetch(src,{priority});
          if(response.ok)blob=await response.blob();
        }
        if(blob)return await createImageBitmap(blob,options);
      }catch{/* An image element also works on older WebKit versions. */}
    }
    const image=new Image();
    image.decoding='async';image.fetchPriority=priority;
    image.src=window.negative?.[key]||src;
    await image.decode();
    if(bitmap){
      try{return await createImageBitmap(image,options)}catch{}
    }
    return image;
  }
  // Let the browser paint between texture uploads on slower processors.
  const yieldTask=()=>window.scheduler?.yield ? window.scheduler.yield() :
    new Promise(resolve=>setTimeout(resolve,0));
  const atlasURL='assets/reel-atlas.webp'+version;
  let generation=0;
  async function setup(){
    const token=++generation;
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:!touch.matches&&devicePixelRatio<2,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL 2 unavailable');
    if(window.localPack)await window.localPack;
    const maxSide=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if(maxSide<4096)throw new Error('Use the smaller 2D renderer');
    // The atlas and the hero still are the only photographs on the critical path.
    const pictures=Promise.all([texture('atlas',atlasURL),
      texture(shots[0],'assets/frames/'+shots[0]+'.jpg'),texture('print',edgePrint)]);
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,source); gl.compileShader(s);
      gl.attachShader(program,s); gl.deleteShader(s);
    }
    gl.linkProgram(program);
    const {mesh,bend}=geometry();
    const [atlas,feature,print]=await pictures;
    if(token!==generation||gl.isContextLost()){atlas.close?.();feature.close?.();print.close?.();return}
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.DYNAMIC_DRAW);
    for(const [name,offset,count] of [['point',0,3],['normal',12,3],['coordinates',24,2]]){
      const id=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,count,gl.FLOAT,false,32,offset);
    }
    function upload(unit,name,image){
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      image.close?.();
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
    }
    upload(0,'atlas',atlas);
    await yieldTask();
    if(token!==generation||gl.isContextLost()){feature.close?.();print.close?.();return}
    upload(1,'feature',feature);
    upload(2,'printMap',print);
    // Keep the sampler valid while the later portrait loads separately.
    gl.uniform1i(gl.getUniformLocation(program,'portrait'),1);
    let hasPortrait=false;
    const preparePortrait=async()=>{
      const face=await texture('portrait',window.portfolio.portrait.src,'low');
      if(token!==generation||gl.isContextLost()){face.close?.();return}
      upload(3,'portrait',face);
      hasPortrait=true;reposition();
    };
    const reel=gl.getUniformLocation(program,'reel');
    const camera=gl.getUniformLocation(program,'camera'), phase=gl.getUniformLocation(program,'phase');
    const uniform=name=>gl.getUniformLocation(program,name);
    const projection=uniform('projection'),motion=uniform('motion'),fade=uniform('fade'),dissolve=uniform('dissolve');
    gl.enable(gl.DEPTH_TEST);
    mount(canvas,(w,h)=>gl.viewport(0,0,w,h),(field,params)=>{
      if(field.active) {
        gl.uniform4f(reel,1,field.curve,field.desat,hasPortrait?1:0);
        gl.uniform4f(camera,0,0,field.spin,field.offset);
        gl.uniform1f(motion,0);
        gl.uniform1f(phase,0);
        gl.uniform4fv(projection,field.projection);
        gl.uniform4f(fade,-2,-1,2,3);
        gl.uniform4f(dissolve,1,field.art,field.art,hasPortrait?field.hide:Math.max(field.hide,ramp(.14,.96,field.art)));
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
    // Decode a later chapter separately. If it is missing the opening stays usable.
    const prepare=()=>preparePortrait().catch(()=>{});
    if(fieldVisibleSoon()||!window.requestIdleCallback)setTimeout(prepare,0);
    else requestIdleCallback(prepare,{timeout:1100});
  }
  function fieldVisibleSoon(){return location.hash==='#brands'||location.hash==='#about'||scrollY>shot.handoff}

  // The two drawing paths share the same timebase, mesh and shot framing.
  function pose(){
    const f=1-shot.straight, orbit=Math.sin(shot.straight*Math.PI);
    const align=shot.ease(.012,.436,shot.progress),offset=time/8;
    const gate=Math.round(offset/4)*4;
    const camera=[x*.157*f+.245*orbit,y*.142*f-.092*orbit,-.12*orbit,mix(offset,gate,align)];
    return {phase:time/length*3,motion:f,camera};
  }
  function flatFrame(){
    let flat=hero.querySelector('.projected-print');
    if(!flat){
      flat=new Image();
      flat.className='projected-print';flat.alt='';flat.draggable=false;
      flat.src='assets/frames/'+shots[0]+'.jpg';
      hero.prepend(flat);
    }
    return flat;
  }
  const flat=flatFrame();
  function projectPrint(opacity){
    const [x,y,w]=shot.frame;
    flat.style.transform='translate3d('+(x-w*.5).toFixed(3)+'px,'+(y-w*9/32).toFixed(3)+'px,0) scale('+w/1120+')';
    flat.style.opacity=String(opacity);
  }
  function poster(){
    // Early swipes can reach the first project before the 3D reel decodes.
    // Keep the same camera coordinates and scroll distance during that time.
    const reveal=shot.active&&flat.naturalWidth?ramp(.09,.33,shot.progress):0;
    flat.style.visibility=reveal>0&&shot.end<1?'visible':'hidden';
    if(reveal>0)projectPrint(reveal*(1-shot.end));
    scene.style.opacity=String(Math.max(0,1-reveal*1.25));
    scene.style.setProperty('--drift', (Math.sin(time/length*Math.PI*4)*4)+'deg');
  }
  function mount(target,onSize,draw,software=false){
    const field=window.commercial.field;
    let mounted=null,blank=false,economy=false;
    let flatVisible=null;
    const showFlat=show=>{
      if(flatVisible===show)return;
      flatVisible=show;
      flat.style.visibility=show?'visible':'hidden';
      target.style.visibility=show?'hidden':'visible';
    };
    hero.classList.add('has-gl');
    if(surface!==target)surface.remove();
    surface=target;
    surface.setAttribute('aria-hidden','true');
    const resize=()=>{
      const host=field.active?field.stage:hero;
      const width=host.clientWidth,height=host.clientHeight;
      // Budget the moving mesh in pixels. Text and the projected still are
      // native resolution, independent of the phone's drawing buffer.
      const compact=touch.matches||width<740;
      const pixels=compact?(width<700?920000:1650000):2500000;
      const ideal=software?Math.min(1.05,1440/width,1240/height):
        Math.min(Math.max(1.15,devicePixelRatio),compact?1.55:1.85,
          Math.sqrt(pixels/(width*height)),2048/width,1860/height);
      const scale=economy?Math.min(ideal,Math.max(software ? .87 : 1,ideal*.82)):ideal;
      const w=Math.round(width*scale),h=Math.round(height*scale);
      mounted=host;blank=false;
      if(surface.parentElement!==host)host.prepend(surface);
      if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;onSize(w,h)}
      dirty=true;request();
    };
    // Sample continuous playback only. An isolated stall, a paused reel
    // or the gap between touch events should never lower the resolution.
    // Downshift at most once to avoid alternating between buffer sizes.
    let samples=0,slow=0;
    sampleCadence=seconds=>{
      if(!seconds||seconds>=.1){samples=slow=0;return}
      if(seconds>.023)slow++;
      if(++samples<24)return;
      if(slow>=8){economy=true;sampleCadence=null;resize()}
      samples=slow=0;
    };
    render=()=>{
      if(mounted!==(field.active?field.stage:hero))resize();
      // Once the gate is flat the same still can move on a compositor
      // layer. Retain the previous projection for a seamless reverse scrub.
      const project=!field.active&&shot.drop>=1&&shot.end<1&&flat.naturalWidth>0;
      showFlat(project);
      if(project){
        projectPrint(1-shot.end);
        blank=false;
      }else{
        if(!field.active&&shot.end>=1&&blank)return;
        blank=!field.active&&shot.end>=1;
        draw(field,pose());
      }
      if(!scene.classList.contains('ready')){
        scene.style.removeProperty('opacity');
        scene.classList.add('ready');
      }
    };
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
    const draw=await window.filmCanvas(target,geometry(),shots,()=>texture('atlas',atlasURL),
      texture('print',edgePrint),reposition);
    mount(target,()=>{},draw,true);
  }

  function format(v){
    const count=Math.floor(v*fps);
    return [0,Math.floor(count/1500),Math.floor(count/25)%60,count%25].map(x=>String(x).padStart(2,'0')).join(':');
  }
  let lastFrame=-1;
  new ResizeObserver(([entry])=>{
    trackWidth=entry.contentRect.width;
    head.style.transform='translate3d('+(time/length*trackWidth)+'px,0,0)';
  }).observe(range.parentElement);
  function display(){
    // Scroll updates do not change the editor clock. Keep the playhead and
    // accessible timecode out of the hot path until the next 25 fps tick.
    const frame=Math.floor(time*fps);
    if(lastFrame!==frame){
      lastFrame=frame;range.value=frame;
      const label=format(time);
      tc.firstChild.nodeValue=label;
      head.style.transform='translate3d('+(time/length*trackWidth)+'px,0,0)';
      range.setAttribute('aria-valuetext',label);
    }
    if(render)render();
    else poster();
  }
  function blocked(){return document.hidden||document.querySelector('dialog[open]');}
  function tick(now){
    raf=0;
    const settling=shot.smoothing;
    shot.project(now);
    if(blocked()||(!visible&&shot.progress===0&&scrollY>innerHeight)){last=0;return;}
    const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    // Hold the clock on the exact cover exposure while the GPU warms up.
    const running=!!render&&playing&&!dragging&&shot.progress===0&&visible;
    if(!visible||shot.progress>.14||dragging)stopCoast();
    const rolling=!!coast;
    sampleCadence?.(running&&!rolling?dt:0);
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
  document.addEventListener('visibilitychange',()=>{
    last=0;
    if(!document.hidden){shot.invalidate();reposition()}
  });
  const dialogs=new MutationObserver(()=>{
    if(blocked()){interrupt();window.commercial.interrupt()}
    last=0;request();
  });
  dialogs.observe(document.body,{childList:true});
  document.querySelectorAll('dialog').forEach(el=>dialogs.observe(el,{attributes:true,attributeFilter:['open']}));
  reduced.addEventListener('change',()=>{state(!reduced.matches);reposition()});
  state(!reduced.matches);
  shot.paint=()=>{shot.project();dirty=false;display()};
  flat.addEventListener('load',reposition);
  shot.reserve(reposition);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();generation++;interrupt();window.commercial.interrupt();
    render=null;sampleCadence=null;canvas.style.visibility='hidden';scene.classList.remove('ready');
    shot.reserve(reposition);
  });
  const init=()=>setup().catch(useCanvas).catch(e=>{
    shot.reset();reposition();
    console.warn('Using still film artwork.',e);
  });
  canvas.addEventListener('webglcontextrestored',init);
  init();
})();
