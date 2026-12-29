// Interaktiva delar på startsidan: din dag (i dag och veckan), läggtidsratten, veckans fokus och livshjulet.
// Exponerar window.Interaktiv = { Dag, Ratt, Fokus, Hjul }. Allt går även att styra med tangentbord.
(function(){
  'use strict';
  var h = React.createElement, useState = React.useState, useRef = React.useRef, useEffect = React.useEffect;
  var kl = function(m){ m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); };
  var tid = function(m){ m = Math.round(m); var t = Math.floor(m/60), r = m % 60; return t + ' h' + (r ? ' ' + r + ' min' : ''); };
  var punkt = function(cx, cy, r, grad){ var a = grad * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  var bage = function(cx, cy, r, a, b){ var p = punkt(cx,cy,r,a), q = punkt(cx,cy,r,b); return 'M' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + q[0].toFixed(2) + ' ' + q[1].toFixed(2); };

  function Dag(props){
    var I = props.idag, delar = I.delar, n = delar.length, k = delar.filter(function(d){ return d.klar; }).length;
    var forra = useRef(k), _p = useState(false), puls = _p[0], setPuls = _p[1];
    useEffect(function(){ if (k > forra.current) { setPuls(true); var t = setTimeout(function(){ setPuls(false); }, 550); forra.current = k; return function(){ clearTimeout(t); }; } forra.current = k; }, [k]);
    var gap = n > 1 ? Math.min(13, 60 / n) : 0, seg = 360 / n, bredd = n > 8 ? 11 : 15, gapR = gap + (n > 1 ? 4 : 0);
    var rad = function(d){ return h('li', { key:d.id, className:'ia-rh' }, h('button', { type:'button', className:'ia-rad' + (d.klar ? ' pa' : ''), 'aria-pressed':!!d.klar, 'aria-label':(d.klar ? 'Ta bort bocken för ' : 'Bocka av ') + d.namn, onClick:d.toggle }, h('i', { 'aria-hidden':true }, d.klar ? '✓' : ''), h('span', null, d.namn), h('em', null, d.kort || '')),
      d.href && !d.klar ? h('a', { className:'ia-lank ia-start', href:d.href, target:'_blank', rel:'noopener' }, 'Starta') : h('span', { className:'ia-start' })); };
    var dagvy = h('div', { className:'ia-dag' + (k === n ? ' full' : '') },
      h('div', { className:'ia-ring', role:'img', 'aria-label':k + ' av ' + n + ' klart i dag' },
        h('svg', { width:200, height:200, viewBox:'0 0 200 200', 'aria-hidden':true }, delar.map(function(d, i){ return h('path', { key:i, className:'ia-seg' + (i < k ? ' pa' : ''), d:bage(100,100,88, -90 + i*seg + gapR/2, -90 + (i+1)*seg - gapR/2 - (n === 1 ? .01 : 0)), fill:'none', strokeWidth:bredd, strokeLinecap:'round' }); })),
        h('div', { className:'ia-mitt' }, h('b', null, k), h('span', null, k === n ? 'allt klart' : 'av ' + n + ' klart'))),
      h('div', { style:{ minWidth:0 } }, h('ul', { className:'ia-rader' }, delar.concat(I.bonus).map(rad)),
        I.byt ? h('div', { className:'ia-byt' }, I.byt.auto ? h('p', { className:'dov' }, 'Passet är anpassat efter natten.') : null, I.byt.val.map(function(x){ return h('button', { key:x.id, type:'button', 'aria-pressed':x.on, onClick:x.valj }, x.namn); }), h('button', { type:'button', onClick:props.onOpen }, 'Annat pass')) : props.kansla || null));
    return h('section', { className:'ia' + (puls ? ' ia-puls' : ''), 'aria-label':'Din dag' }, h('div', { className:'ia-topp' }, h('h2', null, 'Din dag')), dagvy);
  }

  // Vanor: eget kort som alltid är framme. En rad per vana, sju dagar, egna vanor läggs till här.
  function Vanor(props){
    var _n = useState(''), ny = _n[0], setNy = _n[1], _a = useState(false), andra = _a[0], setAndra = _a[1], egna = props.vecka.some(function(v){ return v.dag.delar.concat(v.dag.bonus).some(function(d){ return d.egen; }); });
    var lagg = function(e){ e.preventDefault(); var t = ny.trim(); if (t) { props.onNyVana(t); setNy(''); } };
    // veckan: en rad per sak, sju dagar
    var rader = [], ser = {};
    props.vecka.forEach(function(v){ v.dag.delar.concat(v.dag.bonus).forEach(function(d){ if (!ser[d.id]) { ser[d.id] = 1; rader.push(d); } }); });
    var ORD = { yoga:0, med:1, lunch:2, gym:3, bok:4, dagbok:5, kvall:7 }; rader.sort(function(a,b){ return (ORD[a.id] == null ? 6 : ORD[a.id]) - (ORD[b.id] == null ? 6 : ORD[b.id]); });
    var NAMN = { yoga:'Yoga', med:'Meditation', lunch:'Lunchpass', gym:'Gym', kvall:'Legs up the wall' };
    var lista = h('div', { className:'ia-vanor' }, rader.map(function(r){ var namn = NAMN[r.id] || r.namn; return h('div', { key:r.id, className:'ia-vana' },
        h('div', { style:{ minWidth:0 } }, h('strong', null, namn), h('p', { className:'rakna' }, r.id === 'gym' ? props.antal(r.id) + ' pass på 30 dagar' : props.antal(r.id) + ' av 30 dagar'), andra && r.egen ? h('button', { type:'button', className:'ia-bort', onClick:function(){ props.onBortVana(r.egen, r.namn); } }, 'Ta bort') : null),
        h('div', { className:'ia-prickar' }, props.vecka.map(function(v){ var d = v.dag.delar.concat(v.dag.bonus).find(function(x){ return x.id === r.id; });
          if (!d) return h('span', { key:v.n, className:'tom', 'aria-hidden':true }, h('i', null));
          return h('button', { key:v.n, type:'button', disabled:v.fram, 'aria-pressed':!!d.klar, 'aria-label':namn + ', ' + v.n, className:(d.klar ? 'pa ' : '') + (v.idag ? 'idag' : ''), onClick:d.toggle }, h('i', { 'aria-hidden':true }, d.klar ? '✓' : v.n.charAt(0))); }))); }));
    return h('section', { className:'ia', 'aria-label':'Vanor' },
      h('div', { className:'ia-topp', style:{ alignItems:'center' } }, h('h2', null, 'Vanor'), h('button', { type:'button', className:'ia-lank ia-knapp', 'aria-expanded':andra, onClick:function(){ setAndra(!andra); } }, andra ? 'Klar' : 'Lägg till vana')),
      andra ? h('form', { className:'ia-ny', style:{ margin:'0 0 14px' }, onSubmit:lagg }, h('input', { value:ny, maxLength:30, placeholder:'Till exempel: ingen mobil i sängen', 'aria-label':'Ny vana', onChange:function(e){ setNy(e.target.value); } }), h('button', { type:'submit' }, 'Lägg till')) : null,
      andra && egna ? h('p', { className:'dov', style:{ margin:'0 0 10px' } }, 'Dina egna vanor kan du ta bort i listan.') : null,
      lista, h('p', { className:'dov', style:{ marginTop:'14px' } }, props.summa));
  }

  // Läggtidsratten: dra månen, se hur mycket sömn det blir. 20:00 till 00:30.
  function Ratt(props){
    var A0 = 1200, A1 = 1470, G0 = 180, G1 = 360, ref = useRef(null), drar = useRef(false);
    var _l = useState(null), lok = _l[0], setLok = _l[1], v = lok != null ? lok : Math.max(A0, Math.min(A1, props.valt || props.rek));
    var till = function(m){ return G0 + (Math.max(A0, Math.min(A1, m)) - A0) / (A1 - A0) * (G1 - G0); };
    var fran = function(e){ var b = ref.current.getBoundingClientRect(), s = 320 / b.width, x = (e.clientX - b.left)*s - 160, y = (e.clientY - b.top)*s - 160; var g = Math.atan2(y, x) * 180 / Math.PI; if (g < 0) g += 360; if (g < 180) g = x < 0 ? 180 : 360; return Math.round((A0 + (g - G0)/(G1 - G0)*(A1 - A0)) / 5) * 5; };
    var spara = function(m){ setLok(null); props.onValt(m); };
    var somn = Math.round((props.uppMin + 1440 - v - props.vaken) / 5) * 5, ok = somn >= props.malMin - 2, m = punkt(160,160,134,till(v)), diff = props.malMin - somn;
    return h('section', { className:'ia', 'aria-label':'I kväll' },
      h('div', { className:'ia-topp', style:{ marginBottom:'22px' } }, h('h2', null, 'I kväll'), h('span', { className:'dov' }, 'Mål ' + tid(props.malMin))),
      h('div', { className:'ia-ratt', ref:ref,
        onPointerDown:function(e){ if (!(e.target.closest && e.target.closest('.ia-mane, .traff'))) return; drar.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} setLok(fran(e)); },
        onPointerMove:function(e){ if (drar.current) setLok(fran(e)); },
        onPointerUp:function(e){ if (drar.current) { drar.current = false; spara(fran(e)); } }, onPointerCancel:function(){ drar.current = false; setLok(null); } },
        h('svg', { viewBox:'0 0 320 188' },
          h('path', { className:'traff', d:bage(160,160,134,G0,G1), fill:'none', stroke:'transparent', strokeWidth:44, strokeLinecap:'round' }),
          h('path', { className:'bage', d:bage(160,160,134,G0,G1) }), till(props.rek) > G0 ? h('path', { className:'mal', d:bage(160,160,134,G0,till(props.rek)) }) : null,
          [1200,1260,1320,1380,1440].map(function(x){ var q = punkt(160,160,108,till(x)); return h('text', { key:x, className:'tick', x:q[0], y:q[1] + 4 }, String(Math.floor(x/60) % 24).padStart(2,'0')); }),
          h('g', { className:'ia-mane', role:'slider', tabIndex:0, 'aria-label':'Läggtid', 'aria-valuemin':A0, 'aria-valuemax':A1, 'aria-valuenow':v, 'aria-valuetext':kl(v) + ', ger ' + tid(somn) + ' sömn', transform:'translate(' + m[0].toFixed(1) + ' ' + m[1].toFixed(1) + ')',
            onKeyDown:function(e){ var d = { ArrowLeft:-5, ArrowDown:-5, ArrowRight:5, ArrowUp:5 }[e.key]; if (d) { e.preventDefault(); spara(Math.max(A0, Math.min(A1, v + d))); } } },
            h('circle', { r:24, fill:'transparent' }), h('circle', { r:18, fill:'#F4F1E6', stroke:'rgba(0,0,0,.12)' }), h('circle', { cx:-5, cy:-5, r:4, fill:'#D9D4C2' }), h('circle', { cx:6, cy:3, r:5.5, fill:'#DED9C8' }), h('circle', { cx:-4, cy:8, r:2.6, fill:'#D9D4C2' }))),
        h('div', { className:'ia-tid' }, h('b', null, kl(v)), h('span', { className:ok ? 'ok' : '' }, tid(somn) + ' sömn'))),
      h('div', { className:'ia-upp' }, h('button', { type:'button', 'aria-label':'Upp en kvart tidigare', onClick:function(){ props.onUpp(props.uppMin - 15); } }, '\u2212'), h('span', null, 'Upp ', h('strong', { style:{ fontWeight:600 } }, kl(props.uppMin))), h('button', { type:'button', 'aria-label':'Upp en kvart senare', onClick:function(){ props.onUpp(props.uppMin + 15); } }, '+')),
      h('p', { className:'dov', style:{ textAlign:'center', marginTop:'10px' } }, ok ? (v < props.vanLagg - 9 ? 'Räcker till målet. ' + (props.vanLagg - v) + ' min tidigare än du brukar.' : 'Räcker till målet.') : tid(diff).replace('0 h ', '') + ' under målet. Dra till ' + kl(props.rek) + ' för att nå det.'),
      props.extra || null);
  }

  // Veckans fokus: varje avklarad dag är ett steg mot toppen. Missar man en dag börjar man inte om.
  var LED = [[14,150],[66,128],[112,136],[158,98],[204,106],[246,62],[300,22]];
  function Fokus(props){
    var f = props.val.find(function(x){ return x.id === props.valt; }) || props.val[0], N = f.mal, k = Math.min(f.gjort, N);
    var L = [0]; for (var i = 1; i < LED.length; i++) L.push(L[i-1] + Math.hypot(LED[i][0]-LED[i-1][0], LED[i][1]-LED[i-1][1])); var T = L[L.length-1];
    var pa = function(a){ var s = a*T; for (var i = 1; i < L.length; i++) if (s <= L[i] + .01) { var u = (s - L[i-1])/(L[i]-L[i-1]); return [LED[i-1][0] + u*(LED[i][0]-LED[i-1][0]), LED[i-1][1] + u*(LED[i][1]-LED[i-1][1])]; } return LED[LED.length-1]; };
    var d = 'M' + LED.map(function(p){ return p.join(' '); }).join('L'), kvar = N - k;
    return h('section', { className:'ia ia-berg', 'aria-label':'Veckans fokus' }, h('div', { className:'bild' }), h('div', { className:'in' },
      h('div', { className:'ia-topp', style:{ marginBottom:'6px' } }, h('h2', null, props.rubrik || 'Veckans fokus'), h('span', { className:'dov' }, k + ' av ' + N)),
      h('p', { className:'ia-nasta' }, f.rubrik),
      h('p', { className:'dov', style:{ marginTop:'4px' } }, k >= N ? 'Du är på toppen. Snyggt jobbat den här veckan.' : k === 0 ? 'Första steget återstår. En missad dag gör inget, du börjar aldrig om.' : (kvar === 1 ? 'Ett steg' : kvar + ' steg') + ' kvar till toppen.' + (props.dagarKvar < kvar ? ' Det räcker inte den här veckan, men varje steg räknas.' : '')),
      h('svg', { viewBox:'0 0 320 168', role:'img', 'aria-label':k + ' av ' + N + ' steg' }, h('path', { className:'led', d:d }), h('path', { className:'gatt', d:d, strokeDasharray:T, strokeDashoffset:T*(1 - k/N) }),
        Array.from({ length:N }, function(_, i){ var p = pa((i+1)/N), on = i < k; return h('g', { key:i, transform:'translate(' + p[0] + ' ' + p[1] + ')' }, h('circle', { r:9, fill:on ? '#7FE3A8' : 'rgba(14,26,54,.9)', stroke:on ? '#7FE3A8' : 'rgba(255,255,255,.75)', strokeWidth:2 }), i === N-1 ? h('path', { d:'M0 -9V-30L16 -24L0 -18', fill:on ? '#7FE3A8' : '#fff', stroke:on ? '#7FE3A8' : '#fff', strokeWidth:2, strokeLinejoin:'round' }) : null); })),
      h('div', { className:'ia-val', role:'group', 'aria-label':'Byt fokus' }, props.val.map(function(x){ return h('button', { key:x.id, type:'button', 'aria-pressed':x.id === f.id, onClick:function(){ props.onValj(x.id); } }, x.kort); })),
      h('p', { className:'dov', style:{ marginTop:'12px', fontSize:'13px' } }, f.kalla)));
  }
  // Livshjulet: dra utåt i en del för att sätta betyg 1 till 10. Streckad linje = förra månaden.
  var FARG = ['#F2A65A','#EE7B7B','#D98AD8','#9C8CF5','#6FA8F7','#5CC8C9','#74D39A','#E6CF62'];
  function Hjul(props){
    var ref = useRef(null), drag = useRef(null), _t = useState(null), tmp = _t[0], setTmp = _t[1];
    var D = props.delar, n = D.length, seg = 360/n, C = 210, R0 = 46, R1 = 148;
    var f1 = function(x){ return x.toFixed(1); };
    var bet = function(i){ return tmp && tmp.i === i ? tmp.v : D[i].betyg || 0; };
    var blad = function(i, r){ var a = -90 + i*seg + 1.6, b = a + seg - 3.2, p = punkt(C,C,R0,a), q = punkt(C,C,r,a), s = punkt(C,C,r,b), t = punkt(C,C,R0,b); return 'M' + p.map(f1).join(' ') + 'L' + q.map(f1).join(' ') + 'A' + r + ' ' + r + ' 0 0 1 ' + s.map(f1).join(' ') + 'L' + t.map(f1).join(' ') + 'A' + R0 + ' ' + R0 + ' 0 0 0 ' + p.map(f1).join(' ') + 'Z'; };
    var rad = function(v){ return R0 + (R1 - R0) * v / 10; };
    var las = function(e, lost){ var b = ref.current.getBoundingClientRect(), s = 420/b.width, x = (e.clientX - b.left)*s - C, y = (e.clientY - b.top)*s - C, r = Math.hypot(x, y); var g = (Math.atan2(y, x)*180/Math.PI + 450) % 360; return { i: lost != null ? lost : Math.floor(g/seg) % n, r: r, v: Math.max(1, Math.min(10, Math.ceil((r - R0)/(R1 - R0)*10))) }; };
    var satta = D.filter(function(d){ return d.betyg; }), lag = satta.slice().sort(function(a,b){ return a.betyg - b.betyg; })[0], val = tmp ? D[tmp.i] : null;
    return h('section', { className:'ia', 'aria-label':'Livet just nu' },
      h('div', { className:'ia-topp', style:{ marginBottom:'4px' } }, h('h2', null, 'Hur går livet?'), h('span', { className:'dov' }, props.manad)),
      h('p', { className:'dov' }, satta.length < n ? 'Dra utåt i varje del, från 1 till 10. En gång i månaden räcker.' : 'Lägst just nu: ' + lag.namn.toLowerCase() + '. Vad är en liten sak som skulle höja den?'),
      h('div', { className:'ia-hjul', ref:ref,
        onPointerDown:function(e){ var l = las(e); if (l.r < R0 - 8 || l.r > R1 + 14) return; drag.current = l.i; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} setTmp({ i:l.i, v:l.v }); },
        onPointerMove:function(e){ if (drag.current != null) { var l = las(e, drag.current); setTmp({ i:l.i, v:l.v }); } },
        onPointerUp:function(e){ if (drag.current != null) { var l = las(e, drag.current); drag.current = null; setTmp(null); props.onBetyg(D[l.i].id, l.v); } },
        onPointerCancel:function(){ drag.current = null; setTmp(null); } },
        h('svg', { viewBox:'0 0 420 420' }, D.map(function(d, i){ var v = bet(i), q = punkt(C,C,R1 + 30,-90 + (i+.5)*seg), fr = d.forra ? rad(d.forra) : 0, a = -90 + i*seg + 1.6, x1 = fr ? punkt(C,C,fr,a) : null, x2 = fr ? punkt(C,C,fr,a + seg - 3.2) : null;
          return h('g', { key:d.id, role:'slider', tabIndex:0, 'aria-label':d.namn, 'aria-valuemin':0, 'aria-valuemax':10, 'aria-valuenow':v, onKeyDown:function(e){ var k = { ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1 }[e.key]; if (k) { e.preventDefault(); props.onBetyg(d.id, Math.max(1, Math.min(10, v + k))); } } },
            h('path', { className:'falt', d:blad(i, R1) }), v ? h('path', { className:'blad', d:blad(i, rad(v)), fill:FARG[i % 8], opacity:tmp && tmp.i !== i ? .45 : .95 }) : null,
            fr ? h('path', { className:'forra', d:'M' + x1.map(f1).join(' ') + 'A' + fr + ' ' + fr + ' 0 0 1 ' + x2.map(f1).join(' ') }) : null,
            h('text', { x:q[0], y:q[1] + 1, fontSize:15, fontWeight:600 }, d.namn), v ? h('text', { x:q[0], y:q[1] + 18, fontSize:13, style:{ fill:'var(--d)' } }, v) : null); }),
          h('text', { x:C, y:C + (val ? 6 : 4), fontSize:val ? 38 : 26, fontWeight:600 }, val ? tmp.v : satta.length + '/' + n), h('text', { x:C, y:C + 22, fontSize:12, style:{ fill:'var(--d)' } }, val ? val.namn.toLowerCase() : 'satta'))),
      D.some(function(d){ return d.forra; }) ? h('p', { className:'dov', style:{ textAlign:'center', fontSize:'13px' } }, 'Streckad linje är ' + (props.forraNamn || 'förra månaden') + '.') : null);
  }
  window.Interaktiv = { Dag: Dag, Vanor: Vanor, Ratt: Ratt, Fokus: Fokus, Hjul: Hjul };
})();
