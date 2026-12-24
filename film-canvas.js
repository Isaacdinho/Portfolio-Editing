'use strict';
/* Loaded only when a WebGL 2 context isn't available. Rasterise the same
   ribbon into a 2D canvas with texture-mapped triangles in depth order. */
window.filmCanvas=async function(canvas,{mesh,bend},ids){
  const shot=window.sequence,ctx=canvas.getContext('2d',{alpha:true});
  const {clamp,mix}=shot;
  const W=480,H=343;
  const image=async (key,url)=>{
    const img=new Image();
    img.src=window.negative?.[key]||url;
    await img.decode();
    return img;
  };
  const brands=window.portfolio.reelMarks;
  const frames=await Promise.all(ids.map(id=>image(id,'assets/frames/'+id+'.jpg')));
  const marks=await Promise.all(brands.map(key=>image(key,'assets/logos/'+key+'.svg?v=40')));
  const face=await image('portrait',window.portfolio.portrait.src);
  const crop=face.naturalHeight*.45*face.naturalWidth/(face.naturalHeight*.8);
  const top=.39*(face.naturalHeight-face.naturalWidth/.8)+.275*face.naturalWidth/.8;
  function makeTrack(logos){
    const atlas=document.createElement('canvas');
    atlas.width=W*(logos?marks.length+1:8);atlas.height=H;
    const pen=atlas.getContext('2d');
    const edge=pen.createLinearGradient(0,0,0,H);
    for(const [k,v] of [[0,'#b4c1ff'],[.013,'#3b4193'],[.11,'#161934'],[.5,'#0b1026'],[.9,'#191939'],[.986,'#3e368d'],[1,'#928aff']])edge.addColorStop(k,v);
    for(let i=0;i<atlas.width/W;i++){
      pen.save();pen.translate(i*W,0);
      pen.fillStyle=edge;pen.fillRect(0,0,W,H);
      pen.fillStyle='#aaa9ff';pen.font='600 9px Outfit, sans-serif';
      pen.fillText('ICB     35MM                 '+(i+1)+' A                     VISION   500T',14,11);
      pen.fillText('0'+(i+1)+'  ▸                    ICB      52   19                      ▸',14,H-3);
      for(let j=0;j<10;j++)for(const y of [15,H-31]){
        pen.fillStyle='#b3b6ff9e';pen.fillRect(j*W/10+10,y-1,28,18);
        pen.clearRect(j*W/10+11,y,26,16);
      }
      pen.save();pen.translate(7,40);
      const w=W-14,h=H-80;
      if(!logos)pen.drawImage(frames[i],0,0,w,h);
      else if(!i){
        pen.filter='grayscale(1) contrast(1.1)';
        pen.drawImage(face,0,top,face.naturalWidth,crop,0,0,w,h);
      }else{
        const logo=marks[(i-1)%marks.length],aspect=logo.naturalWidth/logo.naturalHeight;
        const l=Math.min(w*.58,aspect*h*.5);
        pen.fillStyle='#101731';pen.fillRect(0,0,w,h);
        pen.filter='brightness(0) invert(1)';
        pen.drawImage(logo,(w-l)/2,(h-l/aspect)/2,l,l/aspect);
      }
      pen.restore();
      const light=pen.createLinearGradient(0,0,W,H);
      light.addColorStop(0,'#eee1');light.addColorStop(.4,'#0001');light.addColorStop(1,'#0004');
      pen.globalCompositeOperation='source-atop';
      pen.fillStyle=light;pen.fillRect(0,0,W,H);pen.restore();
    }
    return ctx.createPattern(atlas,'repeat-x');
  }
  const film=makeTrack(false),commercial=makeTrack(true);
  // Two triangles per interval let the top and lower edges move independently.
  function panel(a,b,c,d,u,v){
    const s=v-u;
    if(s<.0001)return;
    const margin=Math.min(s*.42,s/Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])));
    const x=(b[0]-a[0])/s,y=(b[1]-a[1])/s;
    const dx=(d[0]-a[0])/H,dy=(d[1]-a[1])/H;
    ctx.setTransform(x,y,dx,dy,a[0]-u*x,a[1]-u*y);
    ctx.beginPath();ctx.moveTo(u-margin,0);ctx.lineTo(v+margin,0);
    ctx.lineTo(u+margin,H);ctx.lineTo(u-margin,H);ctx.closePath();ctx.fill();
    const x2=(c[0]-d[0])/s,y2=(c[1]-d[1])/s;
    const dx2=(c[0]-b[0])/H,dy2=(c[1]-b[1])/H;
    ctx.setTransform(x2,y2,dx2,dy2,b[0]-v*x2,b[1]-v*y2);
    ctx.beginPath();ctx.moveTo(v-margin,0);ctx.lineTo(v+margin,0);
    ctx.lineTo(v+margin,H);ctx.lineTo(u-margin,H);ctx.closePath();ctx.fill();
  }
  return (field,{phase,camera,motion})=>{
    const client=field.active,width=canvas.width,height=canvas.height;
    const [cx,cy,sx,sy]=client?field.projection:shot.projection;
    const [yaw,pitch,roll,offset]=client?[0,0,field.spin,field.offset]:camera;
    const flat=client?field.hide:shot.drop,fade=client?0:shot.end;
    const radius=client?604/Math.max(.001,field.curve):1;
    const x0=(1+cx)*width/2,y0=(1-cy)*height/2,kx=sx*width/2,ky=sy*height/2;
    const cos=Math.cos,sin=Math.sin;
    function vertex(i){
      const u=mesh[i+6];
      let x=mesh[i],y=mesh[i+1],z=mesh[i+2];
      if(client){
        const dist=(u-.5)*359.8;
        const a=Math.max(-1.7,Math.min(1.7,dist/radius)),tail=dist-a*radius;
        x=radius*sin(a)+cos(a)*tail;y=(mesh[i+7]-.5)*257;
        z=166-2*radius*sin(a/2)**2-sin(a)*tail;
      }
      const wave=client?0:sin(phase*Math.PI*2+u*.85)*motion,rot=yaw+wave*.038;
      const tx=x*cos(rot)-z*sin(rot),tz=x*sin(rot)+z*cos(rot);
      const ty=y*cos(pitch)-tz*sin(pitch);
      z=y*sin(pitch)+tz*cos(pitch);
      const w=1-z/1320;
      return [x0+(tx*cos(roll)-ty*sin(roll))*kx/w,y0-(tx*sin(roll)+ty*cos(roll)+wave*10)*ky/w,z];
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
    if(fade>=1)return;
    if(flat<1){
      if(!client)bend(shot.straight);
      const spans=[];
      let a,b,u;
      const stride=16*(shot.width<660?5:4);
      for(let i=0;i<mesh.length;i+=stride){
        const e=vertex(i+8),f=vertex(i),v=(mesh[i+6]+offset)*W;
        if(a&&Math.max(a[0],b[0],e[0],f[0])>=0&&Math.min(a[0],b[0],e[0],f[0])<=width&&
          Math.max(a[1],b[1],e[1],f[1])>=0&&Math.min(a[1],b[1],e[1],f[1])<=height){
          spans.push([a,e,f,b,u,v,(a[2]+b[2]+e[2]+f[2])*.25]);
        }
        a=e;b=f;u=v;
      }
      spans.sort((a,b)=>a[6]-b[6]);
      ctx.fillStyle=client?commercial:film;
      for(const [a,e,f,b,u,v,z] of spans){
        ctx.globalAlpha=(1-flat)*(.21+.79*clamp((z+440)/570));
        panel(a,e,f,b,u,v);
      }
      ctx.setTransform(1,0,0,1,0,0);
      if(!client&&shot.shade<1){
        const h=900*ky,mask=ctx.createLinearGradient(0,y0-h/2,0,y0+h/2);
        shot.mask.forEach((v,i)=>mask.addColorStop(v,i===0||i===3?'rgba(0,0,0,'+shot.shade+')':'black'));
        ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=1;
        ctx.fillStyle=mask;ctx.fillRect(0,0,width,height);ctx.globalCompositeOperation='source-over';
      }
    }
    if(!client&&flat>0){
      const w=349.725*kx/(1-166/1320),h=w*9/16;
      ctx.globalAlpha=flat*(1-fade);ctx.drawImage(frames[0],x0-w/2,y0-h/2,w,h);
    }
    ctx.globalAlpha=1;
  };
};
