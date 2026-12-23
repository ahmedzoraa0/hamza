import {clamp} from './model.js';
export function gestures(stage,ctx){
  const points=new Map();
  let start,mode,base,gap,hold,tap,last=0,side,boost=false;
  const distance=()=>{const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  function cancelHold(){
    clearTimeout(hold);
    if(boost)ctx.boost(false);
    boost=false;
  }
  stage.onpointerdown=e=>{
    if(e.target.closest('button')||!ctx.enabled())return;
    stage.setPointerCapture(e.pointerId);
    const p={x:e.clientX,y:e.clientY};
    points.set(e.pointerId,p);
    if(points.size>1){
      if(mode==='seek')ctx.commit(true);
      cancelHold();clearTimeout(tap);mode='zoom';
      gap=Math.max(1,distance());base=ctx.zoom;return;
    }
    const rect=stage.getBoundingClientRect();
    start={...p,pos:ctx.time,vol:ctx.volume,light:ctx.light,dx:ctx.dx,dy:ctx.dy,
      left:p.x-rect.left<rect.width/2};
    mode='tap';
    hold=setTimeout(()=>{if(mode==='tap'&&ctx.playing()){mode='boost';boost=true;ctx.boost(true)}},460);
  };
  stage.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(mode==='zoom'){
      if(points.size===2)ctx.scale(clamp(base*distance()/gap,1,4));
      return;
    }
    const x=e.clientX-start.x,y=start.y-e.clientY;
    if(mode==='tap'&&Math.hypot(x,y)>10){
      cancelHold();clearTimeout(tap);
      mode=ctx.zoom>1?'pan':Math.abs(x)>Math.abs(y)?'seek':start.left?'light':'volume';
    }
    if(mode==='pan')ctx.pan(start.dx+x,start.dy-y);
    if(mode==='seek')ctx.preview(start.pos+x/stage.clientWidth*Math.min(ctx.duration,180));
    if(mode==='light')ctx.brightness(clamp(start.light+y/stage.clientHeight,.05,1));
    if(mode==='volume')ctx.setVolume(clamp(start.vol+y/stage.clientHeight,0,1));
  };
  function end(e){
    if(!points.delete(e.pointerId))return;
    cancelHold();
    if(points.size)return;
    if(mode==='seek')ctx.commit(e.type==='pointercancel');
    if(mode==='tap'&&e.type==='pointerup'){
      if(performance.now()-last<300&&side===start.left){
        clearTimeout(tap);ctx.skip(start.left?-1:1);last=0;
      }else{
        side=start.left;last=performance.now();clearTimeout(tap);tap=setTimeout(ctx.showKeys,310);
      }
    }
    mode='';
  }
  stage.onpointerup=stage.onpointercancel=end;
  return ()=>{points.clear();cancelHold();clearTimeout(tap);mode='';last=0};
}
