// Planera veckan (dra pass mellan dagar) och Söndagskollen. Exponerar window.Planera = { Vecka, Sondag }.
// Data kommer från Yoga.vecka, och Yoga.sparaVecka räknar ut vad som ska sparas.
(function(){
'use strict';
var h=React.createElement,S=React.useState,R=React.useRef,E=React.useEffect;
var ORD={yoga:0,gym:1,kvall:2};
var kom=function(x){return String(x).replace('.',',');};
function flytta(P,id,till,dagar){
 var x=P.find(function(p){return p.id===id;});
 if(!x||x.last||x.d===till||(till>=0&&dagar[till].forbi))return P;
 var b=till>=0?P.find(function(p){return p.t===x.t&&p.d===till;}):null;
 if(b&&(b.last||(x.d>=0&&dagar[x.d].forbi)))return P;
 return P.map(function(p){return p.id===id?Object.assign({},p,{d:till}):b&&p.id===b.id?Object.assign({},p,{d:x.d}):p;});
}
function Vecka(pr){
 var D=pr.data,P=D.pass,dagar=D.dagar,_v=S(null),vald=_v[0],setV=_v[1],_d=S(null),dr=_d[0],setD=_d[1],g=R(null),blockera=R(false),forsta=R(null);
 E(function(){return function(){g.current=null;};},[]);
 var set=function(id,z){var n=flytta(P,id,z,dagar);if(n!==P){if(!forsta.current)forsta.current=P;pr.spara(n);}};
 var till=function(c){var el=document.elementFromPoint(c.x1,c.y1),z=el&&el.closest('[data-dag]');return z?+z.getAttribute('data-dag'):null;};
 var rita=function(c){setD({id:c.id,x:c.x1-c.x,y:c.y1-c.y+window.scrollY-c.sy,z:till(c)});};
 var rulla=function(){var c=g.current;if(!c||!c.pa)return;var H=window.innerHeight,v=c.y1<100?-Math.ceil((100-c.y1)/6):c.y1>H-120?Math.ceil((c.y1-H+120)/6):0;if(v>0)v=Math.min(v,Math.max(0,c.mx-window.scrollY));if(v){var f=window.scrollY;window.scrollBy(0,v);if(window.scrollY!==f)rita(c);}requestAnimationFrame(rulla);};
 var ner=function(p){return function(e){if(p.last||(e.pointerType!=='mouse'&&!e.target.closest('.grepp'))||e.button)return;g.current={id:p.id,x:e.clientX,y:e.clientY,x1:e.clientX,y1:e.clientY,pa:false,sy:window.scrollY,mx:document.documentElement.scrollHeight-window.innerHeight};try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}};};
 var ror=function(e){var c=g.current;if(!c)return;c.x1=e.clientX;c.y1=e.clientY;if(!c.pa){if(Math.hypot(c.x1-c.x,c.y1-c.y)<6)return;c.pa=true;requestAnimationFrame(rulla);}rita(c);};
 var upp=function(e){var c=g.current;g.current=null;if(!c||!c.pa){setD(null);return;}blockera.current=true;setTimeout(function(){blockera.current=false;},60);var z=e.type==='pointercancel'?null:till(c);setD(null);setV(null);if(z!=null)set(c.id,z);};
 var tryck=function(p){return function(e){e.stopPropagation();if(blockera.current)return;if(vald&&vald!==p.id){set(vald,p.d);setV(null);}else setV(vald===p.id?null:p.id);};};
 var lagg=function(z){return function(){if(blockera.current||!vald)return;set(vald,z);setV(null);};};
 var kort=function(p){var a=dr&&dr.id===p.id;return h('button',{key:p.id,type:'button',className:'pk'+(p.klar?' klar':'')+(p.last?' last':'')+(vald===p.id?' vald':'')+(a?' drar':''),'data-t':p.t,'aria-pressed':vald===p.id,'aria-label':p.n+', '+(p.d<0?'hoppas över':dagar[p.d].namn)+(p.klar?', gjort':p.last?'':'. Tryck och välj sedan dag.'),style:a?{transform:'translate('+dr.x+'px,'+dr.y+'px) rotate(1.5deg)'}:null,onPointerDown:ner(p),onPointerMove:ror,onPointerUp:upp,onPointerCancel:upp,onClick:tryck(p)},h('span',{className:'tx'},h('b',null,p.n),h('small',null,p.m+' min')),h('span',{className:'grepp','aria-hidden':true},h('svg',{width:12,height:18,viewBox:'0 0 12 18',fill:'currentColor'},[3,9,15].map(function(y){return[h('circle',{key:y,cx:3,cy:y,r:1.6}),h('circle',{key:y+'b',cx:9,cy:y,r:1.6})];}))));};
 var rad=function(d){return P.filter(function(p){return p.d===d;}).sort(function(a,b){return ORD[a.t]-ORD[b.t];});};
 var min=P.reduce(function(s,p){return s+(p.d>=0&&p.t!=='gym'?p.m:0);},0),gd=P.filter(function(p){return p.t==='gym'&&p.d>=0;}).map(function(p){return p.d;}).sort(),irad=gd.some(function(d,i){return i&&d-gd[i-1]===1;});
 var V=vald&&P.find(function(p){return p.id===vald;}),vd=V&&V.d>=0?dagar[V.d]:null,flyttbar=V&&!V.last;
 var tips=flyttbar?'Tryck på dagen du vill flytta '+V.n+' till.':irad?'Två gymdagar i rad. En dag emellan ger bättre återhämtning.':min<pr.golv?'Under '+pr.golv+' minuter yoga. Helt okej en lugn vecka.':'Dra ett pass till en annan dag, eller tryck på passet och sedan på dagen.';
 return h('section',{className:'ia','aria-label':'Planera veckan'},h('div',{className:'pv-huvud'},h('div',null,h('h2',null,pr.rubrik||'Vecka '+D.vecka),h('p',{className:'dov'},dagar[0].datum+' till '+dagar[6].datum)),h('div',{className:'pv-mal'},h('b',null,min),h('p',{className:'dov'},'min yoga, '+gd.length+' gym'))),
  h('div',{className:'pv'},dagar.map(function(x,d){var r=rad(d);return h('div',{key:d,'data-dag':d,className:'pv-dag'+(x.idag?' idag':'')+(x.forbi?' forbi':'')+(dr&&dr.z===d&&!x.forbi?' mal-har':'')+(flyttbar&&!x.forbi?' kan':''),onClick:lagg(d)},h('div',{className:'pv-namn'},h('strong',null,x.namn.slice(0,3)),x.idag?'i dag':x.datum),r.map(kort),r.length?null:h('span',{className:'dov pv-tom'},'Vila'));})),
  V?h('div',{className:'pv-val'},h('strong',null,V.n),
    pr.onKlar&&vd&&(vd.forbi||vd.idag)?h('button',{type:'button',onClick:function(){pr.onKlar(V,vd.key);setV(null);}},V.klar?'Ta bort bocken':'Bocka av'):null,
    pr.lank&&pr.lank(V)?h('a',{href:pr.lank(V),target:'_blank',rel:'noopener'},'Starta'):null,
    flyttbar&&V.d>=0?h('button',{type:'button',onClick:lagg(-1)},'Hoppa över'):null,h('button',{type:'button',onClick:function(){setV(null);}},'Avbryt')):null,
  h('div',{className:'pv-fot'},h('div',{'data-dag':-1,className:'pv-vila'+(dr&&dr.z===-1?' mal-har':'')+(flyttbar?' kan':''),onClick:lagg(-1)},rad(-1).length?rad(-1).map(kort):h('span',{className:'dov'},'Dra hit det du vill hoppa över')),h('p',{className:'pv-tips','aria-live':'polite'},tips),forsta.current?h('button',{type:'button',className:'kn tyst',onClick:function(){var f=forsta.current;forsta.current=null;setV(null);pr.spara(f);}},'Ångra flyttarna'):null));
}
function Band(pr){
 var g=R(null),w=26,v=pr.v,set=pr.set;
 var ner=function(e){g.current={x:e.clientX,v:v};e.currentTarget.setPointerCapture(e.pointerId);},ror=function(e){if(!g.current)return;var n=g.current.v-(e.clientX-g.current.x)/(w*1.4);set(Math.max(60,Math.min(120,Math.round(n*10)/10)));},upp=function(){g.current=null;};
 var T=[];for(var c=Math.floor(v)-18;c<=v+18;c++)for(var m=0;m<2;m++)T.push(c+m/2);
 return h('div',{className:'band',role:'slider',tabIndex:0,'aria-label':'Midjemått','aria-valuemin':60,'aria-valuemax':120,'aria-valuenow':v,'aria-valuetext':String(v).replace('.',',')+' centimeter',onPointerDown:ner,onPointerMove:ror,onPointerUp:upp,onPointerCancel:upp,onKeyDown:function(e){var d={ArrowLeft:-.1,ArrowRight:.1}[e.key];if(d){e.preventDefault();set(Math.round((v+d)*10)/10);}}},
  h('svg',{width:1,height:122},T.map(function(t){var x=(t-v)*w*1.4,hel=t%1===0;return h('g',{key:t,transform:'translate('+x+' 0)'},h('line',{y1:0,y2:hel?46:26,stroke:'#2A2106',strokeWidth:hel?2.4:1.4}),hel?h('text',{y:76,textAnchor:'middle',fontSize:22,fontWeight:600,fill:'#2A2106'},t):null);})),h('div',{className:'nal'}));
}

function Sondag(pr){
 var _i=S(0),i=_i[0],setI=_i[1],_r=S(1),rk=_r[0],setR=_r[1],_m=S(pr.midja.start),m=_m[0],setM=_m[1],g=R(null),U=pr.utfall,SISTA=4;
 var ga=function(n){n=Math.max(0,Math.min(SISTA,n));if(n!==i){setR(n>i?1:-1);setI(n);window.scrollTo(0,0);}};
 var forra=pr.midja.forra,diff=forra!=null?Math.round((m-forra)*10)/10:null,F=pr.fokus.val.find(function(x){return x.id===pr.fokus.valt;})||pr.fokus.val[0];
 var fram=function(){if(i===1)pr.midja.spara(m);if(i===2)pr.fokus.valj(F.id);if(i===3)pr.klar();if(i===SISTA)pr.stang();else ga(i+1);};
 var steg=[
  function(){var mx=Math.max.apply(null,[480].concat(U.natter.map(function(x){return x.min||0;})));return h('section',{className:'ia'},h('h2',null,'Så gick veckan'),h('p',{className:'dov'},U.text),h('div',{className:'so-siff'},U.siffror.map(function(x){return h('div',{key:x[1]},h('b',null,x[0]),h('span',null,x[1]));})),h('p',{className:'dov'},'Sömn per natt, grönt når ditt mål på '+pr.malText),h('div',{className:'so-stapl'},U.natter.map(function(x){return h('div',{key:x.key,title:x.txt},h('i',{className:x.min>=U.mal?'ok':'',style:{height:(x.min?Math.max(6,Math.round((x.min-180)/(mx-180)*100)):3)+'px'}}),x.dag);})));},
  function(){return h('section',{className:'ia'},h('h2',null,'Dags att mäta midjan'),h('p',{className:'dov'},'Dra i måttbandet tills det stämmer. Mät på samma ställe varje gång, efter en utandning.'),h('p',{className:'so-varde'},kom(m.toFixed(1)),h('small',null,' cm')),h(Band,{v:m,set:setM}),h('p',{className:'dov',style:{textAlign:'center'}},(diff==null?'Första mätningen.':diff===0?'Samma som förra mätningen, '+pr.midja.nar+'.':kom(Math.abs(diff))+' cm '+(diff<0?'mindre':'mer')+' än '+pr.midja.nar+'.')),h('p',{style:{textAlign:'center',marginTop:'8px'}},h('button',{type:'button',className:'ia-lank ia-knapp',onClick:function(){ga(2);}},'Hoppa över mätningen')));},
  function(){return h(window.Interaktiv.Fokus,{rubrik:'Nästa veckas fokus',valt:F.id,onValj:pr.fokus.valj,dagarKvar:7,val:pr.fokus.val});},
  function(){return h(Vecka,Object.assign({rubrik:'Stämmer nästa vecka?'},pr.plan));},
  function(){var gy=pr.plan.data.pass.filter(function(p){return p.t==='gym'&&p.d>=0;}).sort(function(a,b){return a.d-b.d;}).map(function(p){return pr.plan.data.dagar[p.d].namn.toLowerCase();}),mt=pr.midja.dagens();return h('section',{className:'ia'},h('h2',null,'Veckan är klar.'),h('p',{style:{fontSize:'17px',lineHeight:1.65,marginTop:'14px'}},(mt?'Midjan '+kom(mt)+' cm. ':'')+'Fokus: '+F.rubrik.charAt(0).toLowerCase()+F.rubrik.slice(1)+'. '+(gy.length?'Gym '+(gy.length>1?gy.slice(0,-1).join(', ')+' och ':'')+gy[gy.length-1]+'.':'Inget gym inplanerat.')));}];
 var fri=function(e){return !e.target.closest('.band,.pk,button,a');};
 return h('div',{className:'so'+(i===3?' bred':''),onPointerDown:function(e){g.current=e.pointerType!=='mouse'&&fri(e)?{x:e.clientX,y:e.clientY}:null;},onPointerUp:function(e){var c=g.current;g.current=null;if(c){var x=e.clientX-c.x;if(Math.abs(x)>60&&Math.abs(x)>Math.abs(e.clientY-c.y)*1.6)ga(i+(x<0?1:-1));}},onPointerCancel:function(){g.current=null;},style:{touchAction:'pan-y'}},
  h('div',{className:'so-prick ia-bar'},steg.map(function(_,k){return h('button',{key:k,type:'button',className:k<=i?'pa':'','aria-label':'Kort '+(k+1)+' av 5',onClick:function(){ga(k);}},h('i'));})),
  h('div',{key:i,className:'so-kort',style:{'--fr':rk>0?'48px':'-48px'}},steg[i]()),
  h('div',{className:'so-nav ia-bar'},h('button',{type:'button',className:'kn tyst',style:{visibility:i?'visible':'hidden'},onClick:function(){ga(i-1);}},'Tillbaka'),h('button',{type:'button',className:'kn',onClick:fram},['Nästa','Spara måttet','Välj det här','Spara veckan','Till startsidan'][i])));
}
window.Planera={Vecka:Vecka,Sondag:Sondag};
})();
