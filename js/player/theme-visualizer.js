// Use the same frequency bands, smoothing and frame scheduler as other visualizers.
export function drawThemeSpectrum({ctx:c,w,areaH:h,dpr,S,colors}){
 const id=document.documentElement.dataset.skin||'foliage';
 const n=['islamic','spring','winter','foliage'].includes(id)?32:24;
 const levels=S.bands(n,'playerUI'),cx=w/2,cy=h*.49;
 const ink=colors.isLight?'#152637':'#fff4d6';
 const stroke=(tone,width=2)=>{c.strokeStyle=tone;c.lineWidth=dpr*width;c.stroke()};
 const fill=tone=>{c.fillStyle=tone;c.fill()};
 function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
 function orb(x,y,r,color){c.beginPath();c.arc(x,y,Math.max(0,r),0,2*Math.PI);fill(color)}
 const R=Math.min(w,h)*.41;
 if(['spring','winter','islamic','foliage'].includes(id)){
   c.translate(cx,cy);
   for(let i=0;i<n;i++){
     const l=levels[i],r=R*(.47+.51*l);
     c.save();c.rotate(2*Math.PI*i/n);
     if(id==='winter'){
       c.beginPath();c.moveTo(0,-R*.18);c.lineTo(0,-r);
       for(let j=1;j<=3;j++){
         const y=-r*(.3+j*.17),dx=r*.084;
         c.moveTo(-dx,y-dx);c.lineTo(0,y);c.lineTo(dx,y-dx);
       }
       stroke(i%2?'#89cdff':'#ebfeff',1.4);orb(0,-r,1.4*dpr,'#fff');
     }else if(id==='islamic'){
       c.beginPath();c.moveTo(0,-R*.19);c.lineTo(-R*.076,-.75*r);c.lineTo(0,-r);c.lineTo(R*.076,-.75*r);c.closePath();
       fill(i%2?'#20847a':'#10575e');stroke('#f8d28b',1.1);
     }else{
       const blossom=id==='spring';
       c.beginPath();c.moveTo(0,-.22*R);c.bezierCurveTo(-.15*R,-.51*r,-.06*R,-r,0,-r);
       c.bezierCurveTo(.14*R,-r,.08*R,-.56*r,0,-.22*R);
       fill(blossom?(i%2?'#ee91bd':'#ffd2bf'):(i%2?'#35c991':'#91e699'));
     }
     c.restore();
   }
   orb(0,0,R*(.15+.04*S.bass),id==='winter'?'#b2f7ff':id==='foliage'?'#85efc6':'#fdd486');return;
 }
 if(id==='summer'){
   orb(cx,cy*.89,R*(.4+.22*S.bass),'#ffd268');
   for(let row=0;row<5;row++){
     c.beginPath();for(let i=0;i<=n;i++){
       const x=w*i/n,y=h*(.56+row*.07)-levels[Math.min(i,n-1)]*R*.48+R*.07*Math.sin(S.t*1.8+i*.65+row);
       if(i)c.lineTo(x,y);else c.moveTo(x,y);
     }stroke(['#fffddf','#90f6ef','#57dbc9','#25a2df','#2b73c3'][row],3);
   }return;
 }
 const dx=w*.88/n,base=h*.84;
 for(let i=0;i<n;i++){
   const x=w*.06+(i+.5)*dx,l=levels[Math.abs(i-n/2)],a=h*(.12+.59*l),y=base-a;
   if(id==='egyptian'){
     rect(x-dx*.29,y,dx*.58,a,'#d8ad65');
     rect(x-dx*.12,y,dx*.13,a,'#ffe3a3');rect(x-dx*.37,base-5*dpr,dx*.74,5*dpr,'#ce8d46');
     c.beginPath();c.moveTo(x-dx*.29,y);c.lineTo(x-dx*.47,y-dx*.5);c.lineTo(x+dx*.47,y-dx*.5);c.lineTo(x+dx*.29,y);c.closePath();fill('#229794');stroke('#ffdb86',1.2);
     rect(x-dx*.29,y+3*dpr,dx*.58,3*dpr,'#206881');
   }else if(id==='glass'){
     orb(x,y,dx*.38,'#b4b5ff70');orb(x-dx*.12,y-dx*.1,dx*.12,'#ffffffea');
     rect(x-dpr,y+dx*.38,dpr*2,a,'#b3eaff90');
   }else if(id==='autumn'){
     c.beginPath();c.moveTo(x,base);c.quadraticCurveTo(x-dx*.34,y+dx,x,y);stroke('#efab69',1.5);
     c.beginPath();c.ellipse(x,y,dx*.27,dx*.53,Math.sin(S.t+i)*.88,0,Math.PI*2);fill(i%2?'#fdb14c':'#db6745');
   }else if(id==='roblox'){
     c.save();c.translate(x,y);c.rotate(.3+l*.7);rect(-dx*.32,-dx*.32,dx*.64,dx*.64,'#ff8175');rect(-dx*.12,-dx*.12,dx*.24,dx*.24,'#782939');c.restore();
     rect(x-dx*.24,y+dx*.54,dx*.48,Math.max(0,a-dx*.54),'#e55164');
   }else{
     const count=Math.max(1,Math.round(a/(dx*.52)));
     for(let j=0;j<count;j++){
       const top=base-(j+1)*dx*.52;
       const tone=id==='lego'?['#e43a46','#ffbd32','#4fb4ff','#34c78f'][(i+j)%4]:id==='minecraft'?(j===count-1?'#8fc459':'#b27b55'):(j%2?'#e686ff':'#62dffe');
       rect(x-dx*.43,top,dx*.86,dx*.44,tone);
       if(id==='lego')orb(x,top+dx*.21,dx*.13,'#ffffff66');
     }
   }
 }
 if(id==='egyptian'){rect(w*.05,base,w*.9,3*dpr,ink);rect(w*.05,base+6*dpr,w*.9,2*dpr,'#45b1ae')}
}
