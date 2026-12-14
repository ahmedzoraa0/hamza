// Original landscape layers. Only the fixed catalogue ids below select artwork.
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const path=(d,fill,attr='')=>'<path d="'+d+'" fill="'+fill+'" '+attr+'/>';
const dot=(x,y,r,c,a=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+a+'"/>';
const at=(x,y,s,shape)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+shape+'</g>';
const rectangle=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const sky=(a,b,c)=>'<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".67" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient></defs>'+rectangle(0,0,1200,720,'url(#sky)');
const stars=()=>repeat(75,i=>dot((i*337)%1200,(i*i*87+43)%360,.6+i%3*.5,'#fff8ce',.25+(i%5)*.11));
const wings=s=>s+'<g transform="scale(-1 1)">'+s+'</g>';
const mirror=s=>s+'<g transform="translate(1200 0) scale(-1 1)">'+s+'</g>';
const leaf=path('M0 0 Q-14 -42 18 -66 Q46 -17 0 0','currentColor')+path('M0 0L17 -50','none','stroke="#fff6" stroke-width="1.5"');
const snow=repeat(6,i=>path('M0 0V-13M-4 -9L0 -5L4 -9','none','stroke="#f2ffff" stroke-width="1.5" transform="rotate('+i*60+')"'));
const star=repeat(2,i=>path('M-22 -22H22V22H-22Z','none','stroke="#edc985" stroke-width="2" transform="rotate('+i*45+')"'));
const lotus=repeat(5,i=>path('M0 0Q-19 -20 0 -49Q19 -20 0 0',i%2?'#309991':'#206786','stroke="#e4bc71" stroke-width="2" transform="rotate('+(i-2)*28+')"'));
const flower=repeat(6,i=>'<ellipse rx="10" ry="19" cy="-16" fill="#ffb6ce" transform="rotate('+i*60+')"/>')+dot(0,0,9,'#ffd889');
const dune=path('M0 500Q248 472 474 539T1200 480V720H0Z','#143647')+path('M0 563Q280 513 602 605T1200 540V720H0Z','#0b2232');
function temple(){
  const column=rectangle(-40,0,80,520,'#143842')+repeat(7,i=>rectangle(-38+i*11,0,6,510,i%2?'#18434b':'#255058'))+
    rectangle(-47,30,94,34,'#bd8841')+rectangle(-46,34,92,22,'#164356')+repeat(4,i=>at(i*21-32,54,.37,lotus))+
    path('M-43 15L-72 -61H72L43 15Z','#124457','stroke="#e7bc6c" stroke-width="3"')+at(0,12,1.45,lotus)+
    rectangle(-76,-70,152,12,'#c69553')+rectangle(-53,481,106,28,'#a97a46')+rectangle(-62,501,124,26,'#23444b')+
    repeat(6,i=>at(0,107+i*61,.8,i%2?lotus:star));
  const pyramid=(x,y,size)=>at(x,y,size,path('M-170 160L0 0L175 160Z','#b27f4b')+path('M0 0L-33 160H175Z','#483d40')+repeat(11,i=>rectangle(-14*i,13*i,11*i,1.3,'#dcac66')));
  return sky('#021c30','#936448','#0e3340')+stars()+dot(848,261,98,'#fbd986',.9)+dot(848,261,113,'#ffd487',.2)+
    pyramid(412,332,.8)+pyramid(761,287,1.2)+pyramid(940,353,.75)+rectangle(0,477,1200,243,'#17515c')+
    repeat(40,i=>rectangle((107*i)%1200,486+(i*29)%222,30+(i*23)%92,2,i%3?'#206872':'#c69e65'))+
    mirror(at(205,189,.63,column)+at(65,112,1.05,column))+rectangle(0,0,1200,49,'#102f3c')+
    repeat(36,i=>at(i*34,45,.7,lotus))+rectangle(0,48,1200,4,'#dbb369')+
    mirror(repeat(6,i=>at(i*44,710-i%2*32,1.44,lotus)))+at(600,44,.9,dot(0,0,28,'#d89741')+wings(repeat(6,i=>path('M-30 '+(i*6-20)+'L'+(-170+i*20)+' '+(i*10-30)+'L-30 '+(i*6-14)+'Z',i%2?'#caa75e':'#2e9eaa'))));
}
function winter(){
 const pine=path('M0 0L-35 84H-16L-50 138H-31L-65 196H65L31 138H50L16 84H35Z','#154463')+
   path('M0 0L-35 84L-4 63L13 78L35 84ZM-20 89L-50 138L-8 116L9 130L50 138L22 93L26 116L0 102L-21 115ZM-38 148L-65 196L-12 167L4 184L65 196L31 144L34 170L1 151L-25 168Z','#c3edf8');
 return sky('#0b2645','#568cbb','#dce7f0')+stars()+dot(236,143,75,'#e6f8fc')+
   path('M0 384L213 123L485 433L750 204L875 338L1056 134L1200 350V680H0Z','#38648b')+
   path('M73 298L213 123L342 270L233 213L246 257L181 220ZM675 271L750 204L853 319L742 259L702 297ZM918 287L1056 134L1175 312L1059 217L1035 281L1006 235Z','#addef1')+
   path('M0 480Q343 403 656 510T1200 435V720H0Z','#77b3ce')+
   repeat(18,i=>at((i*239)%1200,434-(i*43)%117,.54+i%5*.12,pine))+
   path('M0 514Q230 485 620 575T1200 473V720H0Z','#baddeb')+mirror(at(67,277,1.77,pine)+at(164,402,1.21,pine))+
   path('M0 595Q346 687 620 613T1200 625V720H0Z','#ebf8ff');
}
function garden(id){
  const fall=id==='autumn',pink=id==='spring';
  const tones=fall?['#873625','#d57529','#f3b347']:pink?['#e77dab','#fc95bf','#fcdec3']:['#135445','#287655','#60b583'];
  const tint=fall?'#a85228':pink?'#86446c':'#21674e';
  return sky(fall?'#392235':pink?'#382746':'#072624',tint,fall?'#efa146':pink?'#ed9895':'#72a466')+
    dot(925,188,97,'#ffebb1',.46)+dune+
    mirror(path('M0 720V0H36L89 128L265 22L105 183L99 359L215 302L84 415L164 720Z',fall?'#462729':pink?'#461e39':'#0b372b')+
    repeat(83,i=>dot((i*i*79)%465,((i*41)%155)-56-((i*i*79)%465)*.14,30+(i*17)%51,tones[i%3],.9))+
    repeat(19,i=>'<g color="'+tones[i%3]+'" transform="translate('+((i*79)%430)+' 715) rotate('+((i*23)%90-45)+') scale('+(1+i%4*.72)+')">'+leaf+'</g>')+
    repeat(18,i=>at((i*113)%410,648-(i*29)%96,.3+i%5*.11,pink?flower:dot(0,0,6,'#f9ca66'))));
}
function seaside(retro){
  const palm=path('M0 390Q88 198 0 0Q131 201 32 390Z','#1c3641')+repeat(7,i=>path('M0 0Q60 -86 188 -16Q122 -20 113 -2L90 -12L86 1Q37 -15 0 0','#165056','transform="rotate('+(-143+i*43)+')"'));
  return sky(retro?'#230d4f':'#096797',retro?'#cb4282':'#ffa765','#313873')+dot(830,274,143,'#ffdb80')+
    (retro?repeat(11,i=>rectangle(674,241+i*16,315,2+i*.76,'#ad4189'))+rectangle(0,431,1200,289,'#140f36')+
    repeat(28,i=>path('M600 430L'+(i*152-1500)+' 720','none','stroke="#9d3fe5" stroke-width="2"'))+repeat(12,i=>rectangle(0,430+i*i*2.4,1200,2,'#bd53ee'))+stars():
    rectangle(0,420,1200,300,'#168dab')+repeat(22,i=>path('M0 '+(420+i*12)+'Q150 '+(390+i*12)+' 300 '+(420+i*12)+'T600 '+(420+i*12)+'T900 '+(420+i*12)+'T1200 '+(420+i*12),'none','stroke="'+(i%2?'#86eeec':'#1d728d')+'" stroke-width="4" opacity=".62"'))+
    path('M0 510Q207 763 751 589T1200 612V720H0Z','#ffd790')+at(83,172,1.3,palm)+at(1090,324,.83,palm));
}
function arcade(id){
 if(id==='minecraft')return sky('#2e6295','#8dbad1','#a6cc9a')+rectangle(825,117,105,105,'#fff6cd')+
  repeat(21,i=>rectangle((i*97)%1200,(i*83)%240,96,26,'#ffffff38'))+repeat(20,i=>{
    const y=347+(i*7%4)*48;
    return rectangle(i*60,y,60,400,'#784c3d')+rectangle(i*60,y,60,51,'#609639')+repeat(26,k=>rectangle(i*60+(k*7%5)*12,y+((k*19+i)%26)*13,12,13,'#10160328'));
  });
 if(id==='lego')return sky('#102747','#26578b','#133451')+mirror(repeat(6,i=>repeat(i%2?3:4,j=>{
   const x=j*115-(i%2)*58,y=624-i*94;
   if(x>205&&i>1)return '';
   return at(x,y,1,rectangle(0,0,112,92,['#efbf36','#bd353d','#207cb9','#258879'][(j+i)%4])+repeat(4,k=>dot(30+k%2*52,23+Math.floor(k/2)*45,18,'#0004')+dot(30+k%2*52,19+Math.floor(k/2)*45,17,'#ffffff35'))+rectangle(0,86,112,6,'#0003'));
 })));
 if(id==='roblox')return sky('#331c38','#814858','#202538')+repeat(22,i=>at((i*137)%1200,376+(i*47)%300,.3+i%5*.19,path('M0 0L70 -34L140 0L70 34Z','#f4afb0')+path('M0 0L70 34V136L0 104Z','#af424c')+path('M70 34L140 0V104L70 136Z','#6a233c')))+stars();
 return sky('#160f41','#424da3','#133b61')+repeat(10,i=>'<circle cx="'+i*142+'" cy="'+(i*137%756)+'" r="'+(100+i*18)+'" fill="'+(i%2?'#63fafa1c':'#ffd3fe21')+'" stroke="#ffffff52" stroke-width="3"/>');
}
function courtyard(){
 const arch=path('M0 0H1200V720H1061V340Q1070 188 600 36Q130 188 139 340V720H0Z','#0b494e','stroke="#dea958" stroke-width="9"');
 return sky('#081d39','#24666a','#3a8681')+stars()+dot(762,148,61,'#ffe7a1')+dot(785,131,58,'#123955')+
   repeat(8,i=>at(i*178,462+i%3*36,1,path('M-90 146V0Q-90 -33 0 -75Q90 -33 90 0V146Z','#12343f')+rectangle(-2,-105,4,45,'#e5b469')))+arch+
   mirror(repeat(17,i=>at(i%2?36:103,i*46,1,star))+at(255,133,1,rectangle(-1,-133,2,130,'#e8be78')+path('M0 0L33 35L22 97L0 115L-22 97L-33 35Z','#edb654','stroke="#ad7524" stroke-width="5"')+at(0,61,.69,star)+dot(0,59,72,'#ffc05a',.13)))+rectangle(0,628,1200,92,'#12303d')+repeat(21,i=>at(i*60,687,.9,star));
}
export function drawWorld(art,id){
 const scene=id==='egyptian'?temple():id==='winter'?winter():id==='islamic'?courtyard():
  ['foliage','spring','autumn'].includes(id)?garden(id):['summer','retro95'].includes(id)?seaside(id==='retro95'):arcade(id);
 const weather={winter:snow,spring:flower,autumn:leaf,foliage:leaf,summer:dot(0,0,8,'#ffefa0'),egyptian:dot(0,0,4,'#ffdf94'),islamic:star}[id];
 const particles=weather?repeat(id==='winter'?50:17,i=>'<g transform="translate('+((i*173)%1200)+' 0)"><g class="drifter" style="animation-duration:'+(12+i%9)+'s;animation-delay:-'+((i*19)%30)+'s" color="'+(id==='autumn'?'#fdb85e':'#74d8a7')+'">'+at(0,0,(id==='winter'?.36:.13)+i%4*.1,weather)+'</g></g>'):'';
 art.setAttribute('aria-hidden','true');
 art.innerHTML='<svg viewBox="0 0 1200 720" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><g class="backdrop">'+scene+'</g>'+particles+'</svg>';
}
