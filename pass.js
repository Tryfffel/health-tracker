// Dina pass: vad yogapassen ger, räknat på det som är avbockat och på Oura. Exponerar window.YogaPass = { rakna, Sida }.
// Regler för ärlighet:
//  - Varje dag jämförs med samma sorts dag inom 21 dagar (vardag eller ledig, gym eller inte), där ett annat pass eller inget pass kördes.
//  - "Tydlig" kräver minst 8 dagar och en skillnad på minst 4 medelfel. Prövat 2026-12-28 genom att blanda passen på måfå:
//    med 5 dagar och 2,6 medelfel gav varannan sida falskt utslag, med 8 och 4 bara 6 %.
//  - Vad en passtyp tränar är beskrivet utifrån typen av pass, inte uppmätt.
(function(){
  'use strict';
  var MIN = 8, T = 4;
  var TYP = {
    flow:    { n:'Flöde', kort:'Väcker kroppen', ger:'Värmer upp hela kroppen och tränar balans, andning och koordination.', farg:'#6FA8F7' },
    stretch: { n:'Stretch', kort:'Mjukar upp', ger:'Rörlighet i höfter, rygg och baksida lår. Skonsamt dagen efter gym.', farg:'#5CC8C9' },
    styrka:  { n:'Yogastyrka', kort:'Bygger', ger:'Bål, ben och axlar med egen kroppsvikt. Det tuffaste du kör på mattan.', farg:'#F2A65A' },
    lugn:    { n:'Kväll', kort:'Varvar ner', ger:'Nedvarvning före natten. Mer vila än träning.', farg:'#9C8CF5' }
  };
  var EXTRA = [[/hips|höft/i,'Extra fokus på höfterna.'],[/pilates/i,'Mycket bål och hållning.'],[/power/i,'Hela kroppen i högt tempo.'],[/vinyasa|dancer/i,'Långt sammanhängande flöde.'],[/wake up|energising/i,'Gjort för morgonen.']];
  // Muskler. Fördelningen är typisk för sorten av pass (planka, nedåtgående hund, krigare, stol och så vidare), inte mätt på David
  // och inte avläst ur varje enskild video. 2 = mycket, 1 = lite.
  var MUSK = { brost:['Bröst',['chest']], axlar:['Axlar',['deltoids']], triceps:['Triceps',['triceps']], biceps:['Biceps',['biceps']], mage:['Mage',['abs']], sneda:['Sneda magmuskler',['obliques']], rygg:['Övre rygg',['upper-back','trapezius']], kors:['Korsrygg',['lower-back']], sate:['Säte',['gluteal']], fram:['Framsida lår',['quadriceps']], bak:['Baksida lår',['hamstring']], insida:['Insida lår',['adductors']], vader:['Vader',['calves','tibialis']] };
  var MTYP = {
    flow:    { j:{ axlar:2, mage:2, fram:2, sate:1, triceps:1, brost:1, sneda:1 }, t:{ bak:2, vader:1, rygg:1, insida:1, kors:1 } },
    stretch: { j:{ mage:1, axlar:1 }, t:{ bak:2, sate:2, insida:2, kors:2, vader:1, fram:1, rygg:1, brost:1 } },
    styrka:  { j:{ mage:2, sneda:2, sate:2, fram:2, axlar:2, triceps:2, brost:1, kors:1 }, t:{ bak:1, vader:1, insida:1 } },
    lugn:    { j:{}, t:{ bak:2, kors:2, sate:1, rygg:1 } }
  };
  var MPASS = {
    'e8TuZbVK3h8':{ j:{ mage:2, sneda:2, sate:2, fram:1, axlar:1, kors:1 }, t:{ bak:1, insida:1 } },
    'NJU8dcCacRY':{ j:{ mage:2, sneda:2, sate:2, fram:1, axlar:1 }, t:{ bak:2, insida:1, kors:1 } },
    'HIuJA4xS4WM':{ j:{ sate:2, mage:1, fram:1 }, t:{ insida:2, bak:1, kors:1 } },
    'B1U-Z1b-EOg':{ j:{ sate:2, fram:2, mage:1, axlar:1 }, t:{ bak:2, insida:2, brost:1 } },
    'legs-wall':{ j:{}, t:{ bak:1 } }
  };
  var JOBB = '#F2A65A', TANJ = '#5CC8C9';
  var muskler = function(id){ return MPASS[id] || MTYP[typ(id)]; };
  var typ = function(id){ var Y = window.Yoga; return Y.isEve(id) || Y.P[id].c === 'kvall' ? 'lugn' : Y.groupOf(id); };
  var plus = function(k, n){ var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return window.Yoga.ymd(d); };
  var snitt = function(v){ return v.length ? v.reduce(function(a,b){ return a+b; }, 0) / v.length : null; };
  var MATT = [
    { id:'stress', n:'Stress samma dag', f:function(o, k, idag){ return k < idag && o[k] ? o[k].stress_high_min : null; }, bra:-1, enh:'min', min:12 },
    { id:'somn', n:'Sömn natten efter', f:function(o, k){ var r = o[plus(k, 1)]; return r && r.total_sleep_min >= 120 ? r.total_sleep_min : null; }, bra:1, enh:'min', min:12 },
    { id:'hrv', n:'HRV natten efter', f:function(o, k){ var r = o[plus(k, 1)]; return r && r.total_sleep_min >= 120 ? r.hrv_avg : null; }, bra:1, enh:'ms', min:1.5 }
  ];
  var rakna = function(ctx, idag){
    var Y = window.Yoga, o = {}, dag = {}, kv = {}, dl = ctx.dayLogs || {}, wk = ctx.workouts || [];
    (ctx.ouraData || []).forEach(function(r){ if (r && r.date) o[r.date] = r; });
    var alla = wk.filter(function(w){ return w && w.date <= idag && w.yoga && Y.P[w.yoga]; });
    alla.forEach(function(w){ if (typ(w.yoga) === 'lugn') { kv[w.date] = 1; return; } var c = dag[w.date]; if (!c || (+w.duration || 0) > (+c.duration || 0)) dag[w.date] = w; });
    var start = Object.keys(dag).sort()[0];
    if (!start) return null;
    var dagar = []; for (var k = start; k <= idag; k = plus(k, 1)) dagar.push(k);
    var V = {}; MATT.forEach(function(m){ V[m.id] = {}; dagar.forEach(function(k){ var x = m.f(o, k, idag); if (x != null && !isNaN(x)) V[m.id][k] = +x; }); });
    var gymD = {}; wk.forEach(function(w){ if (w && w.type === 'Styrketräning') gymD[w.date] = 1; });
    // skillnad mot jämförbara dagar: samma sorts dag (för nattens mått räknas dagen efter, natten till lördag är inte en vardagsnatt)
    // och samma gymstatus, så att helgsömn och gym inte ser ut som en effekt av yogan
    var sort = function(m, k){ return (window.Analytics.arLedig(m.id === 'stress' ? k : plus(k, 1)) ? 'l' : 'v') + (gymD[k] ? 'g' : ''); };
    var jmf = function(m, med){
      var ds = [];
      dagar.forEach(function(k){
        if (!med(k) || V[m.id][k] == null) return;
        var led = sort(m, k), N = [];
        for (var i = -21; i <= 21; i++) { var q = plus(k, i); if (i && !med(q) && V[m.id][q] != null && sort(m, q) === led) N.push(V[m.id][q]); }
        if (N.length >= 3) ds.push(V[m.id][k] - snitt(N));
      });
      var n = ds.length, d = snitt(ds); if (!n) return { id:m.id, n:0, d:null, lage:'fa' };
      var v = n > 1 ? ds.reduce(function(a,x){ return a + (x-d)*(x-d); }, 0) / (n-1) : 0, se = Math.sqrt(v / n) || 1e9;
      return { id:m.id, n:n, d:d, lutar:Math.abs(d) >= m.min, lage: n < MIN ? 'fa' : Math.abs(d) / se >= T && Math.abs(d) >= m.min ? (d * m.bra > 0 ? 'bra' : 'samre') : 'ingen' };
    };
    var alltJmf = function(med){ return MATT.map(function(m){ return jmf(m, med); }); };
    // per pass
    var P = {};
    alla.forEach(function(w){ var x = P[w.yoga] || (P[w.yoga] = { id:w.yoga, n:Y.P[w.yoga].n, typ:typ(w.yoga), langd:Y.P[w.yoga].m, antal:0, a30:0, min:0, sist:'', kansla:[] }); x.antal++; x.min += +w.duration || 0; if (w.date > plus(idag, -30)) x.a30++; if (w.date > x.sist) x.sist = w.date; if (dag[w.date] === w && dl[w.date] && +dl[w.date].ykansla) x.kansla.push(+dl[w.date].ykansla); });
    var pass = Object.keys(P).map(function(id){ var x = P[id]; x.jmf = x.typ === 'lugn' ? null : alltJmf(function(k){ return !!dag[k] && dag[k].yoga === id; }); x.ger = TYP[x.typ].ger; EXTRA.forEach(function(e){ if (e[0].test(x.n) && x.typ !== 'lugn') x.ger += ' ' + e[1]; }); return x; })
      .sort(function(a,b){ return b.antal - a.antal || (b.sist > a.sist ? 1 : -1); });
    // per typ, 30 dagar och de 30 före
    var mm = function(t, a, b){ return alla.reduce(function(s, w){ return s + (w.date >= a && w.date <= b && typ(w.yoga) === t ? +w.duration || 0 : 0); }, 0); };
    var a30 = plus(idag, -29), harForra = start <= plus(idag, -50);
    var typer = Object.keys(TYP).map(function(t){ return { id:t, n:TYP[t].n, kort:TYP[t].kort, ger:TYP[t].ger, farg:TYP[t].farg, min:mm(t, a30, idag), forra:harForra ? mm(t, plus(idag, -59), plus(idag, -30)) : null,
      jmf: t === 'lugn' ? alltJmf(function(k){ return !!kv[k]; }).filter(function(x){ return x.id !== 'stress'; }) : alltJmf(function(k){ return !!dag[k] && typ(dag[k].yoga) === t; }) }; });
    var tot = typer.reduce(function(s, x){ return s + x.min; }, 0), dagtid = tot - typer[3].min;
    typer.forEach(function(x){ x.andel = tot ? x.min / tot : 0; });
    // muskler, 30 dagar: minuter gånger tyngd
    var MJ = {}, MT2 = {}; alla.forEach(function(w){ if (w.date < a30) return; var m = muskler(w.yoga), d = +w.duration || 0; Object.keys(m.j).forEach(function(k){ MJ[k] = (MJ[k] || 0) + d * m.j[k] / 2; }); Object.keys(m.t).forEach(function(k){ MT2[k] = (MT2[k] || 0) + d * m.t[k] / 2; }); });
    // åtta veckor
    var dow = (new Date(idag + 'T12:00:00').getDay() + 6) % 7, man = plus(idag, -dow), veckor = [];
    for (var i = 7; i >= 0; i--) { var m0 = plus(man, -7*i), m1 = plus(m0, 6); if (m1 < start) continue; veckor.push({ man:m0, nr:Y.isoWeek(new Date(m0 + 'T12:00:00')), nu:i === 0, del:Object.keys(TYP).map(function(t){ return { id:t, min:mm(t, m0, m1), farg:TYP[t].farg }; }) }); }
    // insikter, viktigast först
    var I = [], gym30 = {}, dp = pass.filter(function(x){ return x.typ !== 'lugn'; }), n30 = dagar.filter(function(k){ return k >= a30 && dag[k]; }).length;
    wk.forEach(function(w){ if (w && w.type === 'Styrketräning' && w.date >= a30 && w.date <= idag) gym30[w.date] = 1; }); var gn = Object.keys(gym30).length;
    var N = function(x){ return x.n.split(',')[0].toLowerCase() === 'morning flow' ? x.n : x.n.split(',')[0]; };
    var MT = { stress:function(d){ return Math.round(Math.abs(d)) + ' min ' + (d < 0 ? 'mindre' : 'mer') + ' stress samma dag'; }, somn:function(d){ return Math.round(Math.abs(d)) + ' min ' + (d < 0 ? 'kortare' : 'längre') + ' sömn natten efter'; }, hrv:function(d){ return String(Math.round(Math.abs(d)*10)/10).replace('.', ',') + ' ms ' + (d < 0 ? 'lägre' : 'högre') + ' HRV natten efter'; } };
    typer.concat(dp).forEach(function(x){ (x.jmf || []).forEach(function(j){ if (j.lage === 'bra' || j.lage === 'samre') I.push({ v:x.antal ? 9 : 10, bra:j.lage === 'bra', t:x.n + ': ' + MT[j.id](j.d) + '.', s:'Räknat på ' + j.n + ' dagar mot liknande dagar utan det. Ett samband, inget bevis.' }); }); });
    var topp = dp.slice().sort(function(a,b){ return b.a30 - a.a30; })[0], olika = dp.filter(function(x){ return x.a30; }).length;
    if (topp && n30 >= 10 && topp.a30 / n30 >= 0.4) I.push({ v:7, t:N(topp) + ' är ditt standardpass, ' + topp.a30 + ' av ' + n30 + ' dagar.', s:olika >= 5 ? 'Det är bra för vanan. Du har ändå kört ' + olika + ' olika pass den senaste månaden, så kroppen får variation.' : 'Det är bra för vanan, men kroppen vänjer sig. Byt ut ett av dem i veckan mot något annat.' });
    var st = typer[2], sa = dagtid ? st.min / dagtid : 0;
    if (dagtid >= 200) I.push(sa < 0.12 && gn < 6 ? { v:8, t:'Styrkan är det som fattas mest, ' + st.min + ' av ' + dagtid + ' minuter.', s:'Du har gymmat ' + gn + ' gånger på 30 dagar. Ett pass yogastyrka i veckan fyller en del av luckan.' } : { v:4, bra:true, t:'Styrkan är täckt: ' + st.min + ' min yogastyrka och ' + gn + ' gympass på 30 dagar.', s:'Yogan kan få handla om rörlighet och att väcka kroppen.' });
    var sr = typer[1]; if (dagtid >= 200 && sr.min / dagtid < 0.2) I.push({ v:6, t:'Bara ' + Math.round(sr.min / dagtid * 100) + ' % av yogan är stretch.', s:'Känner du dig stel är det stretch som ger mest. Lägg det dagen efter gymmet.' });
    if (harForra) { var nu = typer.reduce(function(s,x){ return s + x.min; }, 0), f = typer.reduce(function(s,x){ return s + x.forra; }, 0); if (f >= 200 && Math.abs(nu - f) / f >= 0.15) I.push({ v:5, bra:nu > f, t:'Du kör ' + Math.round(Math.abs(nu - f) / f * 100) + ' % ' + (nu > f ? 'mer' : 'mindre') + ' yoga än månaden före.', s:nu + ' minuter mot ' + f + '.' }); }
    var ks = dp.filter(function(x){ return x.kansla.length >= 3; }).sort(function(a,b){ return snitt(b.kansla) - snitt(a.kansla); }); if (ks.length >= 2 && snitt(ks[0].kansla) - snitt(ks[ks.length-1].kansla) >= 0.5) I.push({ v:9, bra:true, t:'Du mår bäst av ' + N(ks[0]) + '.', s:'Det passet får högst betyg när du själv svarar hur det kändes.' });
    I.sort(function(a,b){ return b.v - a.v; });
    // prova härnäst: den typ som fått minst tid mot en rimlig fördelning
    var MAL = { flow:0.45, stretch:0.35, styrka:0.2 }, brist = ['flow','stretch','styrka'].map(function(t){ var x = typer.find(function(y){ return y.id === t; }); return { t:t, b:MAL[t] - (dagtid ? x.min / dagtid : 0) }; }).sort(function(a,b){ return b.b - a.b; });
    var prova = []; brist.forEach(function(b){ if (prova.length >= 3) return; var c = Object.keys(Y.P).filter(function(id){ var q = Y.P[id]; return typ(id) === b.t && q.m <= 30 && !q.url && !q.noVideo && (!P[id] || P[id].sist < plus(idag, -21)); }).sort(function(x,y){ return (P[x] ? P[x].antal : 0) - (P[y] ? P[y].antal : 0) || Y.P[y].m - Y.P[x].m; }); c.slice(0, prova.length ? 1 : 2).forEach(function(id){ if (prova.length < 3) prova.push({ id:id, n:Y.P[id].n, m:Y.P[id].m, typ:b.t, varfor:TYP[b.t].kort + '. ' + (P[id] ? 'Senast för ' + Math.round((new Date(idag) - new Date(P[id].sist)) / 864e5) + ' dagar sedan.' : 'Du har aldrig kört det.') }); }); });
    return { musk:{ j:MJ, t:MT2 }, start:start, pass:pass, typer:typer, tot:tot, veckor:veckor, insikter:I, prova:prova, n30:n30, gym30:gn, olika:olika, dagar:Object.keys(dag).length, matt:MATT.map(function(m){ return { id:m.id, n:m.n, enh:m.enh }; }), MIN:MIN };
  };

  var h = React.createElement;
  var KANSLA = [[1,'Tungt'],[2,'Okej'],[3,'Skönt']];
  var nar = function(k, idag){ var n = Math.round((new Date(idag + 'T12:00:00') - new Date(k + 'T12:00:00')) / 864e5); return n === 0 ? 'i dag' : n === 1 ? 'i går' : 'för ' + n + ' dagar sedan'; };
  var sv = function(d, enh){ var x = enh === 'ms' ? Math.round(Math.abs(d)*10)/10 : Math.round(Math.abs(d)); return (d < 0 ? '\u2212' : '+') + String(x).replace('.', ',') + ' ' + enh; };
  var svar = function(R, jmf){
    return h('div', { className:'yp-svar' }, jmf.map(function(j){ var m = R.matt.find(function(x){ return x.id === j.id; });
      return h('div', { key:j.id }, h('span', { className:'dov' }, m.n), h('strong', { className:j.lage }, j.lage === 'fa' ? j.n + ' av ' + R.MIN + ' dagar' : j.lage === 'ingen' && !j.lutar ? 'Som vanligt' : sv(j.d, m.enh)), j.lage === 'ingen' && j.lutar ? h('small', { className:'dov' }, 'osäkert') : null); }));
  };
  // Kroppen fram och bak. farg(muskel) ger { c, o } eller null.
  function Kropp(props){
    if (!window.KROPP) return null;
    var slug = {}; Object.keys(MUSK).forEach(function(k){ MUSK[k][1].forEach(function(s){ slug[s] = k; }); });
    // Lager nedifrån: glöd, underlag, muskelfärg och sist ett färdigrenderat ljuslager (kropp-fram/bak.webp) som ger form och fibrer.
    var sida = function(vy, x, namn){ var box = x + ' 84 664 1310', id = props.id + vy, K = window.KROPP[vy];
      var bana = function(s){ return K[s].map(function(d, i){ return h('path', { key:i, d:d }); }); }, pa = Object.keys(K).filter(function(s){ return slug[s] && props.farg(slug[s]); });
      return h('figure', null, h('div', { className:'yk-ram' }, h('svg', { viewBox:box, 'aria-hidden':true },
        h('defs', null, h('filter', { id:id, x:'-30%', y:'-10%', width:'160%', height:'120%' }, h('feGaussianBlur', { stdDeviation:26 }))),
        h('g', { filter:'url(#' + id + ')', className:'yk-glod' }, pa.map(function(s){ var f = props.farg(slug[s]); return h('g', { key:s, fill:f.c, fillOpacity:f.o * .85 }, bana(s)); })),
        h('g', { className:'yk-bas' }, h('path', { d:window.KROPP_KONTUR[vy] }), bana('head'), h('g', null, bana('hair'))),
        h('g', { className:'yk huvud' }, ['neck','head','hair'].map(function(s){ return h('g', { key:s }, bana(s)); })),
        Object.keys(K).filter(function(s){ return s !== 'neck' && s !== 'head' && s !== 'hair'; }).map(function(s){ var m = slug[s], f = m && props.farg(m), st = f ? { color:f.c === JOBB ? '#FF9436' : '#2FE0D8', opacity:.24 + .62 * f.o } : null;
          return h('g', { key:s, className:'yk' + (m && props.onValj ? ' tryck' : ''), style:st, onClick:m && props.onValj ? function(){ props.onValj(m); } : null }, bana(s)); }),
        h('image', { href:'kropp-' + vy + '.webp?v=2026122802', x:x, y:84, width:664, height:1310, className:'yk-ljus' }),
        props.vald ? h('g', { className:'yk-vald' }, Object.keys(K).filter(function(s){ return slug[s] === props.vald; }).map(function(s){ return h('g', { key:s }, bana(s)); })) : null)), h('figcaption', { className:'dov' }, namn)); };
    return h('div', { className:'yp-kropp', role:'img', 'aria-label':props.text }, sida('fram', 30, 'Fram'), sida('bak', 754, 'Bak'));
  }
  var namnen = function(o){ return Object.keys(o).sort(function(a,b){ return o[b] - o[a]; }).map(function(k, i){ return i ? MUSK[k][0].toLowerCase() : MUSK[k][0]; }).join(', '); };
  function PassKropp(props){
    var m = muskler(props.id), nj = namnen(m.j), nt = namnen(m.t);
    return h('div', { className:'yp-pk' }, h(Kropp, { id:'pk' + props.id, text:(nj ? 'Jobbar: ' + nj + '. ' : '') + 'Tänjs: ' + nt, farg:function(k){ var a = m.j[k] || 0, b = m.t[k] || 0; return !a && !b ? null : a >= b ? { c:JOBB, o:a === 2 ? 1 : .55 } : { c:TANJ, o:b === 2 ? 1 : .55 }; } }),
      h('div', { className:'yp-forkl' }, nj ? h('p', null, h('b', null, h('i', { style:{ background:JOBB } }), 'Jobbar'), h('span', null, nj)) : null, h('p', null, h('b', null, h('i', { style:{ background:TANJ } }), 'Tänjs'), h('span', null, nt)), h('p', { className:'dov' }, 'Starkare färg betyder mer.')));
  }
  function Muskler(props){
    var _l = React.useState('j'), lage = _l[0], setLage = _l[1], _v = React.useState(null), vald = _v[0], setVald = _v[1];
    var R = props.R, M = R.musk[lage], c = lage === 'j' ? JOBB : TANJ, mx = Math.max.apply(null, Object.keys(M).map(function(k){ return M[k]; }).concat([1])), Y = window.Yoga;
    var ord = Object.keys(MUSK).filter(function(k){ return M[k]; }).sort(function(a,b){ return M[b] - M[a]; });
    var J = R.musk.j, jm = Math.max.apply(null, Object.keys(J).map(function(k){ return J[k]; }).concat([1])), lite = Object.keys(J).filter(function(k){ return J[k] >= jm * .5 && (R.musk.t[k] || 0) < J[k] * .3; }).sort(function(a,b){ return J[b] - J[a]; }).slice(0, 2);
    var pass = vald ? Object.keys(Y.P).filter(function(id){ var q = Y.P[id]; return !q.noVideo && q.m <= 30 && muskler(id)[lage][vald] === 2; }).sort(function(a,b){ var x = function(i){ return MPASS[i] ? 1 : 0; }; return x(b) - x(a); }).slice(0, 3) : [];
    return h('section', { className:'ia', 'aria-label':'Musklerna' },
      h('div', { className:'ia-topp', style:{ alignItems:'center', flexWrap:'wrap' } }, h('h2', null, 'Musklerna'), h('div', { className:'ia-flik', role:'group', 'aria-label':'Visa' }, [['j','Jobbar'],['t','Tänjs']].map(function(x){ return h('button', { key:x[0], type:'button', 'aria-selected':lage === x[0], 'aria-pressed':lage === x[0], onClick:function(){ setLage(x[0]); } }, x[1]); }))),
      h('p', { className:'dov', style:{ margin:'6px 0 14px' } }, 'All yoga de senaste 30 dagarna. Tryck på en muskel.'),
      h('div', { className:'yp-mu' }, h(Kropp, { id:'mu', text:(lage === 'j' ? 'Jobbar mest: ' : 'Tänjs mest: ') + ord.slice(0, 4).map(function(k){ return MUSK[k][0]; }).join(', '), vald:vald, onValj:function(k){ setVald(vald === k ? null : k); }, farg:function(k){ return M[k] ? { c:c, o:.2 + .8 * M[k] / mx } : null; } }),
        h('div', null, h('div', { className:'yp-ml' }, ord.slice(0, 6).map(function(k){ return h('button', { key:k, type:'button', 'aria-pressed':vald === k, onClick:function(){ setVald(vald === k ? null : k); } }, h('span', null, MUSK[k][0]), h('span', { className:'yp-bar', 'aria-hidden':true }, h('i', { style:{ width:M[k] / mx * 100 + '%', background:c } }))); })),
          vald ? h('div', { className:'yp-vald', 'aria-live':'polite' }, h('strong', null, MUSK[vald][0]), pass.length ? h('p', null, lage === 'j' ? 'Jobbar mest i:' : 'Tänjs mest i:') : h('p', null, lage === 'j' ? (vald === 'biceps' || vald === 'rygg' ? 'Tränas knappt av yoga, eftersom inget moment drar. Det får gymmet täcka.' : 'Får bara lite arbete i dina pass.') : 'Tänjs bara lite i dina pass.'), pass.map(function(id){ return h('a', { key:id, href:props.lank(id), target:'_blank', rel:'noopener' }, Y.P[id].n + ', ' + Y.P[id].m + ' min'); })) :
          h('p', { className:'yp-lucka' }, lage === 'j' ? 'Biceps och övre rygg får nästan inget, eftersom yoga inte har några drag. Du har gymmat ' + R.gym30 + ' gånger på 30 dagar, och det är där de musklerna får sitt.' : lite.length ? 'Jobbar mycket men tänjs lite: ' + lite.map(function(k){ return MUSK[k][0].toLowerCase(); }).join(' och ') + '.' : 'Det som jobbar mest blir också tänjt.'))),
      h('p', { className:'dov yp-not' }, 'Visar vad den här sortens pass brukar träna. Det är inte mätt på dig.'));
  }
  function Sida(props){
    var _o = React.useState(null), oppen = _o[0], setOppen = _o[1], _a = React.useState(false), alla = _a[0], setAlla = _a[1], _t = React.useState('allt'), tid = _t[0], setTid = _t[1];
    var R = React.useMemo(function(){ return rakna(props, props.idag); }, [props.ouraData, props.workouts, props.dayLogs, props.idag]), Y = window.Yoga;
    if (!R) return h('section', { className:'ia' }, h('h2', null, 'Vad passen ger dig'), h('p', { className:'dov', style:{ marginTop:'6px' } }, 'Bocka av ditt första yogapass så börjar sidan räkna.'));
    var I = R.insikter, mx = Math.max.apply(null, R.veckor.map(function(v){ return v.del.reduce(function(s,d){ return s + d.min; }, 0); }).concat([1])), dagtyp = R.typer.filter(function(x){ return x.id !== 'lugn'; });
    var lista = R.pass.filter(function(x){ return x.typ !== 'lugn' && (tid === 'allt' || x.a30); }).sort(function(a,b){ return tid === 'allt' ? b.antal - a.antal : b.a30 - a.a30; }), kv = R.pass.filter(function(x){ return x.typ === 'lugn'; }).reduce(function(s,x){ return s + (tid === 'allt' ? x.antal : x.a30); }, 0);
    var tal = function(x){ return tid === 'allt' ? x.antal : x.a30; }, ty = lista.length ? tal(lista[0]) : 1, saker = dagtyp.concat(R.pass).some(function(x){ return (x.jmf || []).some(function(j){ return j.lage === 'bra' || j.lage === 'samre'; }); });
    var harK = R.pass.reduce(function(s,x){ return s + x.kansla.length; }, 0);
    return h('div', { className:'yp' },
      h('section', { className:'ia yp-topp', 'aria-label':'Det här sticker ut' },
        h('p', { className:'dov' }, 'Det här sticker ut'),
        I.length ? h('p', { className:'yp-stor' }, I[0].t) : h('p', { className:'yp-stor' }, 'Några veckor till, så syns ett mönster.'), I.length ? h('p', { className:'dov yp-sub' }, I[0].s) : null,
        I.length > 1 ? h('ul', { className:'yp-fler' }, I.slice(1, 4).map(function(x, i){ return h('li', { key:i }, h('strong', null, x.t), h('span', { className:'dov' }, x.s)); })) : null),
      h('section', { className:'ia', 'aria-label':'Vad du får ut av yogan' },
        h('div', { className:'ia-topp' }, h('h2', null, 'Vad du får ut av yogan'), h('span', { className:'dov' }, '30 dagar')),
        h('div', { className:'yp-rem', role:'img', 'aria-label':R.typer.map(function(x){ return x.n + ' ' + Math.round(x.andel*100) + ' procent'; }).join(', ') }, R.typer.filter(function(x){ return x.min; }).map(function(x){ return h('i', { key:x.id, style:{ flexGrow:x.min, background:x.farg } }); })),
        h('div', { className:'yp-typer' }, R.typer.map(function(x){ var d = x.forra == null ? null : x.min - x.forra; return h('div', { key:x.id }, h('p', { className:'yp-tn' }, h('i', { style:{ background:x.farg } }), x.n), h('p', { className:'yp-min' }, x.min, h('small', null, ' min')), h('p', { className:'dov' }, d == null || Math.abs(d) < 10 ? Math.round(x.andel*100) + ' % av tiden' : (d > 0 ? '+' : '\u2212') + Math.abs(d) + ' min mot månaden före'), h('p', { className:'yp-ger' }, x.ger)); })),
        h('h3', null, 'Vecka för vecka'),
        h('div', { className:'yp-veckor' }, R.veckor.map(function(v){ var s = v.del.reduce(function(a,d){ return a + d.min; }, 0); return h('div', { key:v.man, 'aria-label':'Vecka ' + v.nr + ', ' + s + ' minuter' }, h('b', null, s), h('div', { className:'st', style:{ height:Math.max(2, s / mx * 120) + 'px' } }, v.del.slice().reverse().filter(function(d){ return d.min; }).map(function(d){ return h('i', { key:d.id, style:{ flexGrow:d.min, background:d.farg } }); })), h('span', null, v.nu ? 'nu' : 'v' + v.nr)); }))),
      window.KROPP ? h(Muskler, { R:R, lank:props.lank }) : null,
      h('section', { className:'ia', 'aria-label':'Vad kroppen svarar' },
        h('h2', null, 'Vad kroppen svarar'),
        h('p', { className:'dov', style:{ margin:'6px 0 14px' } }, saker ? 'Skillnaden mot liknande dagar utan den sortens pass.' : 'Oura ser ingen säker skillnad mellan passen än. Siffrorna nedan visar åt vilket håll det lutar, men de kan vara slump.'),
        dagtyp.map(function(x){ return h('div', { key:x.id, className:'yp-rad' }, h('p', { className:'yp-tn' }, h('i', { style:{ background:x.farg } }), x.n), svar(R, x.jmf)); }),
        h('p', { className:'dov yp-not' }, 'Vardagar jämförs med vardagar och gymdagar med gymdagar, så att helgsömn och gym inte räknas som yoga.')),
      h('section', { className:'ia', 'aria-label':'Mest körda pass' },
        h('div', { className:'ia-topp', style:{ alignItems:'center', flexWrap:'wrap' } }, h('h2', null, 'Dina pass'), h('div', { className:'ia-flik', role:'group', 'aria-label':'Period' }, [['allt','Allt'],['30','30 dagar']].map(function(x){ return h('button', { key:x[0], type:'button', 'aria-selected':tid === x[0], 'aria-pressed':tid === x[0], onClick:function(){ setTid(x[0]); } }, x[1]); }))),
        lista.slice(0, alla ? 99 : 6).map(function(x){ var on = oppen === x.id, k = snitt(x.kansla); return h('div', { key:x.id, className:'yp-pass' + (on ? ' on' : '') },
          h('button', { type:'button', className:'yp-knapp', 'aria-expanded':on, onClick:function(){ setOppen(on ? null : x.id); } }, h('span', { className:'yp-pn' }, h('strong', null, x.n), h('em', null, tal(x) + (tal(x) === 1 ? ' gång' : ' gånger'))), h('span', { className:'yp-bar', 'aria-hidden':true }, h('i', { style:{ width:tal(x) / ty * 100 + '%', background:TYP[x.typ].farg } }))),
          on ? h('div', { className:'yp-info' }, h('p', null, x.ger), h('p', { className:'dov' }, TYP[x.typ].n + ', ' + x.langd + ' min. ' + x.min + ' min totalt, senast ' + nar(x.sist, props.idag) + '.' + (x.kansla.length >= 3 ? ' Kändes oftast ' + (k >= 2.5 ? 'skönt' : k >= 1.5 ? 'okej' : 'tungt') + ' (' + x.kansla.length + ' svar).' : '')), window.KROPP ? h(PassKropp, { id:x.id }) : null, x.jmf ? svar(R, x.jmf) : null,
            h('div', { className:'pv-val' }, Y.P[x.id].noVideo ? null : h('a', { href:props.lank(x.id), target:'_blank', rel:'noopener' }, 'Starta'), h('button', { type:'button', onClick:function(){ props.onLogg(x.id); } }, 'Logga i dag'))) : null); }),
        h('div', { className:'yp-fot' }, h('p', { className:'dov' }, lista.reduce(function(s,x){ return s + tal(x); }, 0) + ' pass' + (kv ? ', plus ' + kv + ' kvällspass' : '')), lista.length > 6 ? h('button', { type:'button', className:'ia-lank ia-knapp', onClick:function(){ setAlla(!alla); } }, alla ? 'Visa färre' : 'Visa alla ' + lista.length) : null),
        harK < 6 ? h('p', { className:'dov yp-not' }, 'När du bockat av yogan på startsidan kan du trycka på hur det kändes. Efter tre svar per pass syns vilka du mår bäst av.') : null),
      R.prova.length ? h('section', { className:'ia', 'aria-label':'Prova härnäst' }, h('h2', null, 'Prova härnäst'), h('p', { className:'dov', style:{ margin:'6px 0 14px' } }, 'Valda för att jämna ut det du kört minst av.'),
        h('div', { className:'yp-prova' }, R.prova.map(function(x){ return h('a', { key:x.id, href:props.lank(x.id), target:'_blank', rel:'noopener', style:{ borderColor:TYP[x.typ].farg } }, h('strong', null, x.n), h('span', { className:'dov' }, TYP[x.typ].n + ', ' + x.m + ' min'), h('span', { className:'dov' }, x.varfor)); }))) : null);
  }
  function Kansla(props){
    return h('div', { className:'ia-byt', role:'group', 'aria-label':'Hur kändes yogan?' }, h('p', { className:'dov' }, 'Hur kändes yogan?'), KANSLA.map(function(k){ return h('button', { key:k[0], type:'button', 'aria-pressed':+props.v === k[0], onClick:function(){ props.onValj(+props.v === k[0] ? '' : k[0]); } }, k[1]); }));
  }
  window.YogaPass = { rakna: rakna, TYP: TYP, Sida: Sida, Kansla: Kansla };
})();
