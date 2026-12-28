// ─── Yoga ─────────────────────────────────────────────────────────────────────
// Smart yogaplan (Move With Nicole) som anpassar sig efter gympassen.
// Exponerar window.Yoga = { View, Today, plan, fromYogaveckan }.
//
// Data:
//  - Yogapass loggas som vanliga träningspass i `workouts`:
//      { id, date, type:'Yoga', duration, intensity, comment, yoga:<videoId> }
//    så de syns i Träning, veckostatistik, årsmål och kroppsbatteri.
//  - Gym räknas som gjort om det finns ett pass av typen 'Styrketräning' samma dag.
//    Avbockning i yogakalendern skapar ett sådant pass med flaggan gymPlan:true.
//  - Planerade gympass ligger i `gymPlan`: { 'YYYY-MM-DD': { t:'ben'|'over'|'hel'|null, u:<ms> } }.
//    t:null betyder borttaget (behövs för att synken inte ska väcka liv i det igen).
(function(){
  var h = React.createElement;
  var useState = React.useState;

  // Studiopass (t.ex. hot yin på SATS) har egen url i P i stället för en YouTube-video.
  var Y = function(id){ if (P[id] && P[id].noVideo) return null; return (P[id] && P[id].url) || ('https://www.youtube.com/watch?v=' + id); };
  var P = {
    'dqIZnyUtKXI':{n:'Morning Flow, Energising',m:25,c:'morgon'},
    '5TzqqPJFHeQ':{n:'Daily Flow, Full Body',m:30,c:'morgon'},
    'Vr3h5X9kmUo':{n:'Morning Flow, Wake Up',m:15,c:'morgon'},
    '8URMcK7_PjY':{n:'Morning Flow, Feel Good',m:15,c:'morgon'},
    'UxU8OCsNbYY':{n:'Morning Flow',m:10,c:'morgon'},
    'HvluUhDizIY':{n:'Stretch Routine',m:20,c:'stretch'},
    '98rmMgBwJXE':{n:'Everyday Yoga',m:20,c:'stretch'},
    'RvCntPg7oPE':{n:'Flow for Flexibility',m:30,c:'stretch'},
    '2eC7TlC2NLs':{n:'Daily Flow, Stretch',m:30,c:'stretch'},
    '8cltCOUpYTQ':{n:'Gentle Flow (kväll)',m:20,c:'kvall'},
    'e8TuZbVK3h8':{n:'Pilates Yoga Workout',m:25,c:'styrka'},
    'iYS1P-ZjNsA':{n:'Power Yoga, Full Body',m:25,c:'styrka'},
    '0fPk-UzQWOs':{n:'Energising Vinyasa',m:35,c:'helg'},
    'B1U-Z1b-EOg':{n:'Dancer Inspired Flow',m:30,c:'helg'},
    'PZB7EkWkj_M':{n:'Full Body Vinyasa',m:45,c:'helg'},
    '7SU59GxGqbo':{n:'Full Body, Intermediate',m:40,c:'helg'},
    // Tillagda 2026-11-14 efter genomgång av kanalen
    'poZBpvLTHNw':{n:'Feel Good Yoga',m:20,c:'morgon'},
    'TDo4HU60IXY':{n:'Yoga Full Body Stretch',m:20,c:'stretch'},
    'HIuJA4xS4WM':{n:'Yoga Pilates Flow, Hips',m:30,c:'stretch'},
    'baqAriam3l8':{n:'Yoga Stretch, Flexibility',m:30,c:'stretch'},
    'EpRxH1v-nqc':{n:'Strong Yoga',m:20,c:'styrka'},
    'YKtDkKUHtPU':{n:'Daily Yoga Stretch',m:20,c:'kvall'},
    'NJU8dcCacRY':{n:'Pilates Yoga, Stretch & Strengthen',m:30,c:'styrka'},
    // Frivilligt kvällspass, 30 till 60 min före sänggåendet (titeln säger 10 min, videon är 13,5)
    'D0LvavdptdM':{n:'Stretch & Cool Down',m:13,c:'kvall'},
    // Kvällens standard sedan 2026-12-07: ingen video, bara benen upp mot väggen och lugn andning.
    // Starta öppnar kvällsmeditationen, som ljud medan du ligger (My Peace of Mindfulness, 11 min).
    'legs-wall':{n:'Legs up the wall',m:10,c:'kvall',url:'https://www.youtube.com/watch?v=iKNH0t8Zv5c'},
    'yin-sats':{n:'Hot yin, SATS',m:60,c:'yin',url:'https://www.sats.se/'}
  };
  var INTENSITY = { morgon:2, stretch:1, kvall:1, styrka:4, helg:3, yin:1 };
  var CATS = [
    { k:'morgon', l:'Morgon', cls:'bg-indigo-500' },
    { k:'stretch', l:'Stretch', cls:'bg-emerald-500' },
    { k:'styrka', l:'Styrka', cls:'bg-orange-500' },
    { k:'helg', l:'Längre flöden', cls:'bg-violet-500' },
    { k:'kvall', l:'Kväll', cls:'bg-teal-500' },
    { k:'yin', l:'Yin', cls:'bg-rose-400' }
  ];
  var LIB = [
    ['Morgon',['dqIZnyUtKXI','poZBpvLTHNw','5TzqqPJFHeQ','2eC7TlC2NLs']],
    ['Efter gym och stretch',['HvluUhDizIY','TDo4HU60IXY','98rmMgBwJXE','HIuJA4xS4WM','RvCntPg7oPE','baqAriam3l8']],
    ['Yogastyrka',['e8TuZbVK3h8','NJU8dcCacRY','EpRxH1v-nqc','iYS1P-ZjNsA']],
    ['Helg',['0fPk-UzQWOs']],
    ['Kväll',['legs-wall','D0LvavdptdM','8cltCOUpYTQ','YKtDkKUHtPU']],
    ['Studio',['yin-sats']],
    ['Korta, för gymdagar och stressiga morgnar',['Vr3h5X9kmUo','8URMcK7_PjY','UxU8OCsNbYY']],
    ['Längre flöden, i schemat från nivå 3',['PZB7EkWkj_M','7SU59GxGqbo','B1U-Z1b-EOg']]
  ];
  var TUE_PILATES_FROM = '2026-12-15';
  var EVENING = 'legs-wall', EVENING_ALT = 'D0LvavdptdM', EVENING_FROM = '2026-12-06';
  var isEve = function(id){ return id === EVENING || id === EVENING_ALT; };
  var GYM = { ben:'Ben', over:'Överkropp', hel:'Helkropp' };
  // Startade med yoga vecka 45 2026 (måndag 2/11).
  var YOGA_START = '2026-11-02';
  var MILESTONES = [
    [4, 'Vecka 4: rörligheten i höfter och bröstrygg ska märkas tydligt, och HRV bör börja röra sig uppåt i Oura.'],
    [8, 'Vecka 8: bålen och hållningen är märkbart bättre, och sömnen bör vara stabilare.'],
    [12, 'Vecka 12: rörligheten är strukturell, inte bara uppvärmd. Dags att prova de längre passen under Senare.'],
    [26, 'Halvår: vanan sitter. Jämför HRV och vilopuls mot oktober 2026.']
  ];
  var GYM_ORDER = [null,'ben','over','hel'];
  var DN = ['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'];

  // ── datum ──
  var pad = function(n){ return String(n).padStart(2,'0'); };
  var ymd = function(dt){ return dt.getFullYear()+'-'+pad(dt.getMonth()+1)+'-'+pad(dt.getDate()); };
  var parse = function(s){ var p = s.split('-').map(Number); return new Date(p[0],p[1]-1,p[2]); };
  var addDays = function(dt,n){ var x = new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()); x.setDate(x.getDate()+n); return x; };
  var monday = function(dt){ return addDays(dt, -((dt.getDay()+6)%7)); };
  var dm = function(dt){ return dt.getDate()+'/'+(dt.getMonth()+1); };
  var isoWeek = function(dt){ var d=new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate())); var n=d.getUTCDay()||7; d.setUTCDate(d.getUTCDate()+4-n); var y=new Date(Date.UTC(d.getUTCFullYear(),0,1)); return Math.ceil(((d-y)/864e5+1)/7); };
  var todayD = function(){ return addDays(new Date(),0); };

  // ── gym: återkommande schema + plan + loggad styrketräning ──
  // Standard: måndag och fredag, plus onsdag udda veckor (47, 49, ...), från 16/11 2026.
  // En post i gymPlan för datumet (även t:null = inget gym) går före standarden.
  var GYM_FROM = '2026-11-16';
  var GYM_SKIP = { '2026-11-18': 1 }; // undantag: inget onsdagsgym denna dag
  var defaultGym = function(d){
    if (d < GYM_FROM || GYM_SKIP[d]) return null;
    var dt = parse(d), dow = (dt.getDay()+6)%7;
    if (dow === 0 || dow === 4) return 'hel';
    if (dow === 2 && isoWeek(dt) % 2 === 1) return 'hel';
    return null;
  };
  var plannedGym = function(d, gymPlan){
    var g = gymPlan && gymPlan[d];
    if (g && 't' in g) return g.t && GYM[g.t] ? g.t : null;
    return defaultGym(d);
  };
  var gymType = function(d, gymPlan, workouts){
    var t = plannedGym(d, gymPlan);
    if (t) return t;
    // ingen planerad gymdag, men ett loggat styrkepass räknas ändå
    return (workouts || []).some(function(w){ return w.date === d && w.type === 'Styrketräning'; }) ? 'hel' : null;
  };
  var gymDone = function(d, workouts){ return (workouts || []).some(function(w){ return w.date === d && w.type === 'Styrketräning'; }); };

  // ── planering ──
  var weekStrength = function(mon, gOn){
    // Tisdag och torsdag är kontorsdagar: ingen yoga på lunchen.
    var free = [0,2,4].filter(function(i){ var d = addDays(mon,i); return !gOn(ymd(d)) && !gOn(ymd(addDays(d,-1))) && !gOn(ymd(addDays(d,1))); });
    var out = {};
    if (!free.length) return out;
    var first = [0,2,4].find(function(i){ return free.indexOf(i) >= 0; });
    out[first] = 'e8TuZbVK3h8';
    var rest = free.filter(function(i){ return Math.abs(i-first) >= 2; }).sort(function(a,b){ return Math.abs(b-first)-Math.abs(a-first) || b-a; });
    if (rest.length) out[rest[0]] = 'iYS1P-ZjNsA';
    return out;
  };
  // Byten av dagens pass: lugnare, kortare eller tuffare. Sparas i dayLogs[datum].yswap
  // ('lugn' | 'kort' | 'tuff' | 'plan' = planens pass även om natten var dålig | '' = inget val).
  var SWAPS = [['lugn','Lugnare'],['kort','Kortare'],['tuff','Tuffare']];
  var calm = function(id){ var c = P[id].c; return c === 'stretch' || c === 'kvall' || c === 'yin'; };
  var variant = function(kind, id, weekend){
    if (kind === 'lugn') {
      if (calm(id) || weekend) return id === '8cltCOUpYTQ' ? 'YKtDkKUHtPU' : '8cltCOUpYTQ';
      return 'RvCntPg7oPE';
    }
    if (kind === 'kort') {
      if (P[id].m <= 15) return 'UxU8OCsNbYY';
      if (P[id].m <= 20) return 'Vr3h5X9kmUo';
      return calm(id) ? 'HvluUhDizIY' : P[id].c === 'styrka' ? 'EpRxH1v-nqc' : 'poZBpvLTHNw';
    }
    if (kind === 'tuff') {
      // Power Yoga, Full Body är förstahandsvalet (Davids val 20/12), även på helgen
      if (id !== 'iYS1P-ZjNsA') return 'iYS1P-ZjNsA';
      return weekend ? 'EpRxH1v-nqc' : '0fPk-UzQWOs';
    }
    return id;
  };
  // Natten enligt Oura: sömn eller dagsform minst 8 poäng under 30-dagarssnittet räknas som en dålig natt.
  var NIGHT_DROP = 8;
  var nightOf = function(key, oura){
    var o = (oura || []).filter(function(r){ return r && r.date; });
    var row = o.find(function(r){ return r.date === key; });
    if (!row) return null;
    var prev = o.filter(function(r){ return r.date < key; }).sort(function(a,b){ return b.date.localeCompare(a.date); }).slice(0,30);
    var base = function(k){ var v = prev.map(function(r){ return r[k]; }).filter(function(x){ return x != null && !isNaN(x); }); return v.length >= 7 ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
    var bs = base('sleep_score'), bd = base('dagsform_score');
    if (row.sleep_score != null && bs != null && row.sleep_score <= bs - NIGHT_DROP) return 'Sömn ' + row.sleep_score + ' i natt mot snitt ' + Math.round(bs);
    if (row.dagsform_score != null && bd != null && row.dagsform_score <= bd - NIGHT_DROP) return 'Dagsform ' + row.dagsform_score + ' mot snitt ' + Math.round(bd);
    return null;
  };
  // ── Progression ──
  // Planen trappas upp med yogaveckorna så att kroppen inte bara underhålls:
  //   Nivå 1 (vecka 1 till 7): grundschemat.
  //   Nivå 2 (från vecka 8): Power Yoga varvas in på styrkedagen, och torsdagen blir ett 35 min vinyasaflöde de veckor du inte gymmat dagen före.
  //   Nivå 3 (från vecka 12): torsdagen roterar mellan de längre flödena, Strong Yoga varje söndag och 30 min flöde på måndagens gymdag.
  // Steget tas bara om vanan håller: minst 10 yogadagar av de senaste 14 före veckans måndag.
  var LEVELS = [[1,1],[8,2],[12,3]];
  var LEVEL_TXT = {
    1: 'Grundschemat. Bygg vanan och rörligheten.',
    2: 'Power Yoga varvas in på styrkedagen och torsdagen blir 35 min vinyasa de veckor du inte gymmat dagen före.',
    3: 'Torsdagen roterar mellan de längre flödena, Strong Yoga varje söndag och 30 min flöde på måndagens gymdag.'
  };
  var yogaWeek = function(d){ return Math.round((monday(d) - parse(YOGA_START)) / (7*864e5)) + 1; };
  var level = function(d, workouts){
    var wk = yogaWeek(d), want = 1;
    LEVELS.forEach(function(l){ if (wk >= l[0]) want = l[1]; });
    if (want === 1) return { lvl:1, want:1, wk:wk, held:false, days:null };
    var mon = monday(d), yest = addDays(todayD(),-1), ref = addDays(mon,-1);
    if (ref > yest) ref = yest;
    var days = {}; yogaOf(workouts).forEach(function(w){ days[w.date] = 1; });
    var n = 0; for (var i = 0; i < 14; i++) if (days[ymd(addDays(ref,-i))]) n++;
    var ok = n >= 10;
    return { lvl: ok ? want : want - 1, want:want, wk:wk, held:!ok, days:n };
  };
  var plan = function(d, gymPlan, workouts, ctx){
    var gt = function(k){ return gymType(k, gymPlan, workouts); };
    var gOn = function(k){ return !!gt(k); };
    var key = ymd(d), dow = (d.getDay()+6)%7;
    var g = gt(key), prev = gt(ymd(addDays(d,-1)));
    var strength = weekStrength(monday(d), gOn)[dow];
    // Rotation: varannan vecka byts passet i varje roll, så det inte blir samma video hela tiden.
    var odd = isoWeek(d) % 2 === 1;
    var R = function(even, oddId){ return odd ? oddId : even; };
    var STD = R('dqIZnyUtKXI','2eC7TlC2NLs');
    // Yogastyrka körs på morgonen (lunch är bonus, då går gymmet före). Minst 25 min:
    // Pilates och Power växlar mellan veckorna.
    var lv = level(d, workouts).lvl, turn = Math.floor(isoWeek(d) / 2);
    if (strength) strength = lv >= 3 ? ['e8TuZbVK3h8','iYS1P-ZjNsA','NJU8dcCacRY'][turn % 3]
      : lv === 2 ? ['e8TuZbVK3h8','iYS1P-ZjNsA'][turn % 2]
      : R('e8TuZbVK3h8','NJU8dcCacRY'); // nivå 1: alltid pilates yoga, 25 eller 30 min
    var weekend = dow >= 5;
    var morning, lunch = null;
    // Gymdag: vanligt morgonflöde (20 till 25 min rörlighet tröttar inte ut inför gymmet).
    // Minst 20 min varje dag, helst 25: gymdagar och lunchstyrkedagar får 25 min Morning Flow.
    if (g) morning = lv >= 3 && dow === 0 ? { id:'5TzqqPJFHeQ', why:'30 min flöde inför gymmet (nivå 3)' } : { id:'dqIZnyUtKXI', why:'Rörlighet inför gymmet' };
    // Helg: högst 20 min, då är tiden knappare. Lördag ett mjukt flöde (dagen efter fredagsgymmet),
    // söndag växlar mellan stretch och Strong Yoga så att styrkan inte försvinner ur veckan.
    else if (dow === 5) morning = { id:R('poZBpvLTHNw','98rmMgBwJXE'), why: prev ? '20 min mjukt flöde dagen efter gym' : 'Helgpass, 20 min' };
    else if (dow === 6) morning = lv >= 3 ? { id:'EpRxH1v-nqc', why:'Helgpass, 20 min yogastyrka (nivå 3)' } : { id:R('TDo4HU60IXY','EpRxH1v-nqc'), why: odd ? 'Helgpass, 20 min yogastyrka' : 'Helgpass, 20 min stretch för hela kroppen' };
    // Tisdag (från 15/12): yoga pilates varje vecka, bålen och hållningen. Dagen efter gym belastar den rätt muskler.
    else if (dow === 1 && key >= TUE_PILATES_FROM) morning = { id:R('e8TuZbVK3h8','NJU8dcCacRY'), why:'Tisdagens yoga pilates, bål och hållning' };
    // Onsdag utan gym när tisdagen redan var pilates: stretch, och från nivå 2 Power Yoga varannan vecka.
    else if (dow === 2 && strength && key >= TUE_PILATES_FROM) morning = lv >= 2 && turn % 2 ? { id:'iYS1P-ZjNsA', why:'Power Yoga, veckans tuffare yogapass (nivå ' + lv + ')' } : { id:R('2eC7TlC2NLs','RvCntPg7oPE'), why:'30 min stretch, pilates körde du i går' };
    else if (prev) morning = prev === 'over' ? { id:R('HIuJA4xS4WM','baqAriam3l8'), why:'Höfter och ben, axeln får vila efter överkroppspasset' }
      : { id: dow === 3 ? 'HIuJA4xS4WM' : R('2eC7TlC2NLs','RvCntPg7oPE'), why: dow === 3 ? 'Höftflödet, rörlighet dagen efter gym' : 'Återhämtning dagen efter gym, 30 min stretch' };
    else if (strength) morning = { id:strength, why:'Yogastyrka, ingen gym nära så kroppen är utvilad' };
    else if (dow === 3) morning = lv >= 3 ? { id:['B1U-Z1b-EOg','0fPk-UzQWOs','7SU59GxGqbo'][turn % 3], why:'Veckans längre flöde (nivå 3)' }
      : lv === 2 ? { id:'0fPk-UzQWOs', why:'Vinyasa, veckans tuffare flöde (nivå 2)' }
      : { id:'HIuJA4xS4WM', why:'Torsdagens höftflöde' };
    else morning = { id:STD, why:'Standardpasset' };
    if (!g && gOn(ymd(addDays(d,1))) && !lunch && dow < 5 && morning.id === STD) morning.why = 'Standardpasset, gym i morgon';
    // Enskilda dagar med ett bestämt morgonpass (t.ex. kort pass en hängig dag).
    var YOGA_OVERRIDE = { '2026-11-28': ['UxU8OCsNbYY', 'Kort och lugnt i dag, du är hängig'], '2026-11-29': ['8cltCOUpYTQ', 'Lugnt och kort i dag, mest på golvet'], '2026-12-02': ['RvCntPg7oPE', 'Lugn stretch i dag efter en dålig natt'], '2026-12-05': ['poZBpvLTHNw', 'Kortare pass i dag, 20 min'] };
    if (YOGA_OVERRIDE[key]) morning = { id:YOGA_OVERRIDE[key][0], why:YOGA_OVERRIDE[key][1] };
    // Flyttat i veckoplanen: dayLogs[datum].yplan = pass-id eller 'vila', kplan = 'av' när kvällspasset hoppas över.
    var dl = ctx && ctx.dayLogs && ctx.dayLogs[key], vila = !!dl && dl.yplan === 'vila';
    if (dl && dl.yplan && P[dl.yplan]) morning = { id:dl.yplan, why:'Du har lagt passet här i veckoplanen' };
    // Natten och dina egna byten. Ordning: eget val går före natten, som går före planen.
    var base = morning.id, swap = (dl && dl.yswap) || '', auto = null;
    if (vila) morning = { id:base, why:'Vilar i dag, du har hoppat över passet i veckoplanen' };
    else if (SWAPS.some(function(x){ return x[0] === swap; })) {
      var vid = variant(swap, base, weekend);
      morning = { id:vid, why:(swap === 'lugn' ? 'Lugnare' : swap === 'kort' ? 'Kortare' : 'Tuffare') + ' i dag, i stället för ' + P[base].n };
    } else if (swap !== 'plan' && !YOGA_OVERRIDE[key] && !calm(base)) {
      auto = nightOf(key, ctx && ctx.oura);
      if (auto) morning = { id:variant('lugn', base, weekend), why:auto + ', lugnare pass i stället för ' + P[base].n };
    }
    var evening = key >= EVENING_FROM && !(dl && dl.kplan === 'av') ? { id:EVENING, why:'Starta ger meditationen Calm Down Before Bed (11 min). Lägg telefonen med skärmen nedåt och lyssna med benen mot väggen. Två timmar efter middagen. Stel i kroppen? Kör Nicoles Stretch & Cool Down i stället.' } : null;
    return { key:key, dow:dow, gym:g, morning:morning, lunch:lunch, evening:evening, base:base, swap:swap, auto:!!auto, vila:vila };
  };

  // Visning: har du kört ett annat pass än planerat (i dag eller tidigare) visas
  // det du faktiskt körde i stället för planens morgonpass.
  var asDone = function(p, workouts){
    var today = ymd(todayD());
    if (p.key > today) return p;
    var ws = workouts || [];
    var hasIt = function(id){ return ws.some(function(w){ return w.date === p.key && w.yoga === id; }); };
    if (hasIt(p.morning.id)) return p.vila ? Object.assign({}, p, { vila:false }) : p;
    var other = ws.filter(function(w){ return w.date === p.key && w.yoga && P[w.yoga] && !isEve(w.yoga) && !(p.lunch && w.yoga === p.lunch.id); });
    if (!other.length) return p;
    return Object.assign({}, p, { vila:false, morning: { id: other[0].yoga, why: 'Kört i stället för ' + P[p.morning.id].n } });
  };

  // ── loggning ──
  var yogaOf = function(workouts){ return (workouts || []).filter(function(w){ return w && w.yoga && P[w.yoga]; }); };
  var has = function(workouts, d, id){ return (workouts || []).some(function(w){ return w.date === d && w.yoga === id; }); };
  var makeYoga = function(d, id){ return { id: Date.now() + Math.floor(Math.random()*1000), date:d, type:'Yoga', duration:P[id].m, intensity:INTENSITY[P[id].c] || 2, comment:P[id].n, yoga:id }; };

  // Import från yogaveckan.vercel.app (säkerhetskopia: array eller {log, gym})
  var fromYogaveckan = function(txt, workouts){
    var r = JSON.parse(txt);
    var log = Array.isArray(r) ? r : (r && Array.isArray(r.log) ? r.log : null);
    if (!log) throw new Error('format');
    var re = /^\d{4}-\d\d-\d\d$/;
    var seen = {}; (workouts || []).forEach(function(w){ if (w.yoga) seen[w.date + '|' + w.yoga] = 1; });
    var add = [], base = Date.now();
    log.forEach(function(e, i){
      if (!e || !P[e.id] || !re.test(e.d) || seen[e.d + '|' + e.id]) return;
      seen[e.d + '|' + e.id] = 1;
      add.push({ id: base + i, date:e.d, type:'Yoga', duration:P[e.id].m, intensity:INTENSITY[P[e.id].c] || 2, comment:P[e.id].n, yoga:e.id });
    });
    var gym = {}, gymDoneDates = [];
    if (r && r.gym && typeof r.gym === 'object') Object.keys(r.gym).forEach(function(k){
      var v = r.gym[k]; if (!re.test(k) || !v || !GYM[v.t]) return;
      gym[k] = { t:v.t, u:base };
      if (v.done) gymDoneDates.push(k);
    });
    return { workouts:add, gym:gym, gymDone:gymDoneDates };
  };

  // ── Effekt: Oura före och efter start, och nätter efter yogadag mot utan ──
  var METRICS = [
    { k:'hrv_avg', l:'HRV', u:' ms', up:true, d:1 },
    { k:'resting_hr', l:'Vilopuls', u:' bpm', up:false, d:1 },
    { k:'sleep_score', l:'Sömnpoäng', u:'', up:true, d:0 },
    { k:'stress_high_min', l:'Hög stress', u:' min', up:false, d:0 }
  ];
  var effect = function(oura, workouts){
    var o = (oura || []).filter(function(x){ return x && x.date; });
    var start = YOGA_START, before0 = ymd(addDays(parse(start), -28));
    var yDays = {}; yogaOf(workouts).forEach(function(w){ yDays[w.date] = 1; });
    var avg = function(rows, k){ var v = rows.map(function(r){ return r[k]; }).filter(function(x){ return x != null && !isNaN(x); }); return v.length ? { m: v.reduce(function(a,b){ return a+b; },0)/v.length, n: v.length } : null; };
    var pre = o.filter(function(r){ return r.date >= before0 && r.date < start; });
    var post = o.filter(function(r){ return r.date >= start; });
    var after = post.filter(function(r){ return yDays[ymd(addDays(parse(r.date), -1))]; });
    var without = post.filter(function(r){ return !yDays[ymd(addDays(parse(r.date), -1))]; });
    return { pre:pre, post:post, after:after, without:without, row: function(set, k){ return avg(set, k); } };
  };

  // ── Insikter: kontinuitet, balans, passtyp och meditation ──
  // Planens yogaminuter (morgon, ev. lunch och Legs up the wall) och gympass mellan två datum.
  var planSumma = function(from, to, gymPlan, workouts, ctx){
    var y = 0, g = 0, d = from, n = 0;
    while (ymd(d) <= ymd(to) && n++ < 400) {
      var p = plan(d, gymPlan, workouts, ctx);
      y += (p.vila ? 0 : P[p.morning.id].m) + (p.lunch ? P[p.lunch.id].m : 0) + (p.evening ? P[p.evening.id].m : 0);
      if (p.gym) g++;
      d = addDays(d, 1);
    }
    return { yoga:y, gym:g };
  };
  // Veckomålet följer planen, om man inte valt det fasta målet.
  var weekGoal = function(mon, gymPlan, workouts, ctx, fast){ return fast ? WEEK_GOAL : planSumma(mon, addDays(mon, 6), gymPlan, workouts, ctx).yoga; };
  var WEEK_GOAL = 160; // det fasta målet: minuter yoga per vecka: fem vardagar à 25 till 30 min och två helgpass à 20
  var GROUPS = [['flow','Flöde'],['stretch','Stretch'],['styrka','Yogastyrka']];
  var groupOf = function(id){ var c = P[id].c; return c === 'styrka' ? 'styrka' : (c === 'stretch' || c === 'kvall' || c === 'yin') ? 'stretch' : 'flow'; };
  var conf = function(n){ return n < 5 ? null : n < 14 ? 'preliminärt' : n < 30 ? 'ganska säkert' : 'säkert'; };
  var insights = function(oura, workouts, dayLogs){
    var t = todayD(), today = ymd(t), ylog = yogaOf(workouts);
    var byDay = {}; ylog.forEach(function(w){ (byDay[w.date] = byDay[w.date] || []).push(w); });
    var mins = function(k){ return (byDay[k] || []).reduce(function(a,w){ return a + (w.duration||0); }, 0); };
    // kontinuitet
    var first = ylog.length ? ylog.map(function(w){ return w.date; }).sort()[0] : null;
    var start = first && first < YOGA_START ? first : YOGA_START;
    var longest = 0, run = 0, total = 0, done = 0, wd = [0,1,2,3,4,5,6].map(function(){ return { n:0, done:0, min:0 }; });
    for (var d = parse(start); ymd(d) <= today; d = addDays(d,1)) {
      var k = ymd(d), on = !!byDay[k];
      if (k === today && !on) break; // dagen är inte slut än
      total++; if (on) { done++; run++; if (run > longest) longest = run; } else run = 0;
      var x = wd[(d.getDay()+6)%7]; x.n++; if (on) { x.done++; x.min += mins(k); }
    }
    var missed = wd.map(function(x,i){ return { i:i, miss:x.n - x.done, n:x.n }; }).filter(function(x){ return x.miss > 0; }).sort(function(a,b){ return b.miss - a.miss; });
    var avgs = wd.map(function(x,i){ return { i:i, avg: x.done ? x.min/x.done : null, n:x.done }; }).filter(function(x){ return x.avg != null && x.n >= 3; }).sort(function(a,b){ return a.avg - b.avg; });
    // balans, senaste 14 dagarna
    var from14 = ymd(addDays(t,-13)), g14 = { flow:0, stretch:0, styrka:0 };
    var dayLog = ylog.filter(function(w){ return !isEve(w.yoga); });
    dayLog.forEach(function(w){ if (w.date >= from14) g14[groupOf(w.yoga)] += (w.duration||0); });
    var sorted = dayLog.slice().sort(function(a,b){ return b.date.localeCompare(a.date) || (b.id||0)-(a.id||0); });
    var lastOf = function(g){ var w = sorted.find(function(x){ return groupOf(x.yoga) === g; }); return w ? Math.round((parse(today) - parse(w.date))/864e5) : null; };
    var notes = [];
    var sStr = lastOf('styrka'), sFlow = lastOf('flow');
    if (sStr == null) notes.push(['warn','Ingen yogastyrka loggad än. Pilates Yoga eller Strong Yoga en gång i veckan räcker.']);
    else if (sStr > 10) notes.push(['warn','Ingen yogastyrka på ' + sStr + ' dagar. Välj Tuffare en dag den här veckan.']);
    if (sFlow != null && sFlow > 6) notes.push(['warn','Inget flödespass på ' + sFlow + ' dagar, bara stretch och styrka.']);
    var last3 = sorted.slice(0,3);
    if (last3.length === 3 && last3.every(function(w){ return groupOf(w.yoga) === 'stretch'; }) && sStr != null && sStr <= 10) notes.push(['info','Tre lugna pass i rad. Bra om kroppen behövt det, annars är det dags för ett flöde.']);
    if (!notes.length && ylog.length) notes.push(['ok','Bra mix de senaste två veckorna.']);
    // passtyp: natten efter och stress samma dag, per typ (dagens längsta pass avgör typen)
    var o = {}; (oura || []).forEach(function(r){ if (r && r.date) o[r.date] = r; });
    var num = function(v){ return v != null && !isNaN(v); };
    var mean = function(a){ return a.length ? a.reduce(function(x,y){ return x+y; },0)/a.length : null; };
    var types = {}; GROUPS.forEach(function(g){ types[g[0]] = { sleep:[], hrv:[], stress:[], days:0 }; });
    Object.keys(byDay).forEach(function(k){
      var main = byDay[k].slice().sort(function(a,b){ return (b.duration||0)-(a.duration||0); })[0], T = types[groupOf(main.yoga)];
      var nx = o[ymd(addDays(parse(k),1))], same = o[k];
      T.days++;
      if (nx && num(nx.sleep_score)) T.sleep.push(nx.sleep_score);
      if (nx && num(nx.hrv_avg)) T.hrv.push(nx.hrv_avg);
      if (same && num(same.stress_high_min)) T.stress.push(same.stress_high_min);
    });
    var typeRows = GROUPS.map(function(g){ var T = types[g[0]]; return { k:g[0], l:g[1], days:T.days, n:T.sleep.length, sleep:mean(T.sleep), hrv:mean(T.hrv), stress:mean(T.stress) }; });
    // meditation: dagar med mot utan, från första loggade meditationen
    var dl = dayLogs || {}, medDays = Object.keys(dl).filter(function(k){ return dl[k] && dl[k].med; }).sort();
    var med = null;
    if (medDays.length) {
      var A = { stress:[], sleep:[] }, B = { stress:[], sleep:[] };
      for (var e = parse(medDays[0]); ymd(e) < today; e = addDays(e,1)) {
        var kk = ymd(e), S = dl[kk] && dl[kk].med ? A : B, sm = o[kk], nn = o[ymd(addDays(e,1))];
        if (sm && num(sm.stress_high_min)) S.stress.push(sm.stress_high_min);
        if (nn && num(nn.sleep_score)) S.sleep.push(nn.sleep_score);
      }
      med = { withN:A.stress.length, withoutN:B.stress.length, withStress:mean(A.stress), withoutStress:mean(B.stress), withSleep:mean(A.sleep), withoutSleep:mean(B.sleep) };
    }
    // kvällsyoga: natten efter en kväll med passet mot en kväll utan, från första loggade kvällen
    var evDays = ylog.filter(function(w){ return isEve(w.yoga); }).map(function(w){ return w.date; }).sort(), eve = null;
    if (evDays.length) {
      var evOn = {}; evDays.forEach(function(k){ evOn[k] = 1; });
      var EA = { sleep:[], hrv:[], lat:[] }, EB = { sleep:[], hrv:[], lat:[] };
      for (var f = parse(evDays[0]); ymd(f) < today; f = addDays(f,1)) {
        var nr = o[ymd(addDays(f,1))], ES = evOn[ymd(f)] ? EA : EB;
        if (!nr) continue;
        if (num(nr.sleep_score)) ES.sleep.push(nr.sleep_score);
        if (num(nr.hrv_avg)) ES.hrv.push(nr.hrv_avg);
        if (num(nr.sleep_latency_min)) ES.lat.push(nr.sleep_latency_min);
      }
      eve = { n:evDays.length, withN:EA.sleep.length, withoutN:EB.sleep.length, w:{ sleep:mean(EA.sleep), hrv:mean(EA.hrv), lat:mean(EA.lat) }, wo:{ sleep:mean(EB.sleep), hrv:mean(EB.hrv), lat:mean(EB.lat) } };
    }
    return { eve:eve, total:total, done:done, longest:longest, missed:missed, shortest:avgs[0] || null, wd:wd, g14:g14, notes:notes, types:typeRows, med:med };
  };

  // ── Veckogenomgång: senast avslutade veckan (på söndagar den innevarande) ──
  var weekReview = function(oura, workouts, dayLogs, gymPlan, fast){
    var t = todayD(), sunday = (t.getDay() === 0);
    var mon = sunday ? monday(t) : addDays(monday(t), -7);
    if (ymd(addDays(mon,6)) < YOGA_START) return null;
    var ylog = yogaOf(workouts), dl = dayLogs || {};
    var wkOf = function(m){
      var keys = [0,1,2,3,4,5,6].map(function(i){ return ymd(addDays(m,i)); });
      var ws = ylog.filter(function(w){ return keys.indexOf(w.date) >= 0; });
      var days = {}; ws.forEach(function(w){ days[w.date] = 1; });
      return { keys:keys, passes:ws.length, min:ws.reduce(function(a,w){ return a + (w.duration||0); },0), days:Object.keys(days).length,
        missed:keys.filter(function(k){ return !days[k] && k <= ymd(t); }),
        styrka:ws.filter(function(w){ return groupOf(w.yoga) === 'styrka'; }).length,
        gym:keys.filter(function(k){ return gymDone(k, workouts); }).length,
        med:keys.filter(function(k){ return dl[k] && dl[k].med; }).length };
    };
    var W = wkOf(mon), Pv = wkOf(addDays(mon,-7));
    W.goal = weekGoal(mon, gymPlan, workouts, { oura:oura, dayLogs:dayLogs }, fast);
    var o = (oura || []).filter(function(r){ return r && r.date; });
    var avg = function(from, to, k){ var v = o.filter(function(r){ return r.date >= from && r.date <= to; }).map(function(r){ return r[k]; }).filter(function(x){ return x != null && !isNaN(x); }); return v.length >= 3 ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
    var a0 = ymd(mon), a1 = ymd(addDays(mon,6)), b0 = ymd(addDays(mon,-28)), b1 = ymd(addDays(mon,-1));
    var met = METRICS.map(function(m){ var now = avg(a0,a1,m.k), base = avg(b0,b1,m.k); return { m:m, now:now, base:base, d: now != null && base != null ? now - base : null }; });
    var get = function(k){ return met.find(function(x){ return x.m.k === k; }); };
    var st = get('stress_high_min'), sl = get('sleep_score'), hv = get('hrv_avg');
    var heavy = st.d != null && st.base && st.d > st.base * 0.2 && sl.d != null && sl.d < -2;
    var nextMon = addDays(mon,7), lvNow = level(mon, workouts), lvNext = level(nextMon, workouts);
    var tip;
    if (W.missed.length >= 2) tip = 'Du missade ' + W.missed.length + ' dagar (' + W.missed.map(function(k){ return DN[(parse(k).getDay()+6)%7].toLowerCase(); }).join(', ') + '). Tryck Kortare de dagarna i stället för att hoppa över, tio minuter håller vanan vid liv.';
    else if (heavy) tip = 'Tung vecka i Oura: mer stress och sämre sömn än ditt snitt. Välj Lugnare en eller två vardagar nästa vecka och låt helgpassen vara korta.';
    else if (!W.styrka) tip = 'Ingen yogastyrka i veckan. Välj Tuffare en dag nästa vecka, helst en dag utan gym.';
    else if (W.min < W.goal * 0.85) tip = W.min + ' min mot målet ' + W.goal + '. Kör planens pass utan att korta dem nästa vecka, så når du målet.';
    else if (lvNext.held) tip = 'Du är redo för nivå ' + lvNext.want + ' i kalendern men vanan avgör: ' + lvNext.days + ' yogadagar av de senaste 14, det krävs 10. Håll sviten så trappas planen upp.';
    else if (lvNext.lvl > lvNow.lvl) tip = 'Nästa vecka börjar nivå ' + lvNext.lvl + '. ' + LEVEL_TXT[lvNext.lvl];
    else if (hv.d != null && hv.d > 0.5) tip = 'Bra vecka, och HRV ligger över ditt snitt. Behåll upplägget och prova Tuffare en dag om kroppen känns pigg.';
    else tip = 'Stabil vecka. Behåll upplägget.';
    return { mon:mon, sunday:sunday, W:W, P:Pv, met:met, tip:tip, lvl:lvNow };
  };

  // ── Meditation efter yogan (10–15 min) ──
  // Loggas i dayLogs[datum].med = videoId, så den följer med i synken utan ny lagring.
  var MED = {
    'u1JIIF6o0RM':{n:'Tony Robbins Priming, guidad',m:14,c:'priming'},
    'fDXiYiSrG7M':{n:'Tony Robbins 10-Minute Priming',m:11,c:'priming'},
    '_v2HX0ezk60':{n:'Elevate Your Morning (Sarah Wes)',m:10,c:'priming'},
    'qQ4vD5FdOKM':{n:'Most Incredible Day (My Peace of Mindfulness)',m:11,c:'priming'},
    '61wT0Twlhfs':{n:'You\'ll Feel Unstoppable Today (My Peace of Mindfulness)',m:10,c:'priming'},
    'FfWVh5ieG3c':{n:'Wake Up & Start a Good Day (My Peace of Mindfulness)',m:10,c:'priming'},
    'ux3H3Vd1eEo':{n:'Everything Will Be Ok (My Peace of Mindfulness)',m:10,c:'lugn'},
    'mJULXusK1rM':{n:'Speak These Words Every Day (My Peace of Mindfulness)',m:11,c:'priming'},
    '-9KLB2HI9BI':{n:'Positivity, Gratitude & Joy',m:11,c:'tacksamhet'},
    'ASO6Kd4u-Sc':{n:'21 Affirmations for Gratitude (Sarah Wes)',m:11,c:'tacksamhet'},
    'YRRjaa-Yji0':{n:'Reset Your Mind (Sarah Wes)',m:10,c:'lugn'},
    'FGO8IWiusJo':{n:'Guided Morning Meditation (Boho Beautiful)',m:11,c:'lugn'},
    'Gb9YxCC5WBw':{n:'10 Minute Morning Breathwork',m:12,c:'andning'},
    'KHIbgSN2qAU':{n:'NSDR, djupvila (Huberman)',m:11,c:'vila'}
  };
  var MED_LIB = [
    ['Morgon och visualisering',['qQ4vD5FdOKM','61wT0Twlhfs','FfWVh5ieG3c','mJULXusK1rM','_v2HX0ezk60']],
    ['Tacksamhet',['-9KLB2HI9BI','ASO6Kd4u-Sc']],
    ['Lugn',['YRRjaa-Yji0','ux3H3Vd1eEo','FGO8IWiusJo']],
    ['Andning och vila',['Gb9YxCC5WBw','KHIbgSN2qAU']]
  ];
  // Samma meditation varje dag, som David vill ha det (Most Incredible Day).
  var MED_DAILY = ['qQ4vD5FdOKM','Din dagliga meditation'];
  var MED_WEEK = [MED_DAILY,MED_DAILY,MED_DAILY,MED_DAILY,MED_DAILY,MED_DAILY,MED_DAILY];
  // Enskilda dagar med ett bestämt pass (går före veckorotationen och stressregeln).
  var MED_OVERRIDE = {
    '2026-11-20': ['Gb9YxCC5WBw', 'Samma andning som i går, som du ville']
  };
  var medPlan = function(d, oura, dayLogs){
    var key = ymd(d), dow = (d.getDay()+6)%7, done = dayLogs && dayLogs[key] && dayLogs[key].med;
    var w = MED_WEEK[dow], plan = { key:key, id:w[0], why:w[1] };
    if (MED_OVERRIDE[key]) plan = { key:key, id:MED_OVERRIDE[key][0], why:MED_OVERRIDE[key][1] };
    if (done && MED[done] && done !== plan.id) plan = { key:key, id:done, why:'Körde i stället för ' + MED[plan.id].n };
    plan.done = !!(done && MED[done]);
    return plan;
  };

  // ── små UI-bitar ──
  var card = 'bg-white rounded-xl shadow-md';
  var btnPlay = function(href, warm){ if (!href) return null; return h('a', { href:href, target:'_blank', rel:'noopener', className:'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-white whitespace-nowrap ' + (warm ? 'bg-orange-500 hover:bg-orange-600' : 'bg-indigo-600 hover:bg-indigo-700') }, href.indexOf('youtube.com') < 0 ? 'SATS ↗' : '▶ Starta'); };
  var btnDone = function(on, onClick, labelOn, labelOff){ return h('button', { type:'button', onClick:onClick, 'aria-pressed': on,
    className:'px-4 py-2 rounded-full text-sm font-bold border-2 whitespace-nowrap ' + (on ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-gray-200 text-gray-700 hover:border-emerald-400') }, on ? (labelOn || '✓ Gjort') : (labelOff || '✓ Klart')); };

  // Knappar för att byta dagens pass. Visas tills passet är avbockat.
  var swapChips = function(p, k, wk, onSwap){
    if (!onSwap || yogaOf(wk).some(function(w){ return w.date === k && !isEve(w.yoga); })) return null;
    return h('div', { className:'flex flex-wrap items-center gap-2 pb-2' },
      h('span', { className:'text-xs text-gray-400' }, 'Byt pass:'),
      SWAPS.map(function(x){
        var v = x[0], byNight = v === 'lugn' && p.auto, on = p.swap === v || byNight;
        return h('button', { key:v, type:'button', 'aria-pressed':on, onClick:function(){ onSwap(k, on ? (byNight ? 'plan' : '') : v); },
          className:'px-3 py-1 rounded-full text-xs font-bold border ' + (on ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-400') }, x[1]); }),
      p.auto ? h('button', { type:'button', onClick:function(){ onSwap(k, 'plan'); }, className:'text-xs font-semibold text-indigo-700 underline' }, 'Kör planens pass ändå') : null);
  };

  // ── Kortet på Idag ──
  function Today(props){
    var wk = props.workouts || [], t = todayD(), k = ymd(t);
    var ctx = { oura: props.ouraData, dayLogs: props.dayLogs };
    var p = asDone(plan(t, props.gymPlan, wk, ctx), wk);
    var mp = medPlan(t, props.ouraData, props.dayLogs);
    var GRA = '#6B665E', BLA = '#2B5C9E', SVART = '#1F1D1A';
    var items = [];
    items.push({ key:'m', lbl:'Morgon · ' + P[p.morning.id].m + ' min yoga', name:P[p.morning.id].n, href:Y(p.morning.id), done:has(wk,k,p.morning.id), toggle:function(){ props.onToggle(k, p.morning.id); } });
    items.push({ key:'med', lbl:'Efter yogan · ' + MED[mp.id].m + ' min meditation', name:MED[mp.id].n, href:Y(mp.id), done:!!mp.done, toggle:function(){ props.onToggleMed(k, mp.id); } });
    if (p.lunch) items.push({ key:'l', lbl:'Lunch · ' + P[p.lunch.id].m + ' min', name:P[p.lunch.id].n, href:Y(p.lunch.id), done:has(wk,k,p.lunch.id), toggle:function(){ props.onToggle(k, p.lunch.id); } });
    if (p.evening) items.push({ key:'e', lbl:'Kväll · ' + P[p.evening.id].m + ' min', name:P[p.evening.id].n + (p.evening.id === 'legs-wall' ? ' + meditation' : ''), why:(p.evening.why || '').split('. ')[0] + '.', href:Y(p.evening.id), done:has(wk,k,p.evening.id) || has(wk,k,EVENING_ALT), toggle:function(){ props.onToggle(k, p.evening.id); } });
    var gdn = p.gym && gymDone(k, wk);
    var klara = items.filter(function(x){ return x.done; }).length + (gdn ? 1 : 0);
    var kort = { background:'#FFFFFF', borderRadius:'20px', padding:'20px 24px', boxShadow:'0 0 0 1px #ECE4D8' };
    var chip = function(txt, on, onClick){ return h('button', { type:'button', onClick:onClick, 'aria-pressed':on, style:{ padding:'8px 14px', borderRadius:'999px', border:'1px solid ' + (on ? SVART : '#DDD5C7'), background:on ? SVART : '#FFF', color:on ? '#FFF' : '#3D3A35', fontSize:'13px', fontWeight:500, cursor:'pointer' } }, txt); };
    var visaByt = props.onSwap && !yogaOf(wk).some(function(w){ return w.date === k && !isEve(w.yoga); });
    return h('div', { style:kort },
      h('div', { style:{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', marginBottom:'4px' } },
        h('div', null,
          h('p', { style:{ margin:0, fontSize:'12px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:GRA } }, 'Dagens plan'),
          h('p', { style:{ margin:'2px 0 0', fontSize:'13px', color:GRA } }, klara + ' av ' + (items.length + (p.gym ? 1 : 0)) + ' klara')),
        h('button', { type:'button', onClick:props.onOpen, style:{ padding:'8px 14px', borderRadius:'999px', border:'1px solid #DDD5C7', background:'#FFF', color:BLA, fontWeight:600, fontSize:'13px', cursor:'pointer' } }, 'Kalender →')),
      h('ul', { style:{ listStyle:'none', margin:0, padding:0 } },
        items.map(function(it, i){
          return h('li', { key:it.key, style:{ display:'flex', alignItems:'center', gap:'14px', padding:'14px 0', borderBottom: i < items.length - 1 || p.gym ? '1px solid #EFEAE0' : 'none' } },
            h('button', { type:'button', onClick:it.toggle, 'aria-pressed':it.done, 'aria-label':(it.done ? 'Ta bort bocken för ' : 'Bocka av ') + it.name,
              style:{ width:'28px', height:'28px', borderRadius:'50%', flexShrink:0, cursor:'pointer', display:'grid', placeItems:'center', fontSize:'15px', padding:0,
                border: it.done ? 'none' : '2px solid #B8B0A2', background: it.done ? BLA : '#FFF', color:'#FFF' } }, it.done ? '✓' : ''),
            h('div', { style:{ flex:1, minWidth:0 } },
              h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, it.lbl),
              h('p', { style:{ margin:'2px 0 0', fontWeight:600, fontSize:'16px', color: it.done ? GRA : SVART, textDecoration: it.done ? 'line-through' : 'none' } }, it.name),
              (!it.done && it.why) ? h('p', { style:{ margin:'4px 0 0', fontSize:'13px', lineHeight:1.45, color:GRA } }, it.why) : null),
            (!it.done && it.href) ? h('a', { href:it.href, target:'_blank', rel:'noopener', style:{ padding:'10px 18px', borderRadius:'999px', background:SVART, color:'#FFF', textDecoration:'none', fontWeight:600, fontSize:'14px', whiteSpace:'nowrap' } }, it.href.indexOf('youtube.com') < 0 ? 'SATS ↗' : 'Starta') : null);
        }),
        p.gym ? (function(){ var gd = gymDone(k, wk); return h('li', { key:'g', style:{ display:'flex', alignItems:'center', gap:'14px', padding:'14px 0 4px' } },
          h('button', { type:'button', onClick:function(){ props.onToggleGym && props.onToggleGym(k, p.gym); }, 'aria-pressed':gd, 'aria-label':(gd ? 'Ta bort bocken för gympasset' : 'Bocka av gympasset'),
            style:{ width:'28px', height:'28px', borderRadius:'50%', flexShrink:0, cursor:'pointer', display:'grid', placeItems:'center', fontSize:'15px', padding:0, border: gd ? 'none' : '2px solid #B8B0A2', background: gd ? BLA : '#FFF', color:'#FFF' } }, gd ? '✓' : ''),
          h('div', null, h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, 'Gym i dag'), h('p', { style:{ margin:'2px 0 0', fontWeight:600, fontSize:'16px', color: gd ? GRA : SVART, textDecoration: gd ? 'line-through' : 'none' } }, GYM[p.gym])))
        ; })() : null),
      visaByt ? h('div', { style:{ display:'flex', gap:'8px', flexWrap:'wrap', marginTop:'12px', alignItems:'center' } },
        SWAPS.map(function(x){
          var v = x[0], byNight = v === 'lugn' && p.auto, on = p.swap === v || byNight;
          return chip(x[1], on, function(){ props.onSwap(k, on ? (byNight ? 'plan' : '') : v); });
        }),
        chip('Annat pass', false, props.onOpen),
        p.auto ? h('button', { type:'button', onClick:function(){ props.onSwap(k, 'plan'); }, style:{ border:'none', background:'none', color:BLA, fontWeight:600, fontSize:'13px', textDecoration:'underline', cursor:'pointer' } }, 'Kör planens pass ändå') : null) : null);
  }

  // ── Vyn ──
  function View(props){
    var wk = props.workouts || [], gp = props.gymPlan || {};
    var _o = useState(0), offset = _o[0], setOffset = _o[1];
    var t = todayD(), today = ymd(t);
    var ctx = { oura: props.ouraData, dayLogs: props.dayLogs };
    var _d = useState(today), otherDate = _d[0], setOtherDate = _d[1];
    var _p = useState('dqIZnyUtKXI'), otherId = _p[0], setOtherId = _p[1];
    var _i = useState(''), imp = _i[0], setImp = _i[1];
    var _s = useState(null), openSwap = _s[0], setOpenSwap = _s[1];
    var _tb = useState('vecka'), tab = _tb[0], setTab = _tb[1];
    var _mo = useState(0), monthOff = _mo[0], setMonthOff = _mo[1];
    var _tl = useState('allt'), toppTid = _tl[0], setToppTid = _tl[1], _ta = useState(false), toppAlla = _ta[0], setToppAlla = _ta[1];
    var _vl = useState('dagar'), veckoLage = _vl[0], setVeckoLage = _vl[1];

    var cycleGym = function(k){
      var cur = plannedGym(k, gp);
      var nxt = GYM_ORDER[(GYM_ORDER.indexOf(cur)+1) % GYM_ORDER.length];
      var next = Object.assign({}, gp); next[k] = { t:nxt, u:Date.now() };
      props.setGymPlan(next);
    };

    // statistik
    var ylog = yogaOf(wk);
    var days = {}; ylog.forEach(function(w){ days[w.date] = 1; });
    var streak = 0, cur = days[today] ? t : addDays(t,-1);
    while (days[ymd(cur)]) { streak++; cur = addDays(cur,-1); }
    var mon0 = monday(t), a0 = ymd(mon0), b0 = ymd(addDays(mon0,6));
    var wl = ylog.filter(function(w){ return w.date >= a0 && w.date <= b0; });
    var wMin = wl.reduce(function(a,w){ return a + (w.duration||0); }, 0);
    var WG = weekGoal(mon0, gp, wk, ctx, props.yogaFast);
    var totM = ylog.reduce(function(a,w){ return a + (w.duration||0); }, 0);
    var gymWeek = [0,1,2,3,4,5,6].map(function(i){ return ymd(addDays(mon0,i)); }).filter(function(k){ return gymDone(k, wk); }).length;
    var weeks = [];
    for (var i=7;i>=0;i--){ var m = addDays(mon0,-7*i), a = ymd(m), b = ymd(addDays(m,6));
      weeks.push({ w:isoWeek(m), min: ylog.filter(function(x){ return x.date>=a && x.date<=b; }).reduce(function(s,x){ return s+(x.duration||0); },0), now:i===0 }); }
    var max = Math.max.apply(null, [60].concat(weeks.map(function(x){ return x.min; })));
    var byC = {}; ylog.forEach(function(w){ var c = P[w.yoga].c; byC[c] = (byC[c]||0) + (w.duration||0); });
    var recent = ylog.slice().sort(function(a,b){ return b.date.localeCompare(a.date) || (b.id||0)-(a.id||0); }).slice(0,14);
    var fmt = function(d){ var x = parse(d); return ['sön','mån','tis','ons','tor','fre','lör'][x.getDay()] + ' ' + dm(x); };

    // kalender
    var mon = addDays(mon0, offset*7);
    var calDays = [0,1,2,3,4,5,6].map(function(i){
      var d = addDays(mon,i), p = asDone(plan(d, gp, wk, ctx), wk), k = p.key, future = k > today;
      var tick = function(it, lunch){
        var on = has(wk,k,it.id);
        return h('div', { key: it.id + (lunch?'l':'m'), className:'flex items-start gap-3' },
          h('button', { type:'button', disabled: future, onClick:function(){ props.onToggle(k, it.id); }, 'aria-pressed':on, 'aria-label':'Bocka av ' + P[it.id].n,
            className:'w-7 h-7 shrink-0 rounded-full border-2 grid place-items-center text-sm ' + (on ? (lunch ? 'bg-orange-500 border-orange-500 text-white' : 'bg-emerald-500 border-emerald-500 text-white') : 'border-gray-300 text-transparent') + (future ? ' opacity-40 cursor-default' : '') }, '✓'),
          h('div', { className:'min-w-0' },
            lunch ? h('span', { className:'text-xs font-bold uppercase tracking-wider text-orange-600 mr-1.5' }, 'Lunch') : null,
            h('a', { href:Y(it.id), target:'_blank', rel:'noopener', className:'font-medium text-gray-800 hover:underline' }, P[it.id].n),
            h('p', { className:'text-xs text-gray-500' }, P[it.id].m + ' min · ' + it.why)));
      };
      var planned = [p.morning.id, p.lunch && p.lunch.id, p.evening && p.evening.id].filter(Boolean);
      var extra = ylog.filter(function(w){ return w.date === k && planned.indexOf(w.yoga) < 0; });
      var gd = gymDone(k, wk);
      return h('li', { key:k, className: card + ' p-4 flex flex-col gap-2.5 ' + (k === today ? 'ring-2 ring-indigo-500' : '') + (k < today ? ' opacity-90' : '') },
        h('div', { className:'flex items-center justify-between gap-2 flex-wrap' },
          h('p', { className:'font-bold text-gray-800' }, DN[i], h('span', { className:'text-sm font-normal text-gray-400 ml-1.5' }, dm(d))),
          h('button', { type:'button', onClick:function(){ cycleGym(k); },
            className:'px-3 py-1 rounded-full text-xs font-bold border-2 ' + (p.gym ? 'bg-violet-50 border-violet-500 text-violet-700' : 'border-dashed border-gray-300 text-gray-500 hover:border-violet-400') },
            p.gym ? '🏋 ' + GYM[p.gym] : '+ Gym')),
        tick(p.morning, false),
        p.lunch ? tick(p.lunch, true) : null,
        p.gym ? h('div', { className:'flex items-start gap-3' },
          h('button', { type:'button', disabled: future, onClick:function(){ props.onToggleGym(k, p.gym); }, 'aria-pressed':gd, 'aria-label':'Bocka av gympass',
            className:'w-7 h-7 shrink-0 rounded-full border-2 grid place-items-center text-sm ' + (gd ? 'bg-violet-500 border-violet-500 text-white' : 'border-gray-300 text-transparent') + (future ? ' opacity-40 cursor-default' : '') }, '✓'),
          h('p', { className:'text-sm' }, h('span', { className:'text-xs font-bold uppercase tracking-wider text-violet-600 mr-1.5' }, 'Gym'), GYM[p.gym])) : null,
        (function(){ var mp = medPlan(d, props.ouraData, props.dayLogs); return h('div', { className:'flex items-start gap-3' },
          h('button', { type:'button', disabled: future, onClick:function(){ props.onToggleMed(k, mp.id); }, 'aria-pressed':mp.done, 'aria-label':'Bocka av meditation',
            className:'w-7 h-7 shrink-0 rounded-full border-2 grid place-items-center text-sm ' + (mp.done ? 'bg-teal-500 border-teal-500 text-white' : 'border-gray-300 text-transparent') + (future ? ' opacity-40 cursor-default' : '') }, '✓'),
          h('div', { className:'min-w-0' },
            h('span', { className:'text-xs font-bold uppercase tracking-wider text-teal-600 mr-1.5' }, 'Meditation'),
            h('a', { href:Y(mp.id), target:'_blank', rel:'noopener', className:'font-medium text-gray-800 hover:underline' }, MED[mp.id].n),
            h('p', { className:'text-xs text-gray-500' }, MED[mp.id].m + ' min · ' + mp.why))); })(),
        p.evening ? (function(){ var on = has(wk,k,p.evening.id) || has(wk,k,EVENING_ALT); return h('div', { className:'flex items-start gap-3' },
          h('button', { type:'button', disabled: future, onClick:function(){ props.onToggle(k, p.evening.id); }, 'aria-pressed':on, 'aria-label':'Bocka av kvällspass',
            className:'w-7 h-7 shrink-0 rounded-full border-2 grid place-items-center text-sm ' + (on ? 'bg-sky-600 border-sky-600 text-white' : 'border-gray-300 text-transparent') + (future ? ' opacity-40 cursor-default' : '') }, '✓'),
          h('div', { className:'min-w-0' },
            h('span', { className:'text-xs font-bold uppercase tracking-wider text-sky-700 mr-1.5' }, 'Kväll'),
            h('a', { href:Y(p.evening.id), target:'_blank', rel:'noopener', className:'font-medium text-gray-800 hover:underline' }, P[p.evening.id].n),
            h('p', { className:'text-xs text-gray-500' }, P[p.evening.id].m + ' min · frivilligt'))); })() : null,
        extra.length ? h('p', { className:'text-xs text-gray-500 pl-10' }, 'Även loggat: ' + extra.map(function(w){ return P[w.yoga].n + ' (' + w.duration + ' min)'; }).join(', ')) : null);
    });

    var stat = function(v, l){ return h('div', { className: card + ' p-4 min-w-0' }, h('p', { className:'text-3xl font-black text-gray-800' }, v), h('p', { className:'text-xs text-gray-500 mt-1' }, l)); };
    var pRow = function(lbl, it, warm){
      return h('div', { className:'flex items-center justify-between gap-3 flex-wrap py-3' },
        h('div', { className:'min-w-0' },
          h('p', { className:'text-xs font-bold uppercase tracking-wider ' + (warm ? 'text-orange-600' : 'text-gray-400') }, lbl),
          h('p', { className:'text-lg font-semibold text-gray-800' }, P[it.id].m + ' min ' + P[it.id].n),
          h('p', { className:'text-sm text-gray-500' }, it.why)),
        h('div', { className:'flex gap-2' }, btnPlay(Y(it.id), warm), btnDone(has(wk,today,it.id), function(){ props.onToggle(today, it.id); })));
    };
    var pt = asDone(plan(t, gp, wk, ctx), wk);

    // Mest körda pass. Kvällspassen står för sig, annars hade Legs up the wall alltid legat överst.
    var toppPass = function(){
      var GRA = '#6B665E', SVART = '#1F1D1A';
      var chipB = function(txt, on, onClick){ return h('button', { type:'button', onClick:onClick, 'aria-pressed':on, style:{ minHeight:'36px', padding:'0 14px', borderRadius:'999px', border:'1px solid ' + (on ? SVART : '#DDD5C7'), background:on ? SVART : '#FFF', color:on ? '#FFF' : SVART, fontSize:'13px', fontWeight:600, cursor:'pointer' } }, txt); };
      var fran = toppTid === '30' ? ymd(addDays(t, -29)) : '0', M = {}, kv = 0, tot = 0;
      wk.forEach(function(w){
        if (!w || w.type !== 'Yoga' || w.date < fran || w.date > today) return;
        if (isEve(w.yoga)) { kv++; return; }
        var id = w.yoga && P[w.yoga] ? w.yoga : null, k = id || 'x:' + (w.comment || 'Annan yoga');
        if (!M[k]) M[k] = { id:id, n:id ? P[id].n : (w.comment || 'Annan yoga'), antal:0, min:0, sist:'' };
        M[k].antal++; M[k].min += +w.duration || 0; if (w.date > M[k].sist) M[k].sist = w.date; tot++;
      });
      var L = Object.keys(M).map(function(k){ return M[k]; }).sort(function(a,b){ return b.antal - a.antal || (b.sist > a.sist ? 1 : -1); }), mx = L.length ? L[0].antal : 1, visa = toppAlla ? L : L.slice(0, 5);
      var nar = function(k){ var n = Math.round((new Date(today + 'T12:00:00') - new Date(k + 'T12:00:00')) / 864e5); return n === 0 ? 'i dag' : n === 1 ? 'i går' : n < 14 ? 'för ' + n + ' dagar sedan' : dm(new Date(k + 'T12:00:00')); };
      return h('section', { 'aria-label':'Mest körda pass', style:{ background:'#FFF', borderRadius:'20px', padding:'22px', boxShadow:'0 0 0 1px #ECE4D8' } },
        h('div', { style:{ display:'flex', flexWrap:'wrap', justifyContent:'space-between', alignItems:'center', gap:'12px', marginBottom:'16px' } },
          h('h2', { style:{ margin:0, fontSize:'18px', fontWeight:600, color:SVART } }, 'Mest körda pass'),
          h('div', { role:'group', 'aria-label':'Period', style:{ display:'flex', gap:'8px' } }, [['allt','Allt'],['30','30 dagar']].map(function(x){ return h(React.Fragment, { key:x[0] }, chipB(x[1], toppTid === x[0], function(){ setToppTid(x[0]); })); }))),
        !L.length ? h('p', { style:{ margin:0, fontSize:'14px', color:GRA } }, 'Inga yogapass bockade i perioden.') :
        h('ol', { style:{ listStyle:'none', margin:0, padding:0, display:'grid', gap:'14px' } }, visa.map(function(x, i){ return h('li', { key:x.id || x.n },
          h('div', { style:{ display:'flex', justifyContent:'space-between', alignItems:'baseline', gap:'12px' } },
            h('span', { style:{ fontSize:'15px', fontWeight:600, color:SVART, minWidth:0 } }, (i + 1) + '. ', x.id ? h('a', { href:Y(x.id), target:'_blank', rel:'noopener', style:{ color:'inherit', textDecoration:'none' } }, x.n) : x.n),
            h('span', { style:{ fontSize:'15px', fontWeight:600, color:SVART, whiteSpace:'nowrap' } }, x.antal + (x.antal === 1 ? ' gång' : ' gånger'))),
          h('div', { 'aria-hidden':true, style:{ height:'8px', borderRadius:'8px', background:'rgba(31,29,26,0.10)', margin:'7px 0 5px', overflow:'hidden' } }, h('div', { style:{ width:Math.max(4, x.antal / mx * 100) + '%', height:'100%', borderRadius:'8px', background:'#2A72DE' } })),
          h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, x.min + ' min totalt, senast ' + nar(x.sist))); })),
        h('div', { style:{ display:'flex', flexWrap:'wrap', justifyContent:'space-between', alignItems:'center', gap:'10px', marginTop:'16px' } },
          h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, tot + ' pass' + (kv ? ', plus ' + kv + ' kvällspass' : '')),
          L.length > 5 ? chipB(toppAlla ? 'Visa färre' : 'Visa alla ' + L.length, false, function(){ setToppAlla(!toppAlla); }) : null));
    };
    var TABS = [['vecka','Vecka'],['manad','Månad'],['mal','Mål'],['bibliotek','Bibliotek']];
    var Lh = level(t, wk);
    var tillBibliotek = function(){ setTab('bibliotek'); };
    return h('div', { style:{ display:'flex', flexDirection:'column', gap:'24px', maxWidth:'1080px', fontFamily:'Inter, system-ui, sans-serif', color:'#1F1D1A' } },
      h('header', null,
        h('p', { style:{ margin:0, fontSize:'13px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:'#6B665E' } }, 'Yogavecka ' + yogaWeek(t) + ' · Nivå ' + Lh.lvl + ' av 3'),
        h('h1', { style:{ margin:'6px 0 0', fontWeight:700, fontSize:'34px', lineHeight:1.1, letterSpacing:'-0.025em', color:'#1F1D1A' } }, 'Plan')),
      h('div', { role:'tablist', style:{ display:'flex', gap:'6px', flexWrap:'wrap' } }, TABS.map(function(x){ var on = tab === x[0];
        return h('button', { key:x[0], type:'button', role:'tab', 'aria-selected':on, onClick:function(){ setTab(x[0]); }, style:{ padding:'9px 16px', borderRadius:'999px', border:'none', background: on ? '#1F1D1A' : 'transparent', color: on ? '#FFF' : '#3D3A35', fontWeight:600, fontSize:'14px', cursor:'pointer' } }, x[1]); })),

      // ── Plan: veckan dag för dag (skiss "Plan") ──
      tab !== 'vecka' ? null : (function(){
        var GRA = '#6B665E', BLA = '#2B5C9E', SVART = '#1F1D1A', mon = addDays(mon0, offset*7);
        var nb = function(on, onClick, aria, size, future){ return h('button', { type:'button', disabled:future, onClick:onClick, 'aria-pressed':on, 'aria-label':aria,
          style:{ width:size+'px', height:size+'px', borderRadius:'50%', flexShrink:0, padding:0, cursor:future ? 'default' : 'pointer', opacity:future ? 0.4 : 1, display:'grid', placeItems:'center', fontSize:(size-12)+'px', color:'#FFF',
            border: on ? 'none' : '1.5px solid #B8B0A2', background: on ? BLA : '#FFF' } }, on ? '✓' : ''); };
        var pill = function(label, col, on, onClick, aria, future, extra){ return h('span', { style:{ display:'inline-flex', alignItems:'center', gap:'8px', padding:'6px 12px 6px 8px', borderRadius:'999px', border:'1px solid #E4DDD0', background:'#FFF', fontSize:'13px' } },
          nb(on, onClick, aria, 18, future), h('span', { style:{ fontWeight:600, color:col, textDecoration: on ? 'line-through' : 'none', opacity: on ? 0.7 : 1 } }, label), extra ? h('span', { style:{ color:GRA } }, extra) : null); };
        var chipB = function(txt, on, onClick){ return h('button', { type:'button', onClick:onClick, 'aria-pressed':on, style:{ padding:'5px 11px', borderRadius:'999px', border:'1px solid ' + (on ? SVART : '#DDD5C7'), background:on ? SVART : '#FFF', color:on ? '#FFF' : SVART, fontSize:'12px', fontWeight:500, cursor:'pointer' } }, txt); };
        var days = [0,1,2,3,4,5,6].map(function(i){
          var d = addDays(mon,i), p = asDone(plan(d, gp, wk, ctx), wk), k = p.key, future = k > today, isToday = k === today;
          var mp = medPlan(d, props.ouraData, props.dayLogs);
          var lg = (props.dayLogs && props.dayLogs[k]) || {};
          var morningDone = has(wk,k,p.morning.id);
          var eveOn = p.evening ? (has(wk,k,p.evening.id) || has(wk,k,EVENING_ALT)) : false;
          var planned = [p.morning.id, p.lunch && p.lunch.id, p.evening && p.evening.id].filter(Boolean);
          var extra = ylog.filter(function(w){ return w.date === k && planned.indexOf(w.yoga) < 0; });
          var yMinDag = (p.vila ? 0 : P[p.morning.id].m) + (p.lunch ? P[p.lunch.id].m : 0) + (p.evening ? P[p.evening.id].m : 0);
          var gd = gymDone(k, wk);
          var visaByt = props.onSwap && !morningDone && !future || (props.onSwap && future);
          var oppet = openSwap === k;
          return h('div', { key:k, style:{ display:'grid', gridTemplateColumns:'46px minmax(0,1fr)', gap:'12px', alignItems:'start', padding:'16px 10px', borderBottom: i < 6 ? '1px solid #EFEAE0' : 'none', background: isToday ? '#EEF3FA' : 'transparent', borderRadius: isToday ? '14px' : 0 } },
            h('div', null, h('p', { style:{ margin:0, fontWeight:700 } }, DN[i].slice(0,3)), h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, d.getDate() + '/' + (d.getMonth()+1)), isToday ? h('p', { style:{ margin:'6px 0 0', fontSize:'12px', fontWeight:600, color:BLA } }, 'I dag') : null),
            h('div', null,
              h('div', { style:{ display:'flex', justifyContent:'space-between', gap:'12px', alignItems:'flex-start' } },
                h('div', { style:{ minWidth:0 } },
                  h('p', { style:{ margin:0, fontWeight:600, fontSize:'15px' } }, h('a', { href:Y(p.morning.id), target:'_blank', rel:'noopener', style:{ color:SVART, textDecoration:'none', textDecorationLine: morningDone ? 'line-through' : 'none' } }, P[p.morning.id].n), h('span', { style:{ fontWeight:400, color:GRA } }, ' ' + P[p.morning.id].m + ' min')),
                  h('p', { style:{ margin:'2px 0 0', fontSize:'13px', color:GRA } }, p.morning.why),
                  (visaByt && !morningDone) ? h('div', { style:{ marginTop:'6px' } },
                    oppet ? h('div', { style:{ display:'flex', gap:'6px', flexWrap:'wrap', alignItems:'center' } },
                      h('span', { style:{ fontSize:'12px', color:GRA } }, 'Byt pass:'),
                      SWAPS.map(function(x){ var v = x[0], byNight = v === 'lugn' && p.auto, on = p.swap === v || byNight; return h('span', { key:v }, chipB(x[1], on, function(){ props.onSwap(k, on ? (byNight ? 'plan' : '') : v); })); }),
                      p.auto ? h('button', { type:'button', onClick:function(){ props.onSwap(k, 'plan'); }, style:{ border:'none', background:'none', color:BLA, fontWeight:600, fontSize:'12px', textDecoration:'underline', cursor:'pointer' } }, 'Kör planens pass ändå') : null,
                      h('button', { type:'button', onClick:function(){ setOtherDate(k > today ? today : k); setTab('bibliotek'); }, style:{ padding:'5px 11px', borderRadius:'999px', border:'1px solid #DDD5C7', background:'#FFF', fontSize:'12px', fontWeight:500, cursor:'pointer' } }, 'Välj ur biblioteket'))
                    : h('button', { type:'button', onClick:function(){ setOpenSwap(k); }, style:{ padding:0, border:'none', background:'none', fontWeight:600, fontSize:'12px', color:BLA, cursor:'pointer' } }, 'Byt pass')) : null),
                h('div', { style:{ display:'flex', gap:'10px', alignItems:'center' } },
                  h('span', { style:{ fontSize:'12px', color:GRA, whiteSpace:'nowrap' } }, 'Yoga ' + yMinDag + ' min'),
                  nb(morningDone, function(){ props.onToggle(k, p.morning.id); }, 'Bocka av ' + P[p.morning.id].n, 28, future))),
              h('div', { style:{ display:'flex', flexWrap:'wrap', gap:'8px', marginTop:'12px' } },
                pill('Meditation', '#2F8F83', !!mp.done, function(){ props.onToggleMed(k, mp.id); }, 'Bocka av meditation', future),
                p.lunch ? pill('Lunch', '#B5532A', has(wk,k,p.lunch.id), function(){ props.onToggle(k, p.lunch.id); }, 'Bocka av lunchpass', future) : null,
                p.evening ? pill('Legs up the wall', GRA, eveOn, function(){ props.onToggle(k, p.evening.id); }, 'Bocka av Legs up the wall', future) : null,
                pill('Läsa bok', '#7A5C9E', !!lg.bok, function(){ props.onToggleTag && props.onToggleTag(k, 'bok'); }, 'Bocka av läsa bok', future, '15 min'),
                pill('Dagbok', '#7A5C9E', !!lg.dagbok, function(){ props.onToggleTag && props.onToggleTag(k, 'dagbok'); }, 'Bocka av dagbok', future),
                p.gym ? pill('Gym', SVART, gd, function(){ props.onToggleGym(k, p.gym); }, 'Bocka av gympass', future, GYM[p.gym]) : h('button', { type:'button', onClick:function(){ cycleGym(k); }, style:{ padding:'6px 12px', borderRadius:'999px', border:'1px dashed #B8B0A2', background:'transparent', color:GRA, fontSize:'13px', fontWeight:500, cursor:'pointer' } }, '+ Gym')),
              (p.gym) ? h('button', { type:'button', onClick:function(){ cycleGym(k); }, style:{ marginTop:'6px', padding:0, border:'none', background:'none', fontSize:'12px', color:BLA, fontWeight:600, cursor:'pointer' } }, 'Byt gymtyp eller ta bort') : null,
              extra.length ? h('p', { style:{ margin:'8px 0 0', fontSize:'12px', color:GRA } }, 'Även loggat: ' + extra.map(function(w){ return P[w.yoga].n + ' (' + w.duration + ' min)'; }).join(', ')) : null));
        });
        var Lv = level(t, wk);
        var aside = h('div', { style:{ flex:'1 1 240px', minWidth:0, display:'flex', flexDirection:'column', gap:'16px' } },
          h('div', { style:{ background:'#FFF', borderRadius:'20px', padding:'20px', boxShadow:'0 0 0 1px #ECE4D8' } },
            h('p', { style:{ margin:0, fontSize:'12px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:GRA } }, 'Veckomål yoga'),
            h('p', { style:{ margin:'8px 0 0', fontSize:'28px', fontWeight:600 } }, wMin, h('span', { style:{ fontSize:'14px', fontWeight:500, color:GRA } }, ' av ' + WG + ' min')),
            h('div', { style:{ height:'8px', borderRadius:'999px', background:'#ECE6DA', marginTop:'10px', overflow:'hidden' } }, h('div', { style:{ width:Math.min(100, Math.round(wMin / WG * 100)) + '%', height:'100%', background:BLA } })),
            h('p', { style:{ margin:'10px 0 0', fontSize:'13px', color:GRA, lineHeight:1.45 } }, (props.yogaFast ? 'Fast mål.' : 'Målet följer planen, så det ändras när du byter pass.') + ' Legs up the wall räknas som yoga. ' + gymWeek + ' gympass hittills i veckan.'),
            props.onYogaFast ? h('button', { type:'button', onClick:function(){ props.onYogaFast(!props.yogaFast); }, style:{ marginTop:'8px', padding:0, border:'none', background:'none', color:BLA, fontWeight:600, fontSize:'13px', cursor:'pointer' } }, props.yogaFast ? 'Låt målet följa planen' : 'Använd fast mål, ' + WEEK_GOAL + ' min') : null),
          veckoLage === 'flytta' ? null : h('div', { style:{ background:'#FFF', borderRadius:'20px', padding:'20px', boxShadow:'0 0 0 1px #ECE4D8' } },
            h('p', { style:{ margin:0, fontSize:'12px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:GRA } }, 'Varje dag'),
            h('ul', { style:{ margin:'10px 0 0', padding:0, listStyle:'none', fontSize:'14px', lineHeight:1.8, color:'#3D3A35' } },
              h('li', null, 'Yoga på morgonen'), h('li', null, 'Meditation 11 min efter yogan'), h('li', null, 'Legs up the wall 10 min på kvällen'), h('li', null, 'Läsa bok 15 min'), h('li', null, 'Skriva dagbok'))),
          veckoLage === 'flytta' ? null : h('div', { style:{ background:'#FFF', borderRadius:'20px', padding:'20px', boxShadow:'0 0 0 1px #ECE4D8' } },
            h('p', { style:{ margin:0, fontSize:'12px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:GRA } }, 'Nivå'),
            h('p', { style:{ margin:'8px 0 0', fontSize:'28px', fontWeight:600 } }, Lv.lvl, h('span', { style:{ fontSize:'14px', fontWeight:500, color:GRA } }, ' av 3')),
            h('p', { style:{ margin:'6px 0 0', fontSize:'13px', color:GRA } }, 'Yogavecka ' + yogaWeek(t))));
        return h('div', { style:{ display:'flex', flexDirection:'column', gap:'20px' } },
          h('div', { style:{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', flexWrap:'wrap' } },
            h('p', { style:{ margin:0, fontSize:'13px', fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase', color:GRA } }, 'Vecka ' + isoWeek(mon) + ' · ' + dm(mon) + ' till ' + dm(addDays(mon,6))),
            h('div', { style:{ display:'flex', gap:'8px' } },
              h('button', { type:'button', onClick:function(){ setOffset(offset-1); }, 'aria-label':'Föregående vecka', style:{ width:'44px', height:'44px', borderRadius:'12px', border:'1px solid #DDD5C7', background:'#FFF', fontWeight:600, fontSize:'18px', cursor:'pointer' } }, '‹'),
              h('button', { type:'button', onClick:function(){ setOffset(offset+1); }, 'aria-label':'Nästa vecka', style:{ width:'44px', height:'44px', borderRadius:'12px', border:'1px solid #DDD5C7', background:'#FFF', fontWeight:600, fontSize:'18px', cursor:'pointer' } }, '›'),
              offset !== 0 ? h('button', { type:'button', onClick:function(){ setOffset(0); }, style:{ padding:'0 16px', height:'44px', borderRadius:'999px', border:'1px solid #DDD5C7', background:'#FFF', fontWeight:600, fontSize:'14px', cursor:'pointer', color:BLA } }, 'Till denna vecka') : null,
              h('button', { type:'button', onClick:function(){ setTab('bibliotek'); }, style:{ padding:'0 18px', height:'44px', borderRadius:'999px', border:'none', background:SVART, color:'#FFF', fontWeight:600, fontSize:'14px', cursor:'pointer' } }, '+ Lägg till pass'))),
          h('div', { role:'group', 'aria-label':'Visning', style:{ display:'flex', gap:'8px' } }, [['dagar','Dag för dag'],['flytta','Flytta pass']].map(function(x){ return h(React.Fragment, { key:x[0] }, chipB(x[1], veckoLage === x[0], function(){ setVeckoLage(x[0]); })); })),
          veckoLage === 'flytta' && window.Planera && props.onVecka ? h(window.Planera.Vecka, { key:ymd(mon), data:vecka(mon, props), spara:function(pass){ props.onVecka(mon, pass); }, onKlar:function(pass, k){ if (pass.t === 'gym') props.onToggleGym(k, pass.v); else props.onToggle(k, pass.v); }, lank:function(pass){ return pass.t === 'gym' ? null : Y(pass.v); }, golv:WEEK_GOAL }) : null,
          h('div', { style:{ display:'flex', flexWrap:'wrap', gap:'20px', alignItems:'flex-start' } },
            veckoLage === 'flytta' && window.Planera && props.onVecka ? null : h('div', { 'aria-label':'Veckan dag för dag', style:{ flex:'3 1 520px', minWidth:0, background:'#FFF', borderRadius:'20px', padding:'8px 12px', boxShadow:'0 0 0 1px #ECE4D8' } }, days),
            aside),
          h('p', { style:{ margin:0, fontSize:'13px', color:GRA } }, 'Gym ligger inlagt måndag och fredag, plus onsdag varannan vecka, tills du flyttar det. Loggar du styrketräning under Träning räknas den också som gym.'));
      })(),

      // månad
      tab !== 'manad' ? null : (function(){
        var base = new Date(t.getFullYear(), t.getMonth() + monthOff, 1);
        var first = monday(base), last = new Date(base.getFullYear(), base.getMonth() + 1, 0);
        var cells = [], d = first;
        while (d <= last || cells.length % 7) { cells.push(d); d = addDays(d, 1); }
        var mName = base.toLocaleDateString('sv-SE', { month:'long', year:'numeric' });
        var yMon = 0, gMon = 0, dMon = 0;
        var grid = cells.map(function(c){
          var k = ymd(c), inM = c.getMonth() === base.getMonth();
          var ym = ylog.filter(function(w){ return w.date === k; }).reduce(function(s,w){ return s + (w.duration||0); }, 0);
          var g = gymDone(k, wk);
          if (inM) { yMon += ym; if (g) gMon++; if (ym) dMon++; }
          return h('div', { key:k, style:{ minHeight:'72px', padding:'8px', borderRadius:'12px', background: k === today ? '#EEF3FA' : inM ? '#FFF' : 'transparent', boxShadow: inM ? '0 0 0 1px #ECE4D8' : 'none', opacity: inM ? 1 : 0.35 } },
            h('p', { style:{ margin:0, fontSize:'13px', fontWeight:600, color: k === today ? '#2B5C9E' : '#1F1D1A' } }, c.getDate()),
            ym ? h('p', { style:{ margin:'6px 0 0', fontSize:'12px', fontWeight:600, color:'#2B5C9E' } }, 'Yoga ' + ym) : null,
            g ? h('p', { style:{ margin:'2px 0 0', fontSize:'12px', fontWeight:600, color:'#1F1D1A' } }, 'Gym') : null);
        });
        return h('div', { style:{ background:'#FFF', borderRadius:'20px', padding:'20px', boxShadow:'0 0 0 1px #ECE4D8' } },
          h('div', { style:{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', marginBottom:'14px' } },
            h('p', { style:{ margin:0, fontWeight:700, fontSize:'18px', textTransform:'capitalize' } }, mName),
            h('div', { style:{ display:'flex', gap:'8px' } },
              h('button', { type:'button', onClick:function(){ setMonthOff(monthOff-1); }, 'aria-label':'Föregående månad', style:{ width:'40px', height:'40px', borderRadius:'12px', border:'1px solid #DDD5C7', background:'#FFF', fontSize:'18px', cursor:'pointer' } }, '‹'),
              h('button', { type:'button', onClick:function(){ setMonthOff(monthOff+1); }, 'aria-label':'Nästa månad', style:{ width:'40px', height:'40px', borderRadius:'12px', border:'1px solid #DDD5C7', background:'#FFF', fontSize:'18px', cursor:'pointer' } }, '›'))),
          h('div', { style:{ display:'grid', gridTemplateColumns:'repeat(7, minmax(0,1fr))', gap:'6px', marginBottom:'6px' } }, ['Mån','Tis','Ons','Tor','Fre','Lör','Sön'].map(function(n){ return h('p', { key:n, style:{ margin:0, fontSize:'12px', color:'#6B665E', textAlign:'center' } }, n); })),
          h('div', { style:{ display:'grid', gridTemplateColumns:'repeat(7, minmax(0,1fr))', gap:'6px' } }, grid),
          h('p', { style:{ margin:'14px 0 0', fontSize:'14px', color:'#3D3A35' } }, yMon + ' min yoga på ' + dMon + ' dagar · ' + gMon + ' gympass'));
      })(),

      // annat pass eller en tidigare dag
      tab !== 'bibliotek' ? null : toppPass(),
      tab !== 'bibliotek' ? null : h('div', { id:'yoga-bibliotek', className: card + ' p-5' },
        h('div', { className:'flex flex-wrap gap-2 items-center' },
          h('p', { className:'w-full text-xs font-bold uppercase tracking-wider text-gray-400' }, 'Annat pass eller en tidigare dag'),
          h('input', { type:'date', value:otherDate, max:today, onChange:function(e){ setOtherDate(e.target.value); }, className:'px-3 py-2 border rounded-lg text-sm outline-none' }),
          h('select', { value:otherId, onChange:function(e){ setOtherId(e.target.value); }, className:'flex-1 min-w-[180px] px-3 py-2 border rounded-lg text-sm outline-none bg-white' },
            LIB.map(function(g){ return h('optgroup', { key:g[0], label:g[0] }, g[1].map(function(id){ return h('option', { key:id, value:id }, P[id].m + ' min · ' + P[id].n); })); })),
          h('button', { type:'button', onClick:function(){
              var d = otherDate || today;
              if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today) { props.toast('Välj ett datum som inte ligger i framtiden', 'error'); return; }
              if (has(wk, d, otherId)) { props.toast('Det passet är redan loggat ' + (d === today ? 'i dag' : dm(parse(d))), 'error'); return; }
              props.onToggle(d, otherId);
            }, className:'px-4 py-2 rounded-full text-sm font-bold border-2 border-indigo-600 text-indigo-700 bg-white' }, 'Logga'))),

      // veckogenomgång
     tab !== 'mal' ? null :  (function(){
        var R = weekReview(props.ouraData, wk, props.dayLogs, gp, props.yogaFast);
        if (!R) return null;
        var W = R.W, dMin = W.min - R.P.min;
        var f = function(x, m){ return x == null ? '–' : x.toFixed(m.d).replace('.', ',') + m.u; };
        return h('div', { className: card + ' p-4' },
          h('div', { className:'flex items-baseline justify-between gap-2 flex-wrap' },
            h('h3', { className:'text-lg font-bold text-gray-800' }, 'Veckogenomgång'),
            h('p', { className:'text-xs text-gray-400' }, 'Vecka ' + isoWeek(R.mon) + (R.sunday ? ' · hittills' : '') + ' · ' + dm(R.mon) + ' till ' + dm(addDays(R.mon,6)))),
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mt-3 mb-1' }, 'Gjort'),
          h('p', { className:'text-sm text-gray-700' }, W.days + ' av 7 dagar med yoga, ' + W.min + ' min (mål ' + W.goal + ')' + (R.P.passes ? ', ' + (dMin >= 0 ? '+' : '') + dMin + ' min mot veckan före' : '') + '. Gym ' + W.gym + ', meditation ' + W.med + ' av 7, yogastyrka ' + W.styrka + '.'),
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mt-3 mb-1' }, 'Oura mot dina fyra veckor före'),
          h('div', { className:'grid grid-cols-2 sm:grid-cols-4 gap-2' }, R.met.map(function(x){
            var small = x.d == null || Math.abs(x.d) < (x.m.k === 'stress_high_min' ? 10 : x.m.k === 'sleep_score' ? 1 : 0.5);
            var good = x.d != null && (x.m.up ? x.d > 0 : x.d < 0);
            return h('div', { key:x.m.k, className:'rounded-lg bg-gray-50 px-3 py-2 min-w-0' },
              h('p', { className:'text-xs text-gray-500' }, x.m.l),
              h('p', { className:'text-base font-bold text-gray-800' }, f(x.now, x.m)),
              h('p', { className:'text-xs font-semibold ' + (small ? 'text-gray-400' : good ? 'text-emerald-600' : 'text-red-600') }, x.d == null ? 'för lite data' : (x.d > 0 ? '+' : '') + x.d.toFixed(x.m.d).replace('.', ',') + x.m.u));
          })),
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mt-3 mb-1' }, 'Justering nästa vecka'),
          h('p', { className:'text-sm rounded-lg px-3 py-2 bg-indigo-50 text-indigo-900' }, R.tip));
      })(),

      // insikter: slutsatser först, siffror i fyra rutor, detaljer bakom en knapp
     tab !== 'mal' ? null :  (function(){
        var I = insights(props.ouraData, wk, props.dayLogs);
        if (!I.total) return null;
        var f1 = function(x, dec){ return x == null ? '–' : x.toFixed(dec || 0).replace('.', ','); };
        var pct = Math.min(100, Math.round(wMin / WG * 100)), share = Math.round(I.done / I.total * 100);
        var g14tot = I.g14.flow + I.g14.stretch + I.g14.styrka;
        var typed = I.types.filter(function(r){ return r.n >= 5 && r.sleep != null; });
        var best = typed.slice().sort(function(a,b){ return b.sleep - a.sleep; }), M = I.med, E = I.eve;
        var medOk = M && M.withN >= 5 && M.withoutN >= 5, eveOk = E && E.withN >= 5 && E.withoutN >= 5;
        // Slutsatserna, i klartext. good = grön, warn = gul, info = grå.
        var top = [];
        top.push(share >= 90 ? ['good','Vanan sitter: yoga ' + I.done + ' av ' + I.total + ' dagar, ' + streak + ' dagar i rad just nu.']
          : share >= 70 ? ['info','Yoga ' + I.done + ' av ' + I.total + ' dagar. ' + (I.missed.length ? DN[I.missed[0].i] + ' är dagen du oftast missar.' : '')]
          : ['warn','Yoga ' + I.done + ' av ' + I.total + ' dagar. Kör hellre Kortare än att hoppa över.']);
        I.notes.forEach(function(n){ top.push([n[0] === 'ok' ? 'good' : n[0], n[1]]); });
        if (best.length >= 2) {
          var d = best[0].sleep - best[best.length-1].sleep;
          top.push(d >= 2 ? ['info','Du sover bäst natten efter ' + best[0].l.toLowerCase() + ': ' + f1(best[0].sleep) + ' mot ' + f1(best[best.length-1].sleep) + ' efter ' + best[best.length-1].l.toLowerCase() + '.' + (Math.min(best[0].n, best[best.length-1].n) < 14 ? ' Preliminärt.' : '')]
            : ['info','Ingen tydlig skillnad i sömn mellan passtyperna än.']);
        }
        if (eveOk) { var de = E.w.sleep - E.wo.sleep; top.push([de >= 2 ? 'good' : 'info', de >= 2 ? 'Kvällsyogan verkar hjälpa: sömn ' + f1(E.w.sleep) + ' mot ' + f1(E.wo.sleep) + ' utan.' : de <= -2 ? 'Kvällsyogan syns inte i sömnen än: ' + f1(E.w.sleep) + ' mot ' + f1(E.wo.sleep) + ' utan.' : 'Kvällsyogan gör ingen mätbar skillnad för sömnen än.']); }
        if (medOk) { var dm2 = M.withStress - M.withoutStress; if (Math.abs(dm2) >= 15) top.push([dm2 < 0 ? 'good' : 'info', 'Dagar med meditation har ' + f1(Math.abs(dm2)) + ' min ' + (dm2 < 0 ? 'mindre' : 'mer') + ' hög stress än dagar utan.']); }
        var dot = { good:'bg-emerald-500', warn:'bg-amber-500', info:'bg-gray-300' };
        var tile = function(lbl, big, small, extra){ return h('div', { className:'rounded-xl bg-gray-50 p-3 min-w-0' },
          h('p', { className:'text-[11px] font-bold uppercase tracking-wider text-gray-400' }, lbl),
          h('p', { className:'text-2xl font-black text-gray-800 leading-tight mt-0.5' }, big),
          h('p', { className:'text-xs text-gray-500' }, small), extra || null); };
        var bar = function(p100, cls){ return h('div', { className:'h-1.5 rounded-full bg-gray-200 overflow-hidden mt-2' }, h('div', { className:'h-full rounded-full ' + cls, style:{ width: Math.max(0, Math.min(100, p100)) + '%' } })); };
        var legend = function(cls, txt){ return h('span', { className:'inline-flex items-center gap-1 mr-3 whitespace-nowrap' }, h('span', { className:'w-2 h-2 rounded-full ' + cls }), txt); };
        // Sömn per passtyp som staplar. Skalan börjar på 60 så att skillnaderna syns.
        var sMin = 60, sMax = Math.max.apply(null, [90].concat(typed.map(function(r){ return r.sleep; })));
        var sub = function(txt){ return h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mt-4 mb-1' }, txt); };
        return h('div', { className: card + ' p-4' },
          h('h3', { className:'text-lg font-bold text-gray-800 mb-2' }, 'Insikter'),
          h('ul', { className:'space-y-1.5 mb-4' }, top.slice(0,5).map(function(x, i){
            return h('li', { key:i, className:'flex items-start gap-2.5 text-sm text-gray-800' },
              h('span', { className:'w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ' + dot[x[0]] }), h('span', null, x[1])); })),
          h('div', { className:'grid grid-cols-2 sm:grid-cols-4 gap-2' },
            tile('Dagar med yoga', share + ' %', I.done + ' av ' + I.total + ' sedan start'),
            tile('Svit', streak + ' d', 'längsta ' + I.longest + ' dagar'),
            tile('Veckan', wMin + ' min', 'mål ' + WG + ' min', bar(pct, pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500')),
            tile('Yogastyrka', I.g14.styrka + ' min', 'senaste 14 dagarna')),
          sub('Balans, senaste 14 dagarna'),
          g14tot ? h('div', { className:'flex h-3 rounded-full overflow-hidden bg-gray-100' },
            h('div', { className:'bg-indigo-500', style:{ width:(I.g14.flow / g14tot * 100) + '%' } }),
            h('div', { className:'bg-emerald-500', style:{ width:(I.g14.stretch / g14tot * 100) + '%' } }),
            h('div', { className:'bg-orange-500', style:{ width:(I.g14.styrka / g14tot * 100) + '%' } })) : null,
          h('p', { className:'text-xs text-gray-600 mt-1.5' }, legend('bg-indigo-500', 'Flöde ' + I.g14.flow + ' min'), legend('bg-emerald-500', 'Stretch ' + I.g14.stretch + ' min'), legend('bg-orange-500', 'Yogastyrka ' + I.g14.styrka + ' min')),
          sub('Sömnpoäng natten efter, per passtyp'),
          typed.length >= 2 ? h('div', { className:'space-y-1.5' }, I.types.map(function(r){
            var ok = r.n >= 5 && r.sleep != null, isBest = ok && best[0].k === r.k && best[0].sleep - best[best.length-1].sleep >= 2;
            return h('div', { key:r.k, className:'grid items-center gap-2 text-sm', style:{ gridTemplateColumns:'92px 1fr 34px' } },
              h('span', { className:'text-gray-700 truncate' }, r.l),
              h('div', { className:'h-3 rounded-full bg-gray-100 overflow-hidden' }, ok ? h('div', { className:'h-full rounded-full ' + (isBest ? 'bg-emerald-500' : 'bg-gray-400'), style:{ width: Math.max(4, (r.sleep - sMin) / (sMax - sMin) * 100) + '%' } }) : null),
              h('span', { className:'text-right font-semibold ' + (ok ? 'text-gray-800' : 'text-gray-400') }, ok ? f1(r.sleep) : '–'));
          })) : h('p', { className:'text-sm text-gray-500' }, 'Kommer när minst två passtyper har fem pass var med Oura-natt. Nu: ' + I.types.map(function(r){ return r.l.toLowerCase() + ' ' + r.n; }).join(', ') + '.'),
          h('details', { className:'mt-4 text-sm' },
            h('summary', { className:'cursor-pointer font-semibold text-indigo-700' }, 'Visa alla siffror'),
            sub('Per passtyp'),
            h('div', { className:'overflow-x-auto' }, h('table', { className:'w-full text-sm' },
              h('thead', null, h('tr', { className:'text-xs text-gray-400 text-left' },
                ['', 'Sömn natten efter', 'HRV natten efter', 'Hög stress samma dag', 'Säkerhet'].map(function(x, i){ return h('th', { key:i, className:'font-semibold py-1 pr-2' }, x); }))),
              h('tbody', null, I.types.map(function(r){
                var ok = r.n >= 5;
                return h('tr', { key:r.k, className:'border-t border-gray-100' },
                  h('td', { className:'py-1.5 pr-2 text-gray-700' }, r.l + ' (' + r.n + ')'),
                  h('td', { className:'py-1.5 pr-2 text-gray-800' }, ok ? f1(r.sleep) : '–'),
                  h('td', { className:'py-1.5 pr-2 text-gray-800' }, ok ? f1(r.hrv, 1) + ' ms' : '–'),
                  h('td', { className:'py-1.5 pr-2 text-gray-800' }, ok ? f1(r.stress) + ' min' : '–'),
                  h('td', { className:'py-1.5 text-xs text-gray-500' }, conf(r.n) || 'för få pass'));
              })))),
            h('p', { className:'text-xs text-gray-400 mt-1' }, 'Siffran inom parentes är antal pass. Stretch körs oftast dagen efter gym och flöde på gymdagar, så skillnaden kan komma från gymmet och inte från yogan.'),
            sub('Veckodagar'),
            h('p', { className:'text-gray-600' },
              I.missed.length ? 'Oftast missad dag: ' + DN[I.missed[0].i].toLowerCase() + ' (' + I.missed[0].miss + ' av ' + I.missed[0].n + '). ' : 'Ingen veckodag missad hittills. ',
              I.shortest ? 'Kortast pass i snitt på ' + DN[I.shortest.i].toLowerCase() + 'ar, ' + f1(I.shortest.avg) + ' min.' : ''),
            sub('Kvällsyogan'),
            !E ? h('p', { className:'text-gray-500' }, 'Inget kvällspass loggat än. Kör det minst fyra kvällar i veckan i två veckor, så jämförs natten efter med nätterna utan.')
              : !eveOk ? h('p', { className:'text-gray-500' }, 'Behöver minst fem nätter med och fem utan. Nu: ' + E.withN + ' med, ' + E.withoutN + ' utan.')
              : h('p', { className:'text-gray-700' }, 'Natten efter kvällsyoga: sömn ' + f1(E.w.sleep) + ', HRV ' + f1(E.w.hrv, 1) + ' ms, insomning ' + f1(E.w.lat) + ' min (' + E.withN + ' nätter). Utan: sömn ' + f1(E.wo.sleep) + ', HRV ' + f1(E.wo.hrv, 1) + ' ms, insomning ' + f1(E.wo.lat) + ' min (' + E.withoutN + ' nätter).' + (Math.min(E.withN, E.withoutN) < 14 ? ' Preliminärt.' : '')),
            sub('Meditationen'),
            medOk ? h('p', { className:'text-gray-700' }, 'Dagar med meditation: ' + f1(M.withStress) + ' min hög stress och sömn ' + f1(M.withSleep) + ' natten efter (' + M.withN + ' dagar). Utan: ' + f1(M.withoutStress) + ' min och sömn ' + f1(M.withoutSleep) + ' (' + M.withoutN + ' dagar).' + (Math.min(M.withN, M.withoutN) < 14 ? ' Preliminärt.' : ''))
              : h('p', { className:'text-gray-500' }, M ? 'Behöver minst fem dagar med och fem utan. Nu: ' + M.withN + ' med, ' + M.withoutN + ' utan.' : 'Ingen meditation loggad än.')));
      })(),

      // effekt
     tab !== 'mal' ? null :  (function(){
        var e = effect(props.ouraData, wk);
        if (!e.post.length || !e.pre.length) return null;
        var fmtV = function(x, m){ return x ? x.m.toFixed(m.d).replace('.', ',') + m.u : '–'; };
        var diff = function(a, b, m){
          if (!a || !b) return h('span', { className:'text-gray-400' }, '–');
          var dv = b.m - a.m, good = m.up ? dv > 0 : dv < 0, small = Math.abs(dv) < (m.k === 'stress_high_min' ? 10 : m.k === 'sleep_score' ? 1 : 0.5);
          return h('span', { className:'font-semibold ' + (small ? 'text-gray-500' : good ? 'text-emerald-600' : 'text-red-600') }, (dv > 0 ? '+' : '') + dv.toFixed(m.d).replace('.', ',') + m.u);
        };
        var table = function(lA, setA, lB, setB){
          return h('div', { className:'overflow-x-auto' }, h('table', { className:'w-full text-sm' },
            h('thead', null, h('tr', { className:'text-xs text-gray-400 text-left' },
              h('th', { className:'font-semibold py-1' }, ''), h('th', { className:'font-semibold py-1' }, lA + ' (' + setA.length + ')'), h('th', { className:'font-semibold py-1' }, lB + ' (' + setB.length + ')'), h('th', { className:'font-semibold py-1' }, 'Skillnad'))),
            h('tbody', null, METRICS.map(function(m){
              var a = e.row(setA, m.k), b = e.row(setB, m.k);
              return h('tr', { key:m.k, className:'border-t border-gray-100' },
                h('td', { className:'py-1.5 text-gray-700' }, m.l), h('td', { className:'py-1.5 text-gray-600' }, fmtV(a, m)), h('td', { className:'py-1.5 text-gray-800 font-medium' }, fmtV(b, m)), h('td', { className:'py-1.5' }, diff(a, b, m)));
            }))));
        };
        var enough = e.without.length >= 5 && e.after.length >= 5;
        return h('div', { className: card + ' p-4' },
          h('h3', { className:'text-lg font-bold text-gray-800' }, 'Vad yogan gör för dig'),
          h('p', { className:'text-xs text-gray-500 mb-3' }, 'Oura-värden. Siffran inom parentes är antal nätter.'),
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mb-1' }, 'Fyra veckor före start mot sedan start'),
          table('Före', e.pre, 'Sedan v45', e.post),
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mt-4 mb-1' }, 'Natten efter en yogadag mot natten efter en dag utan'),
          enough ? table('Utan yoga', e.without, 'Med yoga', e.after)
            : h('p', { className:'text-sm text-gray-500' }, 'Behöver minst fem nätter i varje grupp. Nu: ' + e.after.length + ' efter yogadagar, ' + e.without.length + ' utan. Kör du yoga nästan varje dag tar den här jämförelsen tid, och jämförelsen ovan säger mer.'),
          h('p', { className:'text-xs text-gray-400 mt-3' }, e.post.length < 21 ? 'Under tre veckor data sedan start, så siffrorna rör sig mycket. Titta på riktningen när det gått en månad. ' : '', 'Viktnedgång, säsong, sjukdom och jobbstress påverkar också, så det här visar samband, inte bevis.'));
      })(),

      // statistik
      tab !== 'mal' ? null : h('div', null,
        h('h3', { className:'text-lg font-bold text-gray-800 mb-3' }, 'Så går det'),
        h('div', { className:'grid grid-cols-3 gap-3 mb-3' },
          stat(streak, 'dagar i rad med yoga'),
          stat(wl.length, 'yogapass denna vecka · ' + wMin + ' min' + (gymWeek ? ' · ' + gymWeek + ' gym' : '')),
          stat(ylog.length, 'yogapass totalt · ' + (totM >= 120 ? (totM/60).toFixed(1).replace('.',',') + ' tim' : totM + ' min'))),
        h('div', { className: card + ' p-4 mb-3' },
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mb-3' }, 'Yogaminuter per vecka'),
          h('div', { className:'grid grid-cols-8 gap-2 items-end', style:{ height:'130px' } },
            weeks.map(function(x){ return h('div', { key:x.w, className:'flex flex-col items-center justify-end gap-1 h-full min-w-0' },
              h('span', { className:'text-[11px] font-semibold text-gray-700' }, x.min || ''),
              h('div', { className:'w-full rounded-t ' + (x.now ? 'bg-orange-500' : 'bg-indigo-500'), style:{ height: Math.max(2, Math.round(x.min/max*100)) + '%', maxWidth:'34px' } }),
              h('span', { className:'text-[11px] text-gray-400' }, 'v' + x.w)); }))),
        h('div', { className: card + ' p-4 mb-3' },
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mb-3' }, 'Fördelning'),
          h('div', { className:'space-y-2' }, CATS.map(function(c){
            var v = byC[c.k] || 0, pct = totM ? Math.round(v/totM*100) : 0;
            return h('div', { key:c.k, className:'grid items-center gap-3 text-sm', style:{ gridTemplateColumns:'100px 1fr 60px' } },
              h('span', { className:'text-gray-700' }, c.l),
              h('div', { className:'h-2 rounded-full bg-gray-100 overflow-hidden' }, h('div', { className:'h-full rounded-full ' + c.cls, style:{ width: pct + '%' } })),
              h('span', { className:'text-right text-gray-500' }, v + ' min'));
          }))),
        h('div', { className: card + ' p-4' },
          h('p', { className:'text-xs font-bold uppercase tracking-wider text-gray-400 mb-2' }, 'Senaste passen'),
          recent.length ? h('ul', { className:'divide-y divide-gray-100' }, recent.map(function(w){
            return h('li', { key:w.id, className:'flex items-center gap-3 py-2 text-sm' },
              h('span', { className:'text-gray-400 w-16 shrink-0' }, fmt(w.date)),
              h('span', { className:'flex-1 min-w-0 text-gray-800' }, P[w.yoga].n),
              h('span', { className:'text-gray-500' }, w.duration + ' min'),
              h('button', { type:'button', onClick:function(){ props.onDelete(w.id); }, 'aria-label':'Ta bort', className:'text-gray-300 hover:text-red-500 text-lg px-1' }, '✕'));
          })) : h('p', { className:'text-sm text-gray-500' }, 'Inga yogapass loggade än. Tryck ✓ Klart på dagens pass.'))),

      // regler
      tab !== 'bibliotek' ? null : h('div', null,
        h('h3', { className:'text-lg font-bold text-gray-800 mb-3' }, 'Så anpassar sig planen'),
        h('div', { className:'grid sm:grid-cols-2 xl:grid-cols-4 gap-3' },
          [['Gymdag','25 min Morning Flow, rörlighet som förbereder kroppen. Ingen yogastyrka samma dag.'],
           ['Dagen efter gym','30 min stretch, och höftflödet Yoga Pilates Flow på torsdagar. Efter överkropp höfter och ben, så att axeln får vila.'],
           ['Yogastyrka','Pilates Yoga på onsdag de veckor du inte gymmar då, och Strong Yoga varannan söndag.'],
           ['Helg','Högst 20 min. Lördag ett mjukt flöde, söndag stretch eller Strong Yoga varannan vecka.'],
           ['Efter en dålig natt','Ligger sömnen eller dagsformen i Oura minst 8 poäng under ditt 30-dagarssnitt föreslås ett lugnare pass. Kräver att nattens data hunnit synkas, annars använder du knappen Lugnare.'],,
           ['Byt pass själv','Lugnare, Kortare och Tuffare under dagens pass byter direkt. Tryck på samma knapp igen för att gå tillbaka.'],
           ['Tisdag','Yoga pilates varje tisdag från 15/12, Pilates Yoga Workout och Stretch & Strengthen varannan vecka. Onsdagar utan gym blir då stretch, och från nivå 2 Power Yoga varannan vecka.'],
           ['Kväll','Frivilligt: 10 min Legs up the wall, eller Nicoles Stretch & Cool Down när kroppen är stel. Påverkar inte morgonpasset eller nivåerna, och jämförs mot Oura under Insikter.'],
           ['Progression','Nivå 2 från yogavecka 8: Power Yoga varvas in på styrkedagen och torsdagen blir 35 min vinyasa de veckor du inte gymmat dagen före. Nivå 3 från vecka 12: längre flöden på torsdagar, Strong Yoga varje söndag och 30 min flöde på måndagens gymdag. Steget tas bara om du kört yoga minst 10 av de senaste 14 dagarna.']
          ].map(function(r){ return h('div', { key:r[0], className: card + ' p-4' }, h('p', { className:'font-semibold text-gray-800 mb-1' }, r[0]), h('p', { className:'text-sm text-gray-500' }, r[1])); }))),

      // bibliotek
      tab !== 'bibliotek' ? null : h('div', null,
        h('h3', { className:'text-lg font-bold text-gray-800 mb-3' }, 'Alla pass'),
        h('div', { className: card + ' p-4 space-y-4' }, LIB.map(function(g){
          return h('div', { key:g[0] },
            h('p', { className:'text-sm font-semibold text-gray-700 mb-1' }, g[0]),
            h('ul', { className:'divide-y divide-gray-100' }, g[1].map(function(id){
              return h('li', { key:id, className:'flex justify-between gap-3 py-1.5 text-sm' },
                h('a', { href:Y(id), target:'_blank', rel:'noopener', className:'text-gray-800 hover:underline' }, P[id].n),
                h('span', { className:'text-gray-400 whitespace-nowrap' }, P[id].m + ' min'));
            })));
        }))),

      // meditation
      tab !== 'bibliotek' ? null : h('div', null,
        h('h3', { className:'text-lg font-bold text-gray-800 mb-1' }, 'Meditation'),
        (function(){ var n7 = 0; for (var i = 0; i < 7; i++) { var dd = ymd(addDays(t, -i)); if (props.dayLogs && props.dayLogs[dd] && props.dayLogs[dd].med) n7++; }
          return h('p', { className:'text-sm text-gray-500 mb-3' }, n7 + ' av de senaste 7 dagarna. Samma meditation varje dag: Most Incredible Day. Vill du köra något annat en dag finns resten i biblioteket nedan.'); })(),
        h('div', { className: card + ' p-4 space-y-4' }, MED_LIB.map(function(g){
          return h('div', { key:g[0] },
            h('p', { className:'text-sm font-semibold text-gray-700 mb-1' }, g[0]),
            h('ul', { className:'divide-y divide-gray-100' }, g[1].map(function(id){
              var on = props.dayLogs && props.dayLogs[today] && props.dayLogs[today].med === id;
              return h('li', { key:id, className:'flex items-center justify-between gap-3 py-1.5 text-sm' },
                h('a', { href:Y(id), target:'_blank', rel:'noopener', className:'text-gray-800 hover:underline min-w-0' }, MED[id].n),
                h('span', { className:'flex items-center gap-2' },
                  h('span', { className:'text-gray-400 whitespace-nowrap' }, MED[id].m + ' min'),
                  h('button', { type:'button', onClick:function(){ props.onToggleMed(today, id); }, 'aria-pressed':on,
                    className:'px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ' + (on ? 'bg-teal-50 border-teal-500 text-teal-700' : 'border-gray-200 text-gray-600 hover:border-teal-400') }, on ? '✓ Körd i dag' : 'Körde i dag')));
            })));
        }))),

      // import
      tab !== 'bibliotek' ? null : h('details', { className: card + ' p-4 text-sm' },
        h('summary', { className:'cursor-pointer font-semibold text-gray-700' }, 'Importera historik från yogaveckan.vercel.app'),
        h('p', { className:'text-gray-500 mt-2' }, 'Öppna den gamla yogasidan där du loggade, tryck Säkerhetskopia → Kopiera och klistra in här. Pass som redan finns hoppas över.'),
        h('textarea', { value:imp, onChange:function(e){ setImp(e.target.value); }, rows:4, className:'w-full mt-2 px-3 py-2 border rounded-lg font-mono text-xs outline-none' }),
        h('button', { type:'button', onClick:function(){
            try { var r = fromYogaveckan(imp, wk); props.onImport(r); setImp(''); }
            catch(e){ props.toast('Texten gick inte att läsa. Klistra in exakt det du kopierade.', 'error'); }
          }, className:'mt-2 px-4 py-2 rounded-full text-sm font-bold bg-indigo-600 text-white' }, 'Läs in'))
    );
  }

  // ── Flöde till hemskärmswidgeten (Scriptable) ──
  // Appen skriver widget.json till repot. Bara planen och vad som är avbockat, inga hälsosiffror
  // (de läser widgeten direkt ur oura-data.json).
  var widgetFeed = function(gymPlan, workouts, oura, dayLogs){
    var t = todayD(), days = [];
    for (var i = 0; i < 7; i++) {
      var d = addDays(t, i), p = asDone(plan(d, gymPlan, workouts, { oura:oura, dayLogs:dayLogs }), workouts), k = p.key;
      var m = P[p.morning.id], mp = medPlan(d, oura, dayLogs);
      days.push({
        date:k, dow:DN[p.dow], gym: p.gym ? GYM[p.gym] : null, gymDone: gymDone(k, workouts),
        morning:{ n:m.n, m:m.m, why:p.morning.why, url:Y(p.morning.id), done:has(workouts, k, p.morning.id) },
        evening: p.evening ? { n:P[p.evening.id].n, m:P[p.evening.id].m, done:has(workouts, k, EVENING) || has(workouts, k, EVENING_ALT) } : null,
        med:{ n:MED[mp.id].n, done:mp.done }
      });
    }
    // Samma svit som i appen: Legs up the wall räcker för att hålla den vid liv.
    var yd = {}; yogaOf(workouts).forEach(function(w){ yd[w.date] = 1; });
    var streak = 0, c = yd[ymd(t)] ? t : addDays(t,-1);
    while (yd[ymd(c)]) { streak++; c = addDays(c,-1); }
    var lv = level(t, workouts);
    return { v:1, generated:new Date().toISOString(), yogaWeek:lv.wk, level:lv.lvl, streak:streak, days:days };
  };

  // En dags delar för startsidans kort och veckorutnätet. bonus = valfritt, räknas inte i ringen.
  var dag = function(d, props){
    var wk = props.workouts || [], dl = props.dayLogs || {}, k = ymd(d), lg = dl[k] || {};
    var p = asDone(plan(d, props.gymPlan, wk, { oura: props.ouraData, dayLogs: dl }), wk), mp = medPlan(d, props.ouraData, dl), ut = [], bonus = [];
    if (!p.vila) ut.push({ id:'yoga', namn:P[p.morning.id].n, lbl:P[p.morning.id].m + ' min yoga', kort:P[p.morning.id].m + ' min', href:Y(p.morning.id), klar:has(wk,k,p.morning.id), toggle:function(){ props.onToggle(k, p.morning.id); } });
    ut.push({ id:'med', namn:MED[mp.id].n, lbl:MED[mp.id].m + ' min meditation', kort:MED[mp.id].m + ' min', href:Y(mp.id), klar:!!mp.done, toggle:function(){ props.onToggleMed(k, mp.id); } });
    if (p.lunch) ut.push({ id:'lunch', namn:P[p.lunch.id].n, lbl:P[p.lunch.id].m + ' min, lunch', kort:P[p.lunch.id].m + ' min', href:Y(p.lunch.id), klar:has(wk,k,p.lunch.id), toggle:function(){ props.onToggle(k, p.lunch.id); } });
    var gd = !!gymDone(k, wk);
    if (p.gym || gd) ut.push({ id:'gym', namn:'Gym, ' + (GYM[p.gym] || 'styrka').toLowerCase(), lbl:'Gym', kort:'30 min', klar:gd, toggle:function(){ props.onToggleGym(k, p.gym || 'hel'); } });
    ut.push({ id:'bok', namn:'Läsa bok', lbl:'15 min', kort:'15 min', klar:!!lg.bok, toggle:function(){ props.onToggleTag(k, 'bok'); } });
    ut.push({ id:'dagbok', namn:'Skriva dagbok', lbl:'I boken', kort:'', klar:!!lg.dagbok, toggle:function(){ props.onToggleTag(k, 'dagbok'); } });
    (props.vanor || []).forEach(function(v){ if (!v.fran || k >= v.fran) ut.push({ id:'v_' + v.id, namn:v.namn, lbl:'Vana', kort:'', egen:v.id, klar:!!lg['v_' + v.id], toggle:function(){ props.onToggleTag(k, 'v_' + v.id); } }); });
    var ek = has(wk,k,EVENING) || has(wk,k,EVENING_ALT);
    if (p.evening || ek) { var eid = has(wk,k,EVENING_ALT) ? EVENING_ALT : has(wk,k,EVENING) ? EVENING : p.evening.id; bonus.push({ id:'kvall', namn:P[eid].n, lbl:'Kväll', kort:'valfritt', href:Y(eid), klar:ek, toggle:function(){ props.onToggle(k, eid); } }); }
    var gjort = yogaOf(wk).some(function(w){ return w.date === k && !isEve(w.yoga); });
    return { datum:k, delar:ut, bonus:bonus, byt: gjort || p.vila || !props.onSwap ? null : { auto:!!p.auto, val:SWAPS.map(function(x){ var natt = x[0] === 'lugn' && p.auto, on = p.swap === x[0] || natt; return { id:x[0], namn:x[1], on:!!on, valj:function(){ props.onSwap(k, on ? (natt ? 'plan' : '') : x[0]); } }; }) } };
  };

  // Veckan som flyttbara pass. d = 0 till 6, eller -1 = hoppas över. last = går inte att flytta (gjort eller passerat).
  var vecka = function(mon, props){
    var wk = props.workouts || [], gp = props.gymPlan || {}, ctx = { oura:props.ouraData, dayLogs:props.dayLogs }, today = ymd(todayD()), ut = [], std = 0, har = 0;
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i), k = ymd(d), p = asDone(plan(d, gp, wk, ctx), wk), forbi = k < today, id = p.auto ? p.base : p.morning.id, yk = has(wk, k, p.morning.id), gk = !!gymDone(k, wk), ek = has(wk,k,EVENING) || has(wk,k,EVENING_ALT);
      ut.push({ id:'y' + i, t:'yoga', v:id, n:P[id].n.split(',')[0], m:P[id].m, d:p.vila ? -1 : i, klar:yk, last:forbi || yk });
      if (defaultGym(k)) std++;
      if (p.gym) { har++; ut.push({ id:'g' + i, t:'gym', v:p.gym, n:'Gym, ' + (GYM[p.gym] || 'styrka').toLowerCase(), m:30, d:i, klar:gk, last:forbi || gk }); }
      ut.push({ id:'k' + i, t:'kvall', v:EVENING, n:P[EVENING].n, m:P[EVENING].m, d:p.evening || ek ? i : -1, klar:ek, last:forbi || ek });
    }
    for (var j = har; j < std; j++) ut.push({ id:'gx' + j, t:'gym', v:'hel', n:'Gym, helkropp', m:30, d:-1, klar:false, last:false });
    return { pass:ut, vecka:isoWeek(mon), dagar:[0,1,2,3,4,5,6].map(function(i){ var d = addDays(mon, i); return { namn:DN[i], datum:dm(d), key:ymd(d), idag:ymd(d) === today, forbi:ymd(d) < today }; }) };
  };
  // Räknar ut vad som ska sparas när passen ligger som i `pass`. Låser yogan på de dagar där planen annars
  // hade bytt pass av sig själv (planen anpassar yogan efter gymdagarna), så att bara det du flyttat ändras.
  var sparaVecka = function(mon, pass, props){
    var wk = props.workouts || [], gp = Object.assign({}, props.gymPlan || {}), dl = props.dayLogs || {}, today = ymd(todayD()), logg = {}, gymAndrat = false, i, d, k;
    var pa = function(t, i){ return pass.find(function(x){ return x.t === t && x.d === i; }); };
    for (i = 0; i < 7; i++) { k = ymd(addDays(mon, i)); if (k < today || gymDone(k, wk)) continue; var g = pa('gym', i), typ = g ? g.v : null; if (typ !== plannedGym(k, gp)) { gp[k] = { t:typ, u:Date.now() }; gymAndrat = true; } }
    for (i = 0; i < 7; i++) {
      d = addDays(mon, i); k = ymd(d); if (k < today) continue;
      var nu = plan(d, gp, wk, { oura:props.ouraData, dayLogs:dl }), rad = {}, y = pa('yoga', i), kv = pa('kvall', i), lg = dl[k] || {};
      if (!yogaOf(wk).some(function(w){ return w.date === k && !isEve(w.yoga); })) {
        if (!y) { if (!nu.vila) rad.yplan = 'vila'; }
        else if (nu.vila || (nu.auto ? nu.base : nu.morning.id) !== y.v) {
          var ren = {}; ren[k] = Object.assign({}, lg, { yplan:'', yswap:'' });
          rad.yplan = plan(d, gp, wk, { dayLogs:ren }).base === y.v ? '' : y.v; if (lg.yswap) rad.yswap = '';
        }
      }
      if (!!kv === (lg.kplan === 'av')) rad.kplan = kv ? '' : 'av';
      if (Object.keys(rad).length) logg[k] = rad;
    }
    return { gymPlan:gymAndrat ? gp : null, logg:logg };
  };

  window.Yoga = { vecka: vecka, sparaVecka: sparaVecka, dag: dag, planSumma: planSumma, weekGoal: weekGoal, View: View, Today: Today, plan: plan, insights: insights, weekReview: weekReview, level: level, medPlan: medPlan, MED: MED, P: P, GYM: GYM, makeYoga: makeYoga, fromYogaveckan: fromYogaveckan, ymd: ymd, widgetFeed: widgetFeed };
})();
