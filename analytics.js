// analytics.js — Analysmotorer: rena funktioner utan React/DOM-beroenden.
// Alla tar sina databeroenden som explicita argument (deterministiska; slumpen
// i Monte Carlo seedas med mulberry32). Laddas via <script> FÖRE huvudscriptet.
// Exponeras som window.Analytics.
(function () {
  'use strict';
  var A = {};
  A.calcPearson = function(pairs) {
    var n = pairs.length; if (n < 3) return null;
    var sx=0,sy=0,sxy=0,sxx=0,syy=0;
    pairs.forEach(function(p){sx+=p[0];sy+=p[1];sxy+=p[0]*p[1];sxx+=p[0]*p[0];syy+=p[1]*p[1];});
    var den = Math.sqrt((n*sxx-sx*sx)*(n*syy-sy*sy));
    return den===0 ? null : (n*sxy-sx*sy)/den;
  };
  A.mulberry32 = function(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
  A.bodyFatPct = function(waist, neck, heightCm) {
    if (!waist || !neck || !heightCm || waist <= neck) return null;
    var v = 495 / (1.0324 - 0.19077*Math.log10(waist - neck) + 0.15456*Math.log10(heightCm)) - 450;
    return (v > 2 && v < 60) ? Math.round(v*10)/10 : null;
  };
  A.parseNekoText = function(text) {
    var t = text.replace(/\[|\]|\(https?:[^)]*\)/g, ' ').replace(/\s+/g, ' ').toLowerCase();
    var out = {};
    var mn = { januari:1, februari:2, mars:3, april:4, maj:5, juni:6, juli:7, augusti:8, september:9, oktober:10, november:11, december:12 };
    var dm = t.match(/(\d{1,2}) (januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december) (\d{4})/);
    if (dm) out.date = dm[3] + '-' + String(mn[dm[2]]).padStart(2,'0') + '-' + String(parseInt(dm[1])).padStart(2,'0');
    var grab = function(labelRe) {
      var m = t.match(new RegExp(labelRe + '[^0-9]{0,60}(-?\\d+(?:[.,]\\d+)?)', 'i'));
      return m ? m[1].replace(',', '.') : null;
    };
    var bp = t.match(/blodtryck[^0-9]{0,60}(\d{2,3})[^0-9]{0,20}\/\s*(\d{2,3})/);
    if (bp) { out.sys = bp[1]; out.dia = bp[2]; }
    var map = [
      ['hjärtålder', 'heartage'], ['ankeltryck', 'ankle'], ['\\babi\\b', 'abi'], ['syremättnad', 'spo2'],
      ['\\bpuls\\b', 'pulse'], ['överledningstid', 'ekg_pr'], ['kammaraktiveringstid', 'ekg_qrs'], ['återhämtningstid', 'ekg_qtc'],
      ['totalt kolesterol', 'totchol'], ['\\bhdl\\b', 'hdl'], ['non-hdl', 'nonhdl'], ['\\bldl\\b', 'ldl'], ['triglycerider', 'tg'],
      ['hba1c', 'hba1c'], ['glukos', 'glucose'], ['hs-?crp', 'crp'],
      ['vita blodkroppar', 'lpk'], ['neutrofiler', 'neutro'], ['lymfocyter', 'lymf'], ['hemoglobin', 'hb'],
      ['ögontryck', 'eye'], ['\\bvikt\\b', 'weight'], ['midjemått', 'waist'], ['greppstyrka', 'grip']
    ];
    map.forEach(function(m) { var v = grab(m[0]); if (v != null) out[m[1]] = v; });
    return out;
  };
  A.getCalories = function(type, duration, weight) {
    weight = weight || 80;
    const mets = { 'Styrketräning':5,'Löpning':9,'Promenad':3.5,'Cykling':7,'Simning':7,'Yoga':2.5,'Pilates':3,'Fotboll':7,'Tennis':7,'Golf':4,'Skidåkning':7,'Innebandy':8,'Dans':5,'Boxning':9,'Klättring':8,'Crossfit':10,'Spinning':8,'Gruppträning':6,'Baseboll':4,'Annat':5 };
    return Math.round((mets[type] || 5) * weight * (duration / 60));
  };
  A.getWeekNumber = function(date) {
    const d = new Date(date);
    const diff = d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    monday.setHours(0,0,0,0);
    return monday.toISOString().split('T')[0];
  };
  A.getISOWeekNumber = function(date) {
    const d = new Date(date);
    d.setHours(0,0,0,0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return 'V' + Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  };
  A.getBMI = function(weight, height) {
    if (!height || !weight) return null;
    const hm = height / 100;
    return parseFloat((weight / (hm * hm)).toFixed(1));
  };
  A.getBMICategory = function(bmi) {
    if (bmi < 18.5) return { label: 'Undervikt',  color: 'text-blue-600' };
    if (bmi < 25)   return { label: 'Normalvikt', color: 'text-green-600' };
    if (bmi < 30)   return { label: 'Övervikt',   color: 'text-yellow-600' };
    return             { label: 'Fetma',       color: 'text-red-600' };
  };
  A.getStreak = function(entries) {
    if (entries.length === 0) return 0;
    const sorted = entries.slice().sort(function(a,b) { return new Date(b.date) - new Date(a.date); });
    const todayD  = new Date(); todayD.setHours(0,0,0,0);
    const latestD = new Date(sorted[0].date); latestD.setHours(0,0,0,0);
    if ((todayD - latestD) / 86400000 > 1) return 0;
    let streak = 1;
    let prev = new Date(sorted[0].date); prev.setHours(0,0,0,0);
    for (let i = 1; i < sorted.length; i++) {
      const d = new Date(sorted[i].date); d.setHours(0,0,0,0);
      if ((prev - d) / 86400000 === 1) { streak++; prev = d; } else break;
    }
    return streak;
  };
  A.getWeeklyStats = function(entries, workouts) {
    if (entries.length === 0) return [];
    const sorted = entries.slice().sort(function(a,b) { return new Date(a.date) - new Date(b.date); });
    const weekMap = {};
    sorted.forEach(function(entry) {
      const ws = A.getWeekNumber(entry.date);
      if (!weekMap[ws]) weekMap[ws] = { weekStart: ws, weights: [], steps: [] };
      weekMap[ws].weights.push(entry.weight);
      if (entry.steps) weekMap[ws].steps.push(entry.steps);
    });
    const weeks = Object.values(weekMap).map(function(week) {
      const avgWeight = week.weights.reduce(function(a,b){return a+b;},0) / week.weights.length;
      const avgSteps  = week.steps.length ? Math.round(week.steps.reduce(function(a,b){return a+b;},0) / week.steps.length) : 0;
      const weekWorkouts = workouts.filter(function(w) { return A.getWeekNumber(w.date) === week.weekStart; });
      return {
        weekStart: week.weekStart, weekNumber: A.getISOWeekNumber(week.weekStart),
        avgWeight: parseFloat(avgWeight.toFixed(1)),
        avgSteps: avgSteps,
        workoutCount: weekWorkouts.length,
        totalMinutes: weekWorkouts.reduce(function(s,w){return s+w.duration;},0),
        change: 0,
      };
    });
    for (let i = 1; i < weeks.length; i++) {
      weeks[i].change = parseFloat((weeks[i].avgWeight - weeks[i-1].avgWeight).toFixed(2));
    }
    return weeks.sort(function(a,b) { return new Date(b.weekStart) - new Date(a.weekStart); });
  };
  A.getCurrentWeekStats = function(entries, workouts) {
    const ws = A.getWeeklyStats(entries, workouts);
    if (!ws.length) return null;
    return { thisWeek: ws[0], lastWeek: ws[1] || null };
  };
  A.getYearlyProgress = function(workouts, yearlyGoal) {
    const yr = new Date().getFullYear();
    const yearWorkouts = workouts.filter(function(w) { return new Date(w.date).getFullYear() === yr; });
    const totalSessions = yearWorkouts.length;
    const totalMinutes  = yearWorkouts.reduce(function(s,w){return s+w.duration;},0);
    const weeksElapsed  = Math.floor((new Date() - new Date(yr, 0, 1)) / (7*24*60*60*1000)) + 1;
    const expectedSessions = Math.round((yearlyGoal.sessions / 52) * weeksElapsed);
    const expectedMinutes  = Math.round((yearlyGoal.minutes  / 52) * weeksElapsed);
    return {
      totalSessions: totalSessions, totalMinutes: totalMinutes,
      goalSessions: yearlyGoal.sessions, goalMinutes: yearlyGoal.minutes,
      sessionsProgress: Math.min(totalSessions / yearlyGoal.sessions * 100, 100).toFixed(1),
      minutesProgress:  Math.min(totalMinutes  / yearlyGoal.minutes  * 100, 100).toFixed(1),
      onTrackSessions: totalSessions >= expectedSessions,
      onTrackMinutes:  totalMinutes  >= expectedMinutes,
      aheadSessions: totalSessions - expectedSessions,
      aheadMinutes:  totalMinutes  - expectedMinutes,
    };
  };
  A.getStats = function(entries, goalWeight, height) {
    if (entries.length === 0) return null;
    const sorted    = entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    const latest    = sorted[sorted.length - 1];
    const previous  = sorted[sorted.length - 2];
    const diff      = previous ? (latest.weight - previous.weight).toFixed(1) : 0;
    const toGoal    = (latest.weight - goalWeight).toFixed(1);
    const totalLoss = (sorted[0].weight - latest.weight).toFixed(1);
    const recentSteps = sorted.slice(-7).filter(function(e){return e.steps;}).map(function(e){return e.steps;});
    const avgSteps  = recentSteps.length ? Math.round(recentSteps.reduce(function(a,b){return a+b;},0) / recentSteps.length) : 0;
    const bmi    = A.getBMI(latest.weight, height);
    const bmiCat = bmi ? A.getBMICategory(bmi) : null;
    return { latest: latest, diff: diff, toGoal: toGoal, totalLoss: totalLoss, avgSteps: avgSteps, bmi: bmi, bmiCat: bmiCat, streak: A.getStreak(entries) };
  };
  A.getPrediction = function(entries, goalWeight) {
    if (entries.length < 7) return null;
    const sorted = entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    const recent = sorted.slice(-30);
    if (recent.length < 5) return null;
    var n = recent.length, sumX=0, sumY=0, sumXY=0, sumX2=0;
    var t0 = new Date(recent[0].date).getTime();
    recent.forEach(function(e) {
      var x = (new Date(e.date).getTime()-t0)/86400000, y = e.weight;
      sumX+=x; sumY+=y; sumXY+=x*y; sumX2+=x*x;
    });
    var slope = (n*sumXY - sumX*sumY) / (n*sumX2 - sumX*sumX);
    var intercept = (sumY - slope*sumX) / n;
    if (slope >= 0) return { gaining: true, kgPerWeek: parseFloat((slope*7).toFixed(2)) };
    var currentX = (new Date(recent[recent.length-1].date).getTime()-t0)/86400000;
    var daysToGoal = (goalWeight - intercept)/slope - currentX;
    if (daysToGoal < 0 || daysToGoal > 365*3) return null;
    return { weeksToGoal: Math.round(daysToGoal/7), kgPerWeek: parseFloat(Math.abs(slope*7).toFixed(2)), gaining: false };
  };
  A.getMonthlySummary = function(entries, workouts) {
    var now = new Date();
    var pad = function(n){ return String(n).padStart(2,'0'); };
    var tryMonth = function(yr, mo) { return yr + '-' + pad(mo+1); };
    var monthStr = tryMonth(now.getFullYear(), now.getMonth());
    var mEntries = entries.filter(function(e){ return e.date.startsWith(monthStr); });
    if (mEntries.length < 2) {
      var prev = new Date(now.getFullYear(), now.getMonth()-1, 1);
      monthStr = tryMonth(prev.getFullYear(), prev.getMonth());
      mEntries = entries.filter(function(e){ return e.date.startsWith(monthStr); });
    }
    if (mEntries.length === 0) return null;
    var mWorkouts = workouts.filter(function(w){ return w.date.startsWith(monthStr); });
    var sorted = mEntries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    var weightChange = sorted.length>1 ? parseFloat((sorted[sorted.length-1].weight - sorted[0].weight).toFixed(1)) : 0;
    var stepsArr = mEntries.filter(function(e){return e.steps;}).map(function(e){return e.steps;});
    var avgSteps = stepsArr.length ? Math.round(stepsArr.reduce(function(a,b){return a+b;},0)/stepsArr.length) : 0;
    var moodArr = mEntries.filter(function(e){return e.mood;}).map(function(e){return e.mood;});
    var avgMood = moodArr.length ? parseFloat((moodArr.reduce(function(a,b){return a+b;},0)/moodArr.length).toFixed(1)) : null;
    var names = ['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december'];
    var moIdx = parseInt(monthStr.split('-')[1])-1;
    return { monthName: names[moIdx], weightChange, workoutCount: mWorkouts.length,
      totalMinutes: mWorkouts.reduce(function(s,w){return s+w.duration;},0),
      avgSteps, avgMood, logCount: mEntries.length };
  };
  // ── ALGORITHM: Plateau Detection (range < 0.8 kg, stdDev < 0.3 i 2+ veckor) ──
  A.getPlateauDetection = function(entries, goalWeight) {
    if (entries.length < 7) return null;
    var sorted = entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    var recent = sorted.slice(-14);
    if (recent.length < 5) return null;
    var weights = recent.map(function(e){return e.weight;});
    var mn = Math.min.apply(null,weights), mx = Math.max.apply(null,weights);
    var range = mx - mn;
    var avgW = weights.reduce(function(s,v){return s+v;},0)/weights.length;
    var variance = weights.reduce(function(s,v){return s+Math.pow(v-avgW,2);},0)/weights.length;
    var stdDev = Math.sqrt(variance);
    if (range >= 0.8 || stdDev >= 0.3) return null;
    // Also check that it's not already at goal
    if (avgW <= goalWeight + 0.5) return null;
    return { range: parseFloat(range.toFixed(1)), days: recent.length, avgWeight: parseFloat(avgW.toFixed(1)) };
  };
  // ── ALGORITHM: Workout ↔ Weight Correlation (Pearson per vecka) ──
  A.getWorkoutCorrelation = function(entries, workouts) {
    var ws = A.getWeeklyStats(entries, workouts).slice().reverse().slice(0, 12);
    if (ws.length < 4) return null;
    var validWeeks = ws.filter(function(w){ return w.change !== 0; });
    if (validWeeks.length < 4) return null;
    var n = validWeeks.length;
    var x = validWeeks.map(function(w){ return w.workoutCount; });
    var y = validWeeks.map(function(w){ return w.change; }); // negative = loss
    var meanX = x.reduce(function(s,v){return s+v;},0)/n;
    var meanY = y.reduce(function(s,v){return s+v;},0)/n;
    var num=0, denX=0, denY=0;
    for(var ci=0;ci<n;ci++){ num+=(x[ci]-meanX)*(y[ci]-meanY); denX+=Math.pow(x[ci]-meanX,2); denY+=Math.pow(y[ci]-meanY,2); }
    var corr = (denX*denY)>0 ? num/Math.sqrt(denX*denY) : 0;
    var activeWeeks  = validWeeks.filter(function(w){ return w.workoutCount >= 3; });
    var inactiveWeeks = validWeeks.filter(function(w){ return w.workoutCount < 2; });
    return {
      correlation: parseFloat(corr.toFixed(2)),
      activeAvg:   activeWeeks.length   ? parseFloat((activeWeeks.reduce(function(s,w){return s+w.change;},0)/activeWeeks.length).toFixed(2))   : null,
      inactiveAvg: inactiveWeeks.length ? parseFloat((inactiveWeeks.reduce(function(s,w){return s+w.change;},0)/inactiveWeeks.length).toFixed(2)) : null,
      activeCount: activeWeeks.length, inactiveCount: inactiveWeeks.length,
      weeksAnalyzed: n
    };
  };
  // ── ALGORITHM: Mood correlations ──
  A.getMoodAnalysis = function(entries, workouts, ouraData) {
    var moodEntries = entries.filter(function(e){ return e.mood; });
    if (moodEntries.length < 5) return null;
    var ouraByDate = {}; ouraData.forEach(function(d){ ouraByDate[d.date] = d; });
    var wByDate = {}; entries.forEach(function(e){ wByDate[e.date] = e.weight; });
    var addD = function(ds,n){ var dd=new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
    var sleepPairs=[], hrvPairs=[], stressPairs=[], wtPairs=[], stepPairs=[];
    moodEntries.forEach(function(e){
      var o = ouraByDate[e.date];
      if (o) {
        if (o.sleep_score != null) sleepPairs.push([o.sleep_score, e.mood]);
        if (o.hrv_avg != null) hrvPairs.push([o.hrv_avg, e.mood]);
        if (o.stress_high_min != null) stressPairs.push([o.stress_high_min, e.mood]);
        if (o.steps != null) stepPairs.push([o.steps, e.mood]);
      }
      var w1 = wByDate[addD(e.date,1)];
      if (w1 != null) wtPairs.push([e.mood, parseFloat((w1 - e.weight).toFixed(2))]);
    });
    var workoutDates = {}; workouts.forEach(function(w){ workoutDates[w.date] = true; });
    var wd = moodEntries.filter(function(e){ return workoutDates[e.date]; });
    var rd = moodEntries.filter(function(e){ return !workoutDates[e.date]; });
    var avgM = function(a){ return a.length ? a.reduce(function(s,e){ return s+e.mood; },0)/a.length : null; };
    var rows = [
      { name:'Nattens sömnpoäng → humör', r: A.calcPearson(sleepPairs), n: sleepPairs.length, posMeans:'bättre sömn → bättre humör', pairs: sleepPairs, xName:'Sömnpoäng' },
      { name:'Nattens HRV → humör', r: A.calcPearson(hrvPairs), n: hrvPairs.length, posMeans:'högre HRV → bättre humör', pairs: hrvPairs, xName:'HRV (ms)' },
      { name:'Dagens stress → humör', r: A.calcPearson(stressPairs), n: stressPairs.length, posMeans:'mer stress → bättre humör', pairs: stressPairs, xName:'Stress (min)' },
      { name:'Dagens steg → humör', r: A.calcPearson(stepPairs), n: stepPairs.length, posMeans:'fler steg → bättre humör', pairs: stepPairs, xName:'Steg' },
      { name:'Humör → nästa dags viktändring', r: A.calcPearson(wtPairs), n: wtPairs.length, posMeans:'bättre humör → vikt upp', pairs: wtPairs, xName:'Humör (1–5)' }
    ].filter(function(x){ return x.r != null; });
    // Starkaste sambandet (för scatterplot)
    var top = rows.slice().sort(function(a,b){ return Math.abs(b.r)-Math.abs(a.r); })[0] || null;
    // "Så ser dina bästa dagar ut": profil för toppdagar (4–5) vs bottendagar (1–2)
    var goodDays = moodEntries.filter(function(e){ return e.mood >= 4; });
    var badDays = moodEntries.filter(function(e){ return e.mood <= 2; });
    var profile = null;
    if (goodDays.length >= 3 && badDays.length >= 3) {
      var prof = function(days){
        var os = days.map(function(e){ return ouraByDate[e.date]; }).filter(function(o){ return o; });
        var avg = function(arr, key){ var v = arr.map(function(o){ return o[key]; }).filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
        var trained = days.filter(function(e){ return workoutDates[e.date]; }).length;
        return { sleep: avg(os,'sleep_score'), hrv: avg(os,'hrv_avg'), steps: avg(os,'steps'), sleepMin: avg(os,'total_sleep_min'), stress: avg(os,'stress_high_min'), trainedPct: Math.round(trained/days.length*100), n: days.length };
      };
      profile = { good: prof(goodDays), bad: prof(badDays) };
    }
    // Bästa veckodag för humör
    var byDow = {};
    moodEntries.forEach(function(e){ var d = new Date(e.date).getDay(); (byDow[d] = byDow[d] || []).push(e.mood); });
    var bestDow = null, bestDowAvg = 0, worstDow = null, worstDowAvg = 6;
    Object.keys(byDow).forEach(function(d){
      if (byDow[d].length < 3) return;
      var a = byDow[d].reduce(function(s,v){ return s+v; },0)/byDow[d].length;
      if (a > bestDowAvg) { bestDowAvg = a; bestDow = parseInt(d); }
      if (a < worstDowAvg) { worstDowAvg = a; worstDow = parseInt(d); }
    });
    if (!rows.length && (wd.length < 3 || rd.length < 3)) return null;
    return { rows: rows, top: top, profile: profile,
      bestDow: bestDow, bestDowAvg: bestDowAvg, worstDow: worstDow, worstDowAvg: worstDowAvg,
      workoutMood: avgM(wd), restMood: avgM(rd), nWorkout: wd.length, nRest: rd.length, n: moodEntries.length };
  };
  // ── ALGORITHM: Experiment (28d före vs efter, Cohen’s d) ──
  A.analyzeExperiment = function(exp, entries, ouraData, dayLogs) {
    var D = 28;
    var start = new Date(exp.date); start.setHours(0,0,0,0);
    var inBefore = function(ds){ var d = new Date(ds); return d < start && (start - d) <= D*86400000; };
    var inAfter = function(ds){ var d = new Date(ds); return d >= start && (d - start) < D*86400000; };
    var calc = function(vals) {
      var v = vals.filter(function(x){ return x != null; });
      if (v.length < 5) return null;
      var mu = v.reduce(function(a,b){ return a+b; },0)/v.length;
      var sd = Math.sqrt(v.reduce(function(s,x){ return s+Math.pow(x-mu,2); },0)/v.length);
      return { mu: mu, sd: sd, n: v.length };
    };
    var metrics = [
      ['🌙 Sömnpoäng', ouraData, 'sleep_score', 'up', 0],
      ['💗 HRV', ouraData, 'hrv_avg', 'up', 0],
      ['❤️ Vilopuls', ouraData, 'resting_hr', 'down', 0],
      ['🔥 Stress (min)', ouraData, 'stress_high_min', 'down', 0],
      ['👟 Steg', ouraData, 'steps', 'up', 0],
      ['😊 Humör', entries, 'mood', 'up', 1]
    ];
    var dlArr = Object.keys(dayLogs).map(function(k){ return Object.assign({ date: k }, dayLogs[k]); });
    if (dlArr.some(function(d){ return d.aptit != null; })) metrics.push(['🍽️ Aptit', dlArr, 'aptit', 'down', 1]);
    if (dlArr.some(function(d){ return d.alkohol != null; })) metrics.push(['🍷 Alkohol', dlArr, 'alkohol', 'down', 1]);
    if (dlArr.some(function(d){ return d.illamaende != null; })) metrics.push(['🤢 Illamående', dlArr, 'illamaende', 'down', 1]);
    var rows = metrics.map(function(m) {
      var b = calc(m[1].filter(function(x){ return inBefore(x.date); }).map(function(x){ return x[m[2]]; }));
      var a = calc(m[1].filter(function(x){ return inAfter(x.date); }).map(function(x){ return x[m[2]]; }));
      if (!b || !a) return null;
      var pooled = Math.sqrt(((b.n-1)*b.sd*b.sd + (a.n-1)*a.sd*a.sd) / Math.max(1, b.n+a.n-2)) || 1;
      return { name: m[0], before: b.mu, after: a.mu, d: (a.mu-b.mu)/pooled, better: m[3], dec: m[4], nB: b.n, nA: a.n };
    }).filter(function(x){ return x; });
    // Vikttakt före vs efter (kg/vecka via regression)
    var slope = function(es) {
      if (es.length < 5) return null;
      var t0 = new Date(es[0].date).getTime(), n = es.length, sx=0, sy=0, sxy=0, sxx=0;
      es.forEach(function(e){ var x = (new Date(e.date).getTime()-t0)/86400000; sx+=x; sy+=e.weight; sxy+=x*e.weight; sxx+=x*x; });
      return ((n*sxy-sx*sy)/((n*sxx-sx*sx)||1))*7;
    };
    var sortedE = entries.slice().sort(function(a,b){ return new Date(a.date)-new Date(b.date); });
    var wB = slope(sortedE.filter(function(e){ return inBefore(e.date); }));
    var wA = slope(sortedE.filter(function(e){ return inAfter(e.date); }));
    var daysIn = Math.min(D, Math.floor((new Date() - start)/86400000));
    return { rows: rows, weightBefore: wB, weightAfter: wA, daysIn: Math.max(0, daysIn), window: D };
  };
  // ── ALGORITHM: Tvillingdagar (nearest neighbor mot idag) ──
  A.getTwinDays = function(ouraData, entries) {
    var ouraLatest = ouraData.length > 0 ? ouraData[0] : null;
    if (ouraData.length < 40 || !ouraLatest) return null;
    var feats = ['sleep_score','hrv_avg','resting_hr','stress_high_min','total_sleep_min'];
    var hist = ouraData.slice(1);
    var fstats = {};
    feats.forEach(function(f){
      var v = hist.map(function(d){ return d[f]; }).filter(function(x){ return x != null; });
      if (v.length < 20) return;
      var mu = v.reduce(function(a,b){ return a+b; },0)/v.length;
      var sd = Math.sqrt(v.reduce(function(s,x){ return s+Math.pow(x-mu,2); },0)/v.length) || 1;
      fstats[f] = { mu: mu, sd: sd };
    });
    var fkeys = Object.keys(fstats).filter(function(f){ return ouraLatest[f] != null; });
    if (fkeys.length < 3) return null;
    var dist = function(d) {
      var s = 0, n = 0;
      fkeys.forEach(function(f){
        if (d[f] == null) return;
        var z1 = (d[f]-fstats[f].mu)/fstats[f].sd, z0 = (ouraLatest[f]-fstats[f].mu)/fstats[f].sd;
        s += Math.pow(z1-z0, 2); n++;
      });
      return n >= 3 ? Math.sqrt(s/n) : null;
    };
    var scored = hist.map(function(d){ return { d: d, dist: dist(d) }; })
      .filter(function(x){ return x.dist != null; })
      .sort(function(a,b){ return a.dist - b.dist; }).slice(0, 5);
    if (scored.length < 3) return null;
    var addD = function(ds,n){ var dd = new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
    var moodBD = {}, wBD = {};
    entries.forEach(function(e){ if (e.mood) moodBD[e.date] = e.mood; wBD[e.date] = e.weight; });
    var avg = function(a){ return a.length ? a.reduce(function(x,y){ return x+y; },0)/a.length : null; };
    var moods = scored.map(function(x){ return moodBD[x.d.date]; }).filter(function(x){ return x != null; });
    var dws = scored.map(function(x){ var a = wBD[x.d.date], b = wBD[addD(x.d.date,1)]; return (a != null && b != null) ? b-a : null; }).filter(function(x){ return x != null; });
    var nextSleeps = scored.map(function(x){ var nd = ouraData.find(function(y){ return y.date === addD(x.d.date,1); }); return nd ? nd.sleep_score : null; }).filter(function(x){ return x != null; });
    var steps = scored.map(function(x){ return x.d.steps; }).filter(function(x){ return x != null; });
    return { days: scored, avgMood: avg(moods), nMood: moods.length, avgDw: avg(dws), nDw: dws.length,
      avgNextSleep: avg(nextSleeps), avgSteps: avg(steps), feats: fkeys.length };
  };
  // ── ALGORITHM: Receptet på dina bästa dagar ──
  A.getPerfectDayRecipe = function(ouraData, workouts) {
    var days = ouraData.filter(function(d){ return d.dagsform_score != null; });
    if (days.length < 30) return null;
    var sorted = days.slice().sort(function(a,b){ return b.dagsform_score - a.dagsform_score; });
    var cut = Math.max(5, Math.floor(days.length * 0.15));
    var top = sorted.slice(0, cut), rest = sorted.slice(cut);
    var byDate = {}; ouraData.forEach(function(d){ byDate[d.date] = d; });
    var workoutDates = {}; workouts.forEach(function(w){ workoutDates[w.date] = true; });
    var addD = function(ds,n){ var dd = new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
    var toMin = function(iso){ var dt = new Date(iso); var m = dt.getHours()*60+dt.getMinutes(); return m < 720 ? m+1440 : m; };
    var fmtT = function(m){ m = Math.round(m)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
    var prof = function(arr) {
      var avg = function(vals){ var v = vals.filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
      var beds = avg(arr.map(function(d){ return d.bedtime_start ? toMin(d.bedtime_start) : null; }));
      return {
        bed: beds != null ? fmtT(beds) : null,
        sleepMin: avg(arr.map(function(d){ return d.total_sleep_min; })),
        prevSteps: avg(arr.map(function(d){ var p = byDate[addD(d.date,-1)]; return p ? p.steps : null; })),
        prevStress: avg(arr.map(function(d){ var p = byDate[addD(d.date,-1)]; return p ? p.stress_high_min : null; })),
        prevTrainPct: Math.round(arr.filter(function(d){ return workoutDates[addD(d.date,-1)]; }).length / arr.length * 100),
        n: arr.length
      };
    };
    return { top: prof(top), rest: prof(rest), cutScore: Math.round(top[top.length-1].dagsform_score) };
  };
  // ── ALGORITHM: Monthly table (senaste 6 månaderna) ──
  A.getMonthlyTable = function(entries, workouts, ouraData) {
    if (!entries.length && !ouraData.length) return null;
    var byMonth = {};
    var ensure = function(m){ return byMonth[m] = byMonth[m] || { m: m, weights: [], mood: [], steps: [], passes: 0, min: 0, sleep: [], hrv: [] }; };
    entries.forEach(function(e){ var o = ensure(e.date.slice(0,7)); o.weights.push(e.weight); if (e.mood) o.mood.push(e.mood); });
    workouts.forEach(function(w){ var o = ensure(w.date.slice(0,7)); o.passes++; o.min += w.duration; });
    ouraData.forEach(function(d){ var o = ensure(d.date.slice(0,7)); if (d.steps != null) o.steps.push(d.steps); if (d.sleep_score != null) o.sleep.push(d.sleep_score); if (d.hrv_avg != null) o.hrv.push(d.hrv_avg); });
    var avg = function(a){ return a.length ? a.reduce(function(x,y){ return x+y; },0)/a.length : null; };
    var months = Object.keys(byMonth).sort().slice(-6);
    if (months.length < 2) return null;
    var rows = months.map(function(m){
      var o = byMonth[m];
      return { m: m, avgW: avg(o.weights), dW: null, mood: avg(o.mood), steps: avg(o.steps), passes: o.passes, min: o.min, sleep: avg(o.sleep), hrv: avg(o.hrv) };
    });
    for (var i = 1; i < rows.length; i++) { if (rows[i].avgW != null && rows[i-1].avgW != null) rows[i].dW = rows[i].avgW - rows[i-1].avgW; }
    return rows.reverse();
  };
  // ── ALGORITHM: Week comparison ──
  A.getWeekComparison = function(entries, workouts, ouraData, compareWeeks) {
    var today = new Date(); today.setHours(0,0,0,0);
    var dow = today.getDay();
    var mon = new Date(today); mon.setDate(today.getDate() - (dow===0?6:dow-1));
    var mkWeek = function(monday) {
      var end = new Date(monday); end.setDate(monday.getDate()+6); end.setHours(23,59,59,0);
      var inR = function(ds){ var d = new Date(ds); return d >= monday && d <= end; };
      var we = entries.filter(function(e){ return inR(e.date); });
      var ww = workouts.filter(function(w){ return inR(w.date); });
      var wo = ouraData.filter(function(d){ return inR(d.date); });
      var avg = function(arr, get){ var v = arr.map(get).filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
      var steps = avg(wo, function(d){ return d.steps; });
      if (steps == null) steps = avg(we, function(e){ return e.steps; });
      return {
        label: monday.toLocaleDateString('sv-SE',{day:'numeric',month:'short'}) + '–' + end.toLocaleDateString('sv-SE',{day:'numeric',month:'short'}),
        avgWeight: avg(we, function(e){ return e.weight; }),
        sleep: avg(wo, function(d){ return d.sleep_score; }),
        sleepMin: avg(wo, function(d){ return d.total_sleep_min; }),
        hrv: avg(wo, function(d){ return d.hrv_avg; }),
        rhr: avg(wo, function(d){ return d.resting_hr; }),
        stress: avg(wo, function(d){ return d.stress_high_min; }),
        mood: avg(we, function(e){ return e.mood; }),
        steps: steps,
        passes: ww.length,
        minutes: ww.reduce(function(s,w){ return s+w.duration; },0)
      };
    };
    var monPrev = new Date(mon); monPrev.setDate(mon.getDate()-compareWeeks*7);
    var monLast = new Date(mon); monLast.setDate(mon.getDate()-7);
    var a = mkWeek(mon), b = mkWeek(monPrev);
    if ((a.avgWeight == null && a.sleep == null) || (b.avgWeight == null && b.sleep == null)) return null;
    return { now: a, then: b, prev: mkWeek(monLast) };
  };
  A.getChartData = function(entries, goalWeight, height) {
    const sorted = entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    return sorted.map(function(entry, idx) {
      const w7 = sorted.slice(Math.max(0, idx - 6), idx + 1);
      return {
        datum:   new Date(entry.date).toLocaleDateString('sv-SE', { month: 'short', day: 'numeric' }),
        vikt:    entry.weight,
        steg:    entry.steps || 0,
        humör:   entry.mood || null,
        bmi:     A.getBMI(entry.weight, height),
        målvikt: goalWeight,
        snitt7:  parseFloat((w7.reduce(function(s,e){return s+e.weight;},0) / w7.length).toFixed(2)),
      };
    });
  };
  A.getWeeklyReport = function(entries, workouts) {
    if (entries.length < 2) return null;
    var now = new Date(); now.setHours(0,0,0,0);
    var dow = now.getDay();
    var monday = new Date(now); monday.setDate(now.getDate() - (dow===0?6:dow-1));
    var lastMon = new Date(monday); lastMon.setDate(monday.getDate()-7);
    var lastSun = new Date(monday); lastSun.setDate(monday.getDate()-1);
    var lastWeekEntries = entries.filter(function(e){
      var d=new Date(e.date); return d>=lastMon && d<=lastSun;
    });
    if (lastWeekEntries.length < 2) return null;
    var weights = lastWeekEntries.map(function(e){return e.weight;}).sort(function(a,b){return a-b;});
    var avgW = (weights.reduce(function(s,v){return s+v;},0)/weights.length).toFixed(1);
    var change = (lastWeekEntries[lastWeekEntries.length-1].weight - lastWeekEntries[0].weight).toFixed(1);
    var lastWeekWorkouts = workouts.filter(function(w){
      var d=new Date(w.date); return d>=lastMon && d<=lastSun;
    });
    var totalMin = lastWeekWorkouts.reduce(function(s,w){return s+w.duration;},0);
    var steps = lastWeekEntries.filter(function(e){return e.steps;});
    var avgSteps = steps.length ? Math.round(steps.reduce(function(s,e){return s+e.steps;},0)/steps.length) : 0;
    return {
      weekLabel: lastMon.toLocaleDateString('sv-SE',{month:'short',day:'numeric'}) + '–' + lastSun.toLocaleDateString('sv-SE',{month:'short',day:'numeric'}),
      avgW: avgW, change: parseFloat(change),
      workouts: lastWeekWorkouts.length, totalMin: totalMin,
      avgSteps: avgSteps, logDays: lastWeekEntries.length
    };
  };
  A.getInsights = function(entries, workouts, weeklyStats, stepGoal) {
    if (entries.length < 7) return [];
    var insights = [];
    var sorted = entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});

    // Best day of week for weight loss
    var dayDiffs = {};
    for (var i = 1; i < sorted.length; i++) {
      var prev = sorted[i-1], cur = sorted[i];
      var diff = cur.weight - prev.weight;
      var day = new Date(cur.date).getDay();
      if (!dayDiffs[day]) dayDiffs[day] = [];
      dayDiffs[day].push(diff);
    }
    var dayNames = ['söndag','måndag','tisdag','onsdag','torsdag','fredag','lördag'];
    var bestDay = null, bestAvg = 0;
    Object.keys(dayDiffs).forEach(function(d) {
      var avg = dayDiffs[d].reduce(function(s,v){return s+v;},0)/dayDiffs[d].length;
      if (bestDay === null || avg < bestAvg) { bestDay = parseInt(d); bestAvg = avg; }
    });
    if (bestDay !== null && bestAvg < -0.05) {
      insights.push({ icon:'📅', text: 'Du tappar mest vikt på ' + dayNames[bestDay] + 'ar (snitt ' + bestAvg.toFixed(2) + ' kg)' });
    }

    // Steps vs weight correlation
    var stepsEntries = sorted.filter(function(e){return e.steps && e.steps > 0;});
    if (stepsEntries.length >= 5) {
      var stepG = stepGoal;
      var highSteps = stepsEntries.filter(function(e){return e.steps >= stepG;});
      var lowSteps  = stepsEntries.filter(function(e){return e.steps < stepG;});
      if (highSteps.length >= 3 && lowSteps.length >= 3) {
        var avgHigh = highSteps.reduce(function(s,e){return s+e.weight;},0)/highSteps.length;
        var avgLow  = lowSteps.reduce(function(s,e){return s+e.weight;},0)/lowSteps.length;
        if (avgHigh < avgLow - 0.3) {
          insights.push({ icon:'👟', text: 'Dagar med ' + stepG.toLocaleString('sv-SE') + '+ steg: snitt ' + avgHigh.toFixed(1) + ' kg. Under ' + stepG.toLocaleString('sv-SE') + ': ' + avgLow.toFixed(1) + ' kg' });
        }
      }
    }

    // Workout weeks vs non-workout weeks
    if (workouts.length >= 4) {
      var weekMap = {};
      workouts.forEach(function(w){
        var wk = w.date.slice(0,7) + '-W' + A.getWeekNumber(new Date(w.date));
        weekMap[wk] = (weekMap[wk]||0) + 1;
      });
      var activeWeeks = Object.keys(weekMap).filter(function(w){return weekMap[w]>=3;});
      if (activeWeeks.length >= 2) {
        var eightWeeksAgo = new Date(); eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);
        var recentWos = workouts.filter(function(w){return new Date(w.date) >= eightWeeksAgo;});
        var recentWkMap = {};
        recentWos.forEach(function(w){ var wk = w.date.slice(0,7)+'-W'+A.getWeekNumber(new Date(w.date)); recentWkMap[wk]=(recentWkMap[wk]||0)+1; });
        var recentAvg = (recentWos.length / Math.max(1, Object.keys(recentWkMap).length)).toFixed(1);
        insights.push({ icon:'💪', text: 'Veckor med 3+ träningspass: bättre viktprogress. Ditt snitt: ' + recentAvg + ' pass/vecka (senaste 8v)' });
      }
    }

    // Trend last 14 days
    if (sorted.length >= 14) {
      var last14 = sorted.slice(-14);
      var first14w = last14[0].weight, last14w = last14[last14.length-1].weight;
      var rate14 = (last14w - first14w) / 2;
      if (Math.abs(rate14) > 0.05) {
        var dir = rate14 < 0 ? '↓ minskar' : '↑ ökar';
        insights.push({ icon:'📈', text: 'Senaste 2 veckorna: trend ' + dir + ' med ' + Math.abs(rate14).toFixed(2) + ' kg/vecka' });
      }
    }

    // Best weight ever
    var minW = Math.min.apply(null, sorted.map(function(e){return e.weight;}));
    var minEntry = sorted.find(function(e){return e.weight===minW;});
    var latest = sorted[sorted.length-1];
    if (latest.weight - minW > 0.5) {
      insights.push({ icon:'🏆', text: 'Lägsta vikt: ' + minW + ' kg (' + new Date(minEntry.date).toLocaleDateString('sv-SE',{month:'short',day:'numeric'}) + '). Nu ' + (latest.weight-minW).toFixed(1) + ' kg därifrån' });
    }

    // Best week (biggest single-week drop)
    if (weeklyStats.length > 1) {
      var bestWeekData = weeklyStats.slice().sort(function(a,b){return a.change-b.change;})[0];
      if (bestWeekData && bestWeekData.change < -0.3) {
        insights.push({ icon:'📅', text: 'Bästa veckan: ' + bestWeekData.weekNumber + ' med ' + bestWeekData.change + ' kg (' + bestWeekData.workoutCount + ' träningspass)' });
      }
    }

    // Logging consistency
    if (sorted.length >= 14) {
      var firstDate = new Date(sorted[0].date), lastDate = new Date(sorted[sorted.length-1].date);
      var totalDays = Math.round((lastDate - firstDate) / 86400000) + 1;
      var logRate = Math.round(sorted.length / totalDays * 100);
      if (logRate >= 80) {
        insights.push({ icon:'🎯', text: 'Du loggar ' + logRate + '% av dagarna — utmärkt konsekvens!' });
      }
    }

    // Overall journey rate
    if (sorted.length >= 14) {
      var jDays = Math.round((new Date(sorted[sorted.length-1].date) - new Date(sorted[0].date)) / 86400000);
      var totalChange = sorted[sorted.length-1].weight - sorted[0].weight;
      if (jDays > 30 && totalChange < -1) {
        var wkRate = totalChange / (jDays/7);
        insights.push({ icon:'📊', text: 'Genomsnitt hela resan: ' + wkRate.toFixed(2) + ' kg/vecka. Totalt ' + Math.abs(totalChange).toFixed(1) + ' kg på ' + Math.round(jDays/7) + ' veckor' });
      }
    }

    return insights;
  };
  A.getBodyBattery = function(ouraData, workouts, dayLogs) {
    if (ouraData.length < 10) return null;
    // Baslinjen = de 30 nätterna FÖRE den senaste (dagen själv ska inte jämföras med sig själv).
    var base = function(key){ var v = ouraData.slice(1,31).map(function(d){ return d[key]; }).filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
    var hrvB = base('hrv_avg'), rhrB = base('resting_hr'), stressB = base('stress_high_min');
    // Träningsbelastning = minuter × intensitet/3 (intensitet 1–5, saknas = 3). Lugn yoga
    // (intensitet 1–2) ska inte dra ner morgondagens batteri som ett gympass.
    var trainByDate = {}; workouts.forEach(function(w){ var it = w.intensity ? Math.max(1, Math.min(5, w.intensity)) : 3; trainByDate[w.date] = (trainByDate[w.date]||0) + (w.duration||0) * it / 3; });
    // Tidslogik: Oura daterar natten efter morgonen den slutar, men stress och
    // träning gäller dagtid. Morgonens batteri för dag d påverkas alltså av
    // GÅRDAGENS stress, träning och alkohol, inte av dag d:s som inte har hänt
    // än när man vaknar. (Förut användes samma dag, vilket gav dagens stapel 0 i
    // stressavdrag medan alla historiska staplar fick hela dagens avdrag.)
    var stressByDate = {}; ouraData.forEach(function(x){ if (x.stress_high_min != null) stressByDate[x.date] = x.stress_high_min; });
    var igar = function(ds){ var dd = new Date(ds + 'T12:00:00'); dd.setDate(dd.getDate() - 1); return dd.getFullYear() + '-' + String(dd.getMonth()+1).padStart(2,'0') + '-' + String(dd.getDate()).padStart(2,'0'); };
    var clamp = function(v,lo,hi){ return Math.max(lo, Math.min(hi, v)); };
    var days = ouraData.slice(0,14).map(function(d){
      if (d.sleep_score == null) return { date: d.date, v: null };
      var parts = [{ n: 'Bas', v: 50, max: 50 }];
      var pS = (d.sleep_score - 70) * 0.8;
      parts.push({ n: '🌙 Sömn', v: pS, max: 24 });
      var v = 50 + pS;
      if (d.hrv_avg != null && hrvB) { var pH = clamp((d.hrv_avg - hrvB)/hrvB*60, -15, 15); v += pH; parts.push({ n: '💗 HRV', v: pH, max: 15 }); }
      if (d.resting_hr != null && rhrB) { var pR = -clamp((d.resting_hr - rhrB)*2, -10, 10); v += pR; parts.push({ n: '❤️ Vilopuls', v: pR, max: 10 }); }
      var ig = igar(d.date);
      // Stress jämförs mot ditt eget 30-dagarssnitt, precis som HRV och vilopuls.
      // Förut drogs absoluta minuter av (0,1/min, max 20), vilket gav ~−11 en helt
      // normal dag eftersom Oura räknar mycket som hög stress när HRV ligger lågt.
      if (stressByDate[ig] != null) {
        var pSt = stressB != null ? -clamp((stressByDate[ig] - stressB)*0.08, -8, 15) : -clamp(stressByDate[ig]*0.1, 0, 20);
        v += pSt; parts.push({ n: '🔥 Stress igår', v: pSt, max: 15 });
      }
      var pT = -clamp((trainByDate[ig]||0)*0.08, 0, 10); v += pT; parts.push({ n: '💪 Träning igår', v: pT, max: 10 });
      var dl = dayLogs[d.date], dlIg = dayLogs[ig];
      // Alkohol: 5 p/enhet (max 20). Blev natten ändå bra (sömn ≥ 75 och HRV på minst
      // 95 % av baslinjen) syns ingen påverkan i mätningen, så då högst −5. Annars
      // dubbelräknas det som sömn och HRV redan fångat.
      var pA = 0;
      if (dlIg && dlIg.alkohol) {
        pA = -clamp(dlIg.alkohol*5, 0, 20);
        var braNatt = d.sleep_score >= 75 && d.hrv_avg != null && hrvB && d.hrv_avg >= hrvB*0.95;
        if (braNatt) pA = Math.max(pA, -5);
      }
      v += pA; parts.push({ n: '🍷 Alkohol igår', v: pA, max: 20 });
      if (dl && dl.sjuk) { v -= 15; parts.push({ n: '🤒 Sjuk', v: -15, max: 15 }); }
      return { date: d.date, v: Math.round(clamp(v, 0, 100)), parts: parts };
    }).reverse();
    var today = days[days.length-1];
    // Långsiktig nivå: batteriet jämför mot senaste månaden, vilket gör att en
    // långsam nedgång normaliseras. Här jämförs senaste 30 nätterna med de ÄLDSTA
    // 30 nätterna i historiken (ungefär ett halvår bakåt), så att en stor
    // förskjutning syns bredvid poängen. Ett fast fönster 3–4 månader bakåt
    // missade större delen av nedgången, som började redan i april.
    var lang = null;
    var medel = function(key, fr, til){ var v = ouraData.slice(fr, til).map(function(d){ return d[key]; }).filter(function(x){ return x != null; }); return v.length >= 15 ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
    var refSlut = ouraData.length, refStart = Math.max(90, refSlut - 30);
    var hN = medel('hrv_avg', 0, 30), hF = refSlut >= 105 ? medel('hrv_avg', refStart, refSlut) : null;
    var rN = medel('resting_hr', 0, 30), rF = refSlut >= 105 ? medel('resting_hr', refStart, refSlut) : null;
    if (hN != null && hF != null) {
      var hPct = Math.round((hN - hF) / hF * 100);
      var rDiff = (rN != null && rF != null) ? Math.round((rN - rF) * 10) / 10 : null;
      var refDatum = ouraData[Math.min(refSlut - 1, Math.round((refStart + refSlut) / 2))].date;
      lang = { hrvNu: Math.round(hN * 10) / 10, hrvDa: Math.round(hF * 10) / 10, hrvPct: hPct,
               rhrNu: rN == null ? null : Math.round(rN * 10) / 10, rhrDa: rF == null ? null : Math.round(rF * 10) / 10, rhrDiff: rDiff,
               refDatum: refDatum,
               varning: hPct <= -20 || (rDiff != null && rDiff >= 5),
               battre: hPct >= 10 && (rDiff == null || rDiff <= 0) };
    }
    return { days: days, today: today && today.v != null ? today.v : null, lang: lang };
  };
  A.computeOuraStats = function(ouraData) {
    if (ouraData.length < 7) return null;
    var recent = ouraData.slice(0, 7);
    var avg = function(key) {
      var vals = recent.map(function(d){return d[key];}).filter(function(v){return v!=null;});
      return vals.length ? vals.reduce(function(a,b){return a+b;},0) / vals.length : null;
    };
    return {
      avgSleepScore: avg('sleep_score'),
      avgReadiness: avg('dagsform_score'),
      avgHrv: avg('hrv_avg'),
      avgRestingHr: avg('resting_hr'),
      avgSleepMin: avg('total_sleep_min')
    };
  };
  A.buildTitrationPlan = function(firstW, stepW) {
    var doses = [0.25, 0.5, 1.0, 1.7, 2.4];
    var plan = [], start = 1;
    for (var i = 0; i < doses.length; i++) {
      var len = i === 0 ? firstW : stepW;
      if (i === doses.length - 1) plan.push({ weeks: start + '+', dose: doses[i] });
      else { plan.push({ weeks: start + '-' + (start + len - 1), dose: doses[i] }); start += len; }
    }
    return plan;
  };
  // ── WEGOVY-MOTORER (rena, memoiseras i appen) ──────────────────────────────
  A.getWegovyWeeksOn = function(proto) {
    if (!proto || !proto.start_date) return 0;
    var ms = new Date() - new Date(proto.start_date);
    return Math.ceil(ms / (7*24*60*60*1000));
  };
  // Respons per dossteg + prognos + milstolpar + biverkningar + STEP 1-jämförelse
  A.getWegovyDoseResponse = function(entries, wegovyDoses, wegovyProtocol, goalWeight) {
    if (!wegovyDoses || !wegovyProtocol) return null;
    var wgStart = wegovyProtocol.start_date;
    var respEntries = wgStart ? entries.filter(function(e){return e.date>=wgStart;}).slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);}) : [];
    var dosesAsc = wegovyDoses.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
      if (!dosesAsc.length || respEntries.length < 2) return null;
      var periods = []; var cur = null;
      dosesAsc.forEach(function(d){
        if (!cur || d.dose !== cur.dose) {
          if (cur) cur.end = d.date;
          periods.push({ dose: d.dose, start: d.date, end: null });
          cur = periods[periods.length-1];
        }
      });
      var perStep = periods.map(function(p){
        var es = respEntries.filter(function(e){ return e.date >= p.start && (!p.end || e.date < p.end); });
        if (es.length < 2) return { dose: p.dose, rate: null, weeks: null };
        var days = (new Date(es[es.length-1].date) - new Date(es[0].date)) / 86400000;
        if (days < 3) return { dose: p.dose, rate: null, weeks: null };
        var rate = (es[es.length-1].weight - es[0].weight) / (days/7);
        // Under 14 dagar dränks takten i vätskebrus (dygnsvariationen är ~±1 kg)
        // — markera som preliminär i stället för att visa en skarp siffra.
        return { dose: p.dose, rate: parseFloat(rate.toFixed(2)), weeks: Math.round(days/7 * 10) / 10,
                 n: es.length, days: Math.round(days), weak: days < 14 };
      });
      var recent = respEntries.filter(function(e){ return (new Date() - new Date(e.date)) <= 28*86400000; });
      var paceN = recent.length;
      var paceSpan = recent.length >= 2 ? Math.round((new Date(recent[recent.length-1].date) - new Date(recent[0].date))/86400000) : 0;
      var pace = null;
      if (recent.length >= 4) {
        var n = recent.length, sx=0, sy=0, sxy=0, sxx=0;
        var t0 = new Date(recent[0].date).getTime();
        recent.forEach(function(e){ var x = (new Date(e.date).getTime()-t0)/86400000; sx+=x; sy+=e.weight; sxy+=x*e.weight; sxx+=x*x; });
        var sl = (n*sxy - sx*sy) / ((n*sxx - sx*sx) || 1);
        pace = sl * 7;
      }
      var lastW = respEntries[respEntries.length-1].weight;
      var forecast = null;
      if (pace != null && pace < -0.05 && lastW > goalWeight) {
        var wks = Math.round((lastW - goalWeight) / Math.abs(pace));
        if (wks <= 200) { var fd = new Date(); fd.setDate(fd.getDate() + wks*7); forecast = { weeks: wks, date: fd }; }
      }
      if (!perStep.some(function(s){ return s.rate != null; }) && pace == null) return null;
      // Procentuell viktminskning + milstolpar
      var startW = respEntries[0].weight;
      var pctLoss = (startW - lastW) / startW * 100;
      var milestones = [5, 10, 15, 20].map(function(m){
        return { pct: m, kg: parseFloat((startW * m / 100).toFixed(1)), reached: pctLoss >= m };
      });
      var nextMs = milestones.find(function(m){ return !m.reached; }) || null;
      // Biverkningar per dosnivå
      var seByDose = {};
      dosesAsc.forEach(function(d){
        var k = d.dose;
        if (!seByDose[k]) seByDose[k] = { dose: k, total: 0, withSE: 0, effects: {} };
        seByDose[k].total++;
        if (d.side_effects && d.side_effects.trim()) { seByDose[k].withSE++; seByDose[k].effects[d.side_effects.trim().toLowerCase()] = true; }
      });
      var seRows = Object.values(seByDose).sort(function(a,b){ return a.dose - b.dose; });
      var anySE = seRows.some(function(r){ return r.withSE > 0; });
      // Typisk respons i kliniska studier (STEP 1, semaglutid 2.4 mg): interpolerad %-kurva
      var stepCurve = [[0,0],[4,2],[8,4],[12,6],[16,7.5],[20,9],[28,10.8],[36,12.4],[44,13.8],[52,14.5],[60,15],[68,15.3]];
      var typicalPct = null;
      var wk = A.getWegovyWeeksOn(wegovyProtocol);
      if (wk > 0) {
        var capped = Math.min(wk, 68);
        for (var si = 1; si < stepCurve.length; si++) {
          if (capped <= stepCurve[si][0]) {
            var a0 = stepCurve[si-1], a1 = stepCurve[si];
            typicalPct = a0[1] + (a1[1]-a0[1]) * (capped - a0[0]) / (a1[0]-a0[0]);
            break;
          }
        }
        if (typicalPct == null) typicalPct = 15.3;
      }
      // Prognosgraf: historik + trendlinje till mål
      var chart = null;
      if (pace != null && pace < -0.02) {
        var fWeeks = Math.min(30, forecast ? forecast.weeks : 30);
        chart = respEntries.map(function(e, i){
          return { datum: new Date(e.date).toLocaleDateString('sv-SE',{month:'short',day:'numeric'}), t: new Date(e.date).getTime(), vikt: e.weight, prognos: i === respEntries.length-1 ? e.weight : null, mål: goalWeight };
        });
        var lastD = new Date(respEntries[respEntries.length-1].date);
        for (var fk = 1; fk <= fWeeks; fk++) {
          var fD = new Date(lastD); fD.setDate(lastD.getDate() + fk*7);
          var fV = Math.max(goalWeight, lastW + pace*fk);
          chart.push({ datum: fD.toLocaleDateString('sv-SE',{month:'short',day:'numeric'}), t: fD.getTime(), vikt: null, prognos: parseFloat(fV.toFixed(1)), mål: goalWeight });
          if (fV <= goalWeight) break;
        }
      }
      return { perStep: perStep, forecast: forecast, pace: pace != null ? parseFloat(pace.toFixed(2)) : null, paceN: paceN, paceSpan: paceSpan, lastW: lastW,
        startW: startW, pctLoss: parseFloat(pctLoss.toFixed(1)), milestones: milestones, nextMs: nextMs,
        seRows: seRows, anySE: anySE, typicalPct: typicalPct != null ? parseFloat(typicalPct.toFixed(1)) : null, weeksOn: wk, chart: chart };
  };
  // Takt över tid + signal vs brus
  A.getWegovyTakt = function(entries, wegovyProtocol) {
    if (!wegovyProtocol) return null;
    var wgStart = wegovyProtocol.start_date;
    var respEntries = wgStart ? entries.filter(function(e){return e.date>=wgStart;}).slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);}) : [];
      if (respEntries.length < 10) return null;
      var wkMap = {};
      respEntries.forEach(function(e){ var wk = A.getWeekNumber(e.date); (wkMap[wk] = wkMap[wk] || []).push(e.weight); });
      var wks = Object.keys(wkMap).sort();
      var bars = null;
      if (wks.length >= 3) {
        var avgs = wks.map(function(k){ var a = wkMap[k]; return a.reduce(function(x,y){ return x+y; },0)/a.length; });
        bars = [];
        for (var i = 1; i < wks.length; i++) {
          bars.push({ label: A.getISOWeekNumber(wks[i]), takt: parseFloat((avgs[i]-avgs[i-1]).toFixed(2)) });
        }
        bars = bars.slice(-16);
      }
      var diffs = [];
      for (var j = 1; j < respEntries.length; j++) {
        var dd = (new Date(respEntries[j].date) - new Date(respEntries[j-1].date)) / 86400000;
        if (dd === 1) diffs.push(respEntries[j].weight - respEntries[j-1].weight);
      }
      var noise = null;
      if (diffs.length >= 10) {
        var mu = diffs.reduce(function(a,b){ return a+b; },0)/diffs.length;
        var sd = Math.sqrt(diffs.reduce(function(s,v){ return s+Math.pow(v-mu,2); },0)/diffs.length);
        var within = diffs.filter(function(v){ return Math.abs(v - mu) <= sd; }).length;
        noise = { sd: parseFloat(sd.toFixed(2)), muWeek: parseFloat((mu*7).toFixed(2)), n: diffs.length, withinPct: Math.round(within/diffs.length*100) };
      }
      return (bars || noise) ? { bars: bars, noise: noise } : null;
  };
  // Monte Carlo-prognos: bootstrap av egna veckoutfall (seedad mulberry32)
  A.getWegovyMonteCarlo = function(entries, wegovyProtocol, goalWeight) {
    if (!wegovyProtocol) return null;
    var wgStart = wegovyProtocol.start_date;
    var respEntries = wgStart ? entries.filter(function(e){return e.date>=wgStart;}).slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);}) : [];
      if (respEntries.length < 14 || !entries.length) return null;
      var wkMap = {};
      respEntries.forEach(function(e){ var wk = A.getWeekNumber(e.date); (wkMap[wk] = wkMap[wk] || []).push(e.weight); });
      var wks = Object.keys(wkMap).sort();
      if (wks.length < 5) return null;
      var avgs = wks.map(function(k){ var a = wkMap[k]; return a.reduce(function(x,y){ return x+y; },0)/a.length; });
      // Veckonycklarna är måndagsdatum. Saknas veckor (t.ex. period utan våg)
      // ligger två poster flera veckor isär — då måste deltat delas på antalet
      // veckor som faktiskt passerat, annars bokförs en flerveckorsnedgång som
      // en enda veckas och bootstrappen blir för optimistisk.
      var deltas = [];
      for (var i = 1; i < avgs.length; i++) {
        var gapWks = Math.round((new Date(wks[i]) - new Date(wks[i-1])) / (7*86400000)) || 1;
        if (gapWks > 4) continue;                 // för långt hopp — säger inget om veckotakt
        deltas.push((avgs[i]-avgs[i-1]) / gapWks);
      }
      deltas = deltas.slice(-12);
      if (deltas.length < 4) return null;
      var lastW = respEntries[respEntries.length-1].weight;
      if (lastW <= goalWeight) return null;
      var tD = new Date();
      var tstr = tD.getFullYear()+''+String(tD.getMonth()+1).padStart(2,'0')+String(tD.getDate()).padStart(2,'0');
      var rnd = A.mulberry32(parseInt(tstr) || 42);
      var sims = 2000, horizon = 156, arrivals = [];
      for (var s = 0; s < sims; s++) {
        var w = lastW, t = null;
        for (var k = 1; k <= horizon; k++) {
          w += deltas[Math.floor(rnd()*deltas.length)];
          if (w <= goalWeight) { t = k; break; }
        }
        if (t != null) arrivals.push(t);
      }
      var pReach = arrivals.length/sims;
      if (!arrivals.length) return { pReach: 0, nDeltas: deltas.length };
      arrivals.sort(function(a,b){ return a-b; });
      var q = function(p){ return arrivals[Math.min(arrivals.length-1, Math.floor(p*arrivals.length))]; };
      var dt = function(wk){ var d = new Date(); d.setDate(d.getDate()+wk*7); return d.toLocaleDateString('sv-SE',{month:'long',year:'numeric'}); };
      return { pReach: Math.round(pReach*100), p50: q(0.5), d10: dt(q(0.1)), d50: dt(q(0.5)), d90: dt(q(0.9)), nDeltas: deltas.length };
  };
  // Injektionscykeln: mönster per dag efter dos
  A.getWegovyCycle = function(entries, ouraData, dayLogs, wegovyDoses) {
    if (!wegovyDoses) return null;
    var dosesAsc = wegovyDoses.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
      if (dosesAsc.length < 3) return null;
      var addDaysStr = function(ds, n){ var dd = new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear() + '-' + String(dd.getMonth()+1).padStart(2,'0') + '-' + String(dd.getDate()).padStart(2,'0'); };
      var wBD = {}, mBD = {}, sBD = {};
      entries.forEach(function(e){ wBD[e.date] = e.weight; if (e.mood) mBD[e.date] = e.mood; });
      ouraData.forEach(function(d){ if (d.sleep_score != null) sBD[d.date] = d.sleep_score; });
      var offsets = [];
      for (var o = 0; o < 7; o++) offsets.push({ o: o, dw: [], mood: [], sleep: [], aptit: [], illa: [] });
      dosesAsc.forEach(function(d){
        for (var o = 0; o < 7; o++) {
          var day = addDaysStr(d.date, o), next = addDaysStr(d.date, o+1);
          if (wBD[day] != null && wBD[next] != null) offsets[o].dw.push(wBD[next] - wBD[day]);
          if (mBD[day] != null) offsets[o].mood.push(mBD[day]);
          if (sBD[day] != null) offsets[o].sleep.push(sBD[day]);
          var dl = dayLogs[day];
          if (dl && dl.aptit != null) offsets[o].aptit.push(dl.aptit);
          if (dl && dl.illamaende != null) offsets[o].illa.push(dl.illamaende);
        }
      });
      var avg = function(a){ return a.length ? a.reduce(function(x,y){ return x+y; },0)/a.length : null; };
      var rows = offsets.map(function(x){ return { o: x.o, dw: avg(x.dw), nDw: x.dw.length, mood: avg(x.mood), sleep: avg(x.sleep), aptit: avg(x.aptit), illa: avg(x.illa) }; });
      if (!rows.some(function(r){ return r.dw != null && r.nDw >= 3; })) return null;
      var withDw = rows.filter(function(r){ return r.dw != null; });
      var bestDay = withDw.length ? withDw.reduce(function(p,c){ return c.dw < p.dw ? c : p; }) : null;
      var worstDay = withDw.length ? withDw.reduce(function(p,c){ return c.dw > p.dw ? c : p; }) : null;
      return { rows: rows, bestDay: bestDay, worstDay: worstDay, nDoses: dosesAsc.length };
  };
  // Kroppsbatteri vs Ouras dagsform — samvariation (Samband-kortet i Oura-vyn).
  // Samma formel som getBodyBattery men över upp till 120 dagar, parat med dagsform_score.
  A.getBatteryVsForm = function(ouraData, workouts, dayLogs) {
    if (!ouraData || ouraData.length < 20) return null;
    var base = function(key){ var v = ouraData.slice(0,30).map(function(d){ return d[key]; }).filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
    var hrvB = base('hrv_avg'), rhrB = base('resting_hr');
    var trainByDate = {}; (workouts || []).forEach(function(w){ trainByDate[w.date] = (trainByDate[w.date]||0) + w.duration; });
    var clamp = function(v,lo,hi){ return Math.max(lo, Math.min(hi, v)); };
    var points = [];
    ouraData.slice(0, 120).forEach(function(d){
      if (d.sleep_score == null || d.dagsform_score == null) return;
      var v = 50 + (d.sleep_score - 70) * 0.8;
      if (d.hrv_avg != null && hrvB) v += clamp((d.hrv_avg - hrvB)/hrvB*60, -15, 15);
      if (d.resting_hr != null && rhrB) v += -clamp((d.resting_hr - rhrB)*2, -10, 10);
      if (d.stress_high_min != null) v += -clamp(d.stress_high_min*0.1, 0, 20);
      v += -clamp((trainByDate[d.date]||0)*0.08, 0, 10);
      var dl = (dayLogs || {})[d.date];
      if (dl && dl.alkohol) v += -clamp(dl.alkohol*5, 0, 20);
      if (dl && dl.sjuk) v -= 15;
      points.push({ x: Math.round(clamp(v, 0, 100)), y: d.dagsform_score, date: d.date });
    });
    if (points.length < 15) return null;
    var r = A.calcPearson(points.map(function(p){ return [p.x, p.y]; }));
    if (r == null) return null;
    return { points: points, r: parseFloat(r.toFixed(2)), n: points.length };
  };
  // ── OURA-VYNS MOTORER (rena, memoiseras i appen) ─────────────────────────────
  // Hälsoflaggor, kroppslarm, baslinjer (7d vs 30d), trender & rekord
  A.getOuraHealth = function(ouraData) {
    if (!ouraData || !ouraData.length) return null;
    var oAvg = function(arr,key){ var v=arr.map(function(d){return d[key];}).filter(function(x){return x!=null;}); return v.length?v.reduce(function(a,b){return a+b;},0)/v.length:null; };
    var last7 = ouraData.slice(0,7), prior30 = ouraData.slice(7,37), prev7 = ouraData.slice(7,14);
    var flags = [];
    // Hur många av senaste 7 dagarna som avviker (varaktighet)
    var devDays = function(key, test) {
      var base = oAvg(prior30, key);
      if (base == null) return { base: null, days: 0 };
      var n = 0;
      last7.forEach(function(d){ if (d[key] != null && test(d[key], base)) n++; });
      return { base: base, days: n };
    };
    var durTxt = function(n){ return n >= 2 ? ' Pågått ' + n + ' av senaste 7 dagarna.' : ''; };
    var hrv7=oAvg(last7,'hrv_avg'), hrvBase=oAvg(prior30,'hrv_avg');
    var hrvDev = devDays('hrv_avg', function(v,b){ return v < b*0.8; });
    if(hrv7!=null && hrvBase!=null && hrv7 < hrvBase*0.8) flags.push({lvl:'warn',icon:'💔',key:'hrv',text:'HRV ligger '+Math.round((1-hrv7/hrvBase)*100)+'% under din 30-dagarsnivå ('+Math.round(hrv7)+' vs '+Math.round(hrvBase)+' ms).'+durTxt(hrvDev.days)});
    var rhr7=oAvg(last7,'resting_hr'), rhrBase=oAvg(prior30,'resting_hr');
    var rhrDev = devDays('resting_hr', function(v,b){ return v > b+4; });
    if(rhr7!=null && rhrBase!=null && rhr7 > rhrBase+4) flags.push({lvl:'warn',icon:'❤️',key:'rhr',text:'Vilopulsen är förhöjd ('+Math.round(rhr7)+' vs '+Math.round(rhrBase)+' i snitt).'+durTxt(rhrDev.days)});
    var tempSpike = ouraData.slice(0,3).find(function(d){return d.temp_dev!=null && d.temp_dev>=0.5;});
    if(tempSpike) flags.push({lvl:'warn',icon:'🌡️',key:'temp',text:'Förhöjd kroppstemperatur (+'+tempSpike.temp_dev+'°) senaste dygnen — kan vara stress eller begynnande infektion.'});
    var lowSpo2 = ouraData.slice(0,7).find(function(d){return d.spo2_avg!=null && d.spo2_avg<94;});
    if(lowSpo2) flags.push({lvl:'info',icon:'🫁',text:'Låg syresättning en natt ('+lowSpo2.spo2_avg+'%).'});
    var poorSleep = ouraData.slice(0,5).filter(function(d){return d.sleep_score!=null && d.sleep_score<70;});
    if(poorSleep.length>=3) flags.push({lvl:'info',icon:'😴',text:poorSleep.length+' av senaste 5 nätterna under sömnpoäng 70.'});
    var br7=oAvg(last7,'breath_avg'), brBase=oAvg(prior30,'breath_avg');
    var brDev = devDays('breath_avg', function(v,b){ return v > b+1.5; });
    if(br7!=null && brBase!=null && br7 > brBase+1.5) flags.push({lvl:'warn',icon:'🫁',key:'breath',text:'Andningsfrekvensen i sömn är förhöjd ('+br7.toFixed(1)+' vs '+brBase.toFixed(1)+' andetag/min) — kan tyda på stress eller begynnande infektion.'+durTxt(brDev.days)});
    var shr7=oAvg(last7,'avg_hr_sleep'), shrBase=oAvg(prior30,'avg_hr_sleep');
    if(shr7!=null && shrBase!=null && shr7 > shrBase+4) flags.push({lvl:'warn',icon:'💓',key:'shr',text:'Sömnpulsen ligger högre än vanligt ('+Math.round(shr7)+' vs '+Math.round(shrBase)+' slag/min i snitt).'});
    var eff7=oAvg(last7,'sleep_efficiency');
    if(eff7!=null && eff7 < 80) flags.push({lvl:'info',icon:'🛏️',text:'Sömneffektiviteten har varit låg ('+Math.round(eff7)+'%) — mycket vaken tid i sängen.'});
    // Kroppslarm: flera fysiologiska mått avviker samtidigt (senaste 3 dygnen)
    var bodyAlarm = (function(){
      var last3 = ouraData.slice(0,3);
      if (last3.length < 2) return null;
      var a3 = function(key){ var v=last3.map(function(d){return d[key];}).filter(function(x){return x!=null;}); return v.length?v.reduce(function(a,b){return a+b;},0)/v.length:null; };
      var hits = [];
      var t3 = a3('temp_dev'); if (t3 != null && t3 >= 0.3) hits.push('temperatur');
      var r3 = a3('resting_hr'); if (r3 != null && rhrBase != null && r3 > rhrBase + 3) hits.push('vilopuls');
      var b3 = a3('breath_avg'); if (b3 != null && brBase != null && b3 > brBase + 1) hits.push('andning');
      var h3 = a3('hrv_avg'); if (h3 != null && hrvBase != null && h3 < hrvBase * 0.82) hits.push('HRV');
      return hits.length >= 2 ? hits : null;
    })();
    // Baslinjetabell: 7 dagar vs 30 dagar
    var baselineRows = [
      ['💗 HRV', hrv7, hrvBase, ' ms', 'up'],
      ['❤️ Vilopuls', rhr7, rhrBase, '', 'down'],
      ['💓 Sömnpuls', shr7, shrBase, '', 'down'],
      ['🫁 Andning', br7, brBase, ' /min', 'down'],
      ['🛏️ Sömneffektivitet', eff7, oAvg(prior30,'sleep_efficiency'), '%', 'up'],
      ['🌙 Sömnpoäng', oAvg(last7,'sleep_score'), oAvg(prior30,'sleep_score'), '', 'up']
    ].filter(function(r){ return r[1] != null && r[2] != null; });
    var trendMetrics = [{key:'sleep_score',name:'Sömnpoäng',better:'up'},{key:'hrv_avg',name:'HRV',better:'up'},{key:'resting_hr',name:'Vilopuls',better:'down'},{key:'steps',name:'Steg',better:'up'}];
    var trends = trendMetrics.map(function(m){ var a=oAvg(last7,m.key), b=oAvg(prev7,m.key); if(a==null||b==null) return null; return {name:m.name, now:Math.round(a), diff:a-b, better:m.better}; }).filter(function(x){return x;});
    var maxBy=function(key){ var a=ouraData.filter(function(d){return d[key]!=null;}); return a.length?a.reduce(function(p,c){return c[key]>p[key]?c:p;}):null; };
    var minBy=function(key){ var a=ouraData.filter(function(d){return d[key]!=null;}); return a.length?a.reduce(function(p,c){return c[key]<p[key]?c:p;}):null; };
    var recBestSleep=maxBy('sleep_score'), recMaxHrv=maxBy('hrv_avg'), recMinRhr=minBy('resting_hr'), recMaxSteps=maxBy('steps');
    return { flags: flags, bodyAlarm: bodyAlarm, baselineRows: baselineRows, trends: trends,
      records: { bestSleep: recBestSleep, maxHrv: recMaxHrv, minRhr: recMinRhr, maxSteps: recMaxSteps } };
  };
  // Veckocoach (regelbaserad sammanfattning)
  A.getOuraCoach = function(ouraData, entries, stepGoal) {
    var oAvg = function(arr,key){ var v=arr.map(function(d){return d[key];}).filter(function(x){return x!=null;}); return v.length?v.reduce(function(a,b){return a+b;},0)/v.length:null; };
    var last7 = ouraData.slice(0,7), prev7 = ouraData.slice(7,14);
      if(last7.length<3) return null;
      var sleepNow=oAvg(last7,'sleep_score'), hrvNow=oAvg(last7,'hrv_avg'), hrvPrev=oAvg(prev7,'hrv_avg');
      var stepsNow=oAvg(last7,'steps'), stressNow=oAvg(last7,'stress_high_min');
      var rc=entries.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);}).filter(function(e){ return (new Date() - new Date(e.date)) <= 7*86400000; });
      var viktChange = rc.length>=2 ? rc[rc.length-1].weight - rc[0].weight : null;
      var parts=[], tips=[], tone='mixed';
      if(sleepNow!=null){
        if(sleepNow>=80) parts.push('Sömnen har varit stark (snitt ' + Math.round(sleepNow) + ').');
        else if(sleepNow>=70) parts.push('Sömnen har varit okej (snitt ' + Math.round(sleepNow) + ').');
        else { parts.push('Sömnen har varit låg (snitt ' + Math.round(sleepNow) + ').'); tips.push('Prioritera läggtiden — sikta på 7–8 h och samma tid varje kväll.'); }
      }
      if(hrvNow!=null && hrvPrev!=null){
        if(hrvNow < hrvPrev*0.9){ parts.push('Återhämtningen är på väg ned — HRV har sjunkit mot veckan innan.'); tips.push('Lägg in en lugn dag eller extra vila innan nästa hårda pass.'); tone='tough'; }
        else if(hrvNow > hrvPrev*1.1){ parts.push('Återhämtningen ser stark ut — HRV har stigit.'); if(tone!=='tough') tone='good'; }
      }
      if(stepsNow!=null){
        if(stepsNow<stepGoal*0.875){ parts.push('Aktiviteten har varit låg (' + Math.round(stepsNow).toLocaleString('sv-SE') + ' steg/dag).'); tips.push('Lägg till en extra 20-minuterspromenad om dagen.'); }
        else if(stepsNow>=10000) parts.push('Bra aktivitetsnivå (' + Math.round(stepsNow).toLocaleString('sv-SE') + ' steg/dag).');
      }
      if(viktChange!=null){
        // Rimlighetsspärr: mer än 4 kg på en vecka är fysiologiskt orimligt och
        // beror nästan alltid på en felinmatad vikt eller ett felaktigt datum.
        // Då rapporteras det som ett datafel — inte som en trend.
        if(Math.abs(viktChange) > 4){
          var lo = Math.min.apply(null, rc.map(function(e){ return e.weight; }));
          var hi = Math.max.apply(null, rc.map(function(e){ return e.weight; }));
          parts.push('Viktdatan för denna vecka ser fel ut (' + lo.toFixed(1) + '–' + hi.toFixed(1) + ' kg på ' + rc.length + ' mätningar) — kontrollera om någon mätning fått fel värde eller datum.');
          tips.push('Öppna Historik och rätta mätningen som sticker ut.');
        }
        else if(viktChange<=-0.3){ parts.push('Vikten är på väg ned (' + viktChange.toFixed(1) + ' kg denna vecka) — åt rätt håll.'); if(tone!=='tough') tone='good'; }
        else if(viktChange>=0.3){ parts.push('Vikten gick upp lite (+' + viktChange.toFixed(1) + ' kg) — ofta vätska, men håll koll.'); }
        else parts.push('Vikten ligger stabil denna vecka.');
      }
      if(stressNow!=null && stressNow>120) tips.push('Höga stressnivåer — lägg in andningspauser eller en kort promenad mitt på dagen.');
      if(!tips.length) tips.push('Fortsätt som du gör — det funkar.');
      var headline = tone==='good'?'Stark vecka 💪' : tone==='tough'?'Kroppen behöver vila 🛌' : 'Stabil vecka 👍';
      return { headline:headline, paragraph:parts.join(' '), tips:tips.slice(0,3), tone:tone };
  };
  // Samband: Oura-mått vs nästa dags viktförändring
  A.getOuraWeightCorr = function(ouraData, entries) {
    var wByDate = {};
    entries.forEach(function(e){ wByDate[e.date] = e.weight; });
    var addDays = function(ds,n){ var dd=new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
    
    var sambandMetrics = [
      {key:'sleep_score',name:'Sömnpoäng',up:'bättre sömn'},
      {key:'hrv_avg',name:'HRV',up:'högre HRV'},
      {key:'dagsform_score',name:'Dagsform',up:'bättre dagsform'},
      {key:'resting_hr',name:'Vilopuls',up:'högre vilopuls'},
      {key:'steps',name:'Steg',up:'fler steg'},
      {key:'total_cal',name:'Kalorier (tot)',up:'fler kalorier'},
      {key:'stress_high_min',name:'Stress',up:'mer stress'},
      {key:'sleep_efficiency',name:'Sömneffektivitet',up:'bättre effektivitet'}
    ];
    var corr = sambandMetrics.map(function(m){
      var pairs=[];
      ouraData.forEach(function(d){ var v=d[m.key]; if(v==null) return; var w0=wByDate[d.date], w1=wByDate[addDays(d.date,1)]; if(w0!=null&&w1!=null) pairs.push([v, parseFloat((w1-w0).toFixed(2))]); });
      return {name:m.name, key:m.key, up:m.up, r:A.calcPearson(pairs), n:pairs.length, pairs:pairs};
    }).filter(function(x){return x.r!=null;}).sort(function(a,b){return Math.abs(b.r)-Math.abs(a.r);});
    var topCorr = corr[0] || null;
    return { corr: corr, topCorr: topCorr };
  };
  // Lag-korrelationsmatris: vad idag påverkar vad imorgon
  A.getOuraLagMatrix = function(ouraData, workouts, entries, dayLogs) {
    var wByDate = {}; entries.forEach(function(e){ wByDate[e.date] = e.weight; });
    var addDays = function(ds,n){ var dd=new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
      var mSleep={}, mHrv={}, mSteps={}, mStress={}, mTrain={}, mMood={};
      ouraData.forEach(function(d){
        if(d.sleep_score!=null) mSleep[d.date]=d.sleep_score;
        if(d.hrv_avg!=null) mHrv[d.date]=d.hrv_avg;
        if(d.steps!=null) mSteps[d.date]=d.steps;
        if(d.stress_high_min!=null) mStress[d.date]=d.stress_high_min;
        mTrain[d.date]=0;
      });
      workouts.forEach(function(w){ mTrain[w.date]=(mTrain[w.date]||0)+w.duration; });
      entries.forEach(function(e){ if(e.mood) mMood[e.date]=e.mood; });
      var mAptit={}, mAlk={};
      var anyAlk = Object.keys(dayLogs).some(function(k){ return dayLogs[k].alkohol != null; });
      Object.keys(dayLogs).forEach(function(k){ if (dayLogs[k].aptit != null) mAptit[k] = dayLogs[k].aptit; });
      if (anyAlk) ouraData.forEach(function(d){ mAlk[d.date] = (dayLogs[d.date] && dayLogs[d.date].alkohol) || 0; });
      var drivers=[['🌙 Sömn',mSleep],['💗 HRV',mHrv],['👟 Steg',mSteps],['🔥 Stress',mStress],['💪 Träning',mTrain],['😊 Humör',mMood]];
      if (Object.keys(mAptit).length >= 8) drivers.push(['🍽️ Aptit', mAptit]);
      if (anyAlk) drivers.push(['🍷 Alkohol', mAlk]);
      var spikDays = Object.keys(dayLogs).filter(function(k){ return dayLogs[k] && dayLogs[k].spikmatta; });
      if (spikDays.length >= 8) { var mSpik={}; ouraData.forEach(function(d){ mSpik[d.date] = (dayLogs[d.date] && dayLogs[d.date].spikmatta) ? 1 : 0; }); drivers.push(['🪡 Spikmatta', mSpik]); }
      var pwDays = Object.keys(dayLogs).filter(function(k){ return dayLogs[k] && dayLogs[k].powerwalk; });
      if (pwDays.length >= 8) { var mPw={}; ouraData.forEach(function(d){ mPw[d.date] = (dayLogs[d.date] && dayLogs[d.date].powerwalk) ? 1 : 0; }); drivers.push(['🚶 Powerwalk', mPw]); }
      var outcomes=[['Humör',mMood],['Sömn',mSleep],['HRV',mHrv],['ViktΔ',null]];
      var cells=drivers.map(function(dr){
        return outcomes.map(function(oc){
          var pairs=[];
          Object.keys(dr[1]).forEach(function(ds){
            var nd=addDays(ds,1), y;
            if(oc[1]===null){ if(wByDate[ds]==null||wByDate[nd]==null) return; y=wByDate[nd]-wByDate[ds]; }
            else { y=oc[1][nd]; if(y==null) return; }
            pairs.push([dr[1][ds], y]);
          });
          return { r: pairs.length>=8 ? A.calcPearson(pairs) : null, n: pairs.length };
        });
      });
      var any=cells.some(function(row){ return row.some(function(c){ return c.r!=null; }); });
      return any ? { drivers: drivers.map(function(d){return d[0];}), outcomes: outcomes.map(function(o){return o[0];}), cells: cells } : null;
  };
  // Sömnregularitet & social jetlag (30 nätter)
  A.getOuraSleepRegularity = function(ouraData) {
      var nights = ouraData.slice(0,30).filter(function(d){ return d.total_sleep_min != null; });
      if (nights.length < 10) return null;
      var mins = nights.map(function(d){ return d.total_sleep_min; });
      var mu = mins.reduce(function(a,b){ return a+b; },0)/mins.length;
      var sd = Math.sqrt(mins.reduce(function(s,v){ return s+Math.pow(v-mu,2); },0)/mins.length);
      var isWkend = function(d){ var dow = new Date(d.date).getDay(); return dow===0 || dow===6; };
      var we = nights.filter(isWkend), wd = nights.filter(function(d){ return !isWkend(d); });
      var avgT = function(a){ return a.length ? a.reduce(function(x,y){ return x+y.total_sleep_min; },0)/a.length : null; };
      var weA = avgT(we), wdA = avgT(wd);
      var jetlag = (weA != null && wdA != null && we.length >= 4) ? Math.round(weA - wdA) : null;
      var grade = sd < 30 ? ['Utmärkt','text-green-600'] : sd < 45 ? ['Bra','text-green-500'] : sd < 60 ? ['Okej','text-amber-500'] : ['Ojämn','text-red-500'];
      return { sd: Math.round(sd), mu: mu, jetlag: jetlag, grade: grade, n: nights.length };
  };
  // Ovanlig natt: percentilrank mot hela historiken
  A.getOuraUnusualNight = function(ouraData) {
    var ouraLatest = ouraData.length > 0 ? ouraData[0] : null;
      if (!ouraLatest || ouraData.length < 30) return [];
      var res = [];
      [['sleep_score','Sömnpoängen','high'],['hrv_avg','HRV:n','high'],['resting_hr','Vilopulsen','low'],['total_sleep_min','Sömntiden','high']].forEach(function(m){
        var vals = ouraData.map(function(d){ return d[m[0]]; }).filter(function(v){ return v != null; });
        var v = ouraLatest[m[0]];
        if (v == null || vals.length < 30) return;
        var below = vals.filter(function(x){ return x < v; }).length;
        var pct = below / vals.length * 100;
        if (pct >= 92) res.push({ t: m[1] + ' i natt var bland dina ' + Math.max(1, Math.round(100-pct)) + '% högsta någonsin', good: m[2] === 'high' });
        else if (pct <= 8) res.push({ t: m[1] + ' i natt var bland dina ' + Math.max(1, Math.round(pct)) + '% lägsta någonsin', good: m[2] === 'low' });
      });
      return res;
  };
  // Läggtid & kronotyp
  A.getOuraBedtime = function(ouraData) {
      var nights = ouraData.filter(function(d){ return d.bedtime_start; }).slice(0, 90);
      if (nights.length < 7) return null;
      // Minuter sedan midnatt, +24h om före kl 12 (så 23:30=1410, 00:30=1470)
      var toMin = function(iso){ var dt = new Date(iso); var m = dt.getHours()*60 + dt.getMinutes(); return m < 720 ? m + 1440 : m; };
      var fmtT = function(m){ m = Math.round(m) % 1440; return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); };
      var beds = nights.map(function(d){ return { min: toMin(d.bedtime_start), sleep: d.sleep_score, date: d.date }; });
      var mins = beds.map(function(b){ return b.min; });
      var mu = mins.reduce(function(a,b){ return a+b; },0)/mins.length;
      var sd = Math.sqrt(mins.reduce(function(s,v){ return s+Math.pow(v-mu,2); },0)/mins.length);
      var wakes = nights.filter(function(d){ return d.bedtime_end; }).map(function(d){ var dt = new Date(d.bedtime_end); return dt.getHours()*60 + dt.getMinutes(); });
      var wakeMu = wakes.length ? wakes.reduce(function(a,b){ return a+b; },0)/wakes.length : null;
      // Helg vs vardag läggtid (kväll före: fre+lör kväll = helgkväll)
      var isWkendEve = function(iso){ var dow = new Date(iso).getDay(); return dow === 5 || dow === 6; };
      var weB = beds.filter(function(b,i){ return nights[i].bedtime_start && isWkendEve(nights[i].bedtime_start); });
      var wdB = beds.filter(function(b,i){ return nights[i].bedtime_start && !isWkendEve(nights[i].bedtime_start); });
      var avgB = function(a){ return a.length ? a.reduce(function(x,y){ return x+y.min; },0)/a.length : null; };
      var shift = (weB.length >= 3 && wdB.length >= 5) ? Math.round(avgB(weB) - avgB(wdB)) : null;
      // Optimal läggtid: 30-minutersfack, minst 5 nätter, ranka på sömnpoäng
      var buckets = {};
      beds.forEach(function(b){ if (b.sleep == null) return; var k = Math.floor(b.min/30)*30; (buckets[k] = buckets[k] || []).push(b.sleep); });
      var bRows = Object.keys(buckets).filter(function(k){ return buckets[k].length >= 5; }).map(function(k){
        return { from: fmtT(parseInt(k)), to: fmtT(parseInt(k)+30), avg: buckets[k].reduce(function(a,b){ return a+b; },0)/buckets[k].length, n: buckets[k].length };
      }).sort(function(a,b){ return b.avg - a.avg; });
      return { n: nights.length, avgBed: fmtT(mu), sd: Math.round(sd), avgWake: wakeMu != null ? fmtT(wakeMu) : null,
        midpoint: wakeMu != null ? fmtT((mu + (wakeMu + 1440))/2) : null, shift: shift,
        best: bRows[0] || null, worst: bRows.length > 1 ? bRows[bRows.length-1] : null, buckets: bRows };
  };
  // Aktivitetsbalans (30 dagar)
  A.getOuraActivityBalance = function(ouraData) {
      var days = ouraData.slice(0, 30).filter(function(d){ return d.sedentary_min != null; });
      if (days.length < 7) return null;
      var avg = function(key){ var v = days.map(function(d){ return d[key]; }).filter(function(x){ return x != null; }); return v.length ? v.reduce(function(a,b){ return a+b; },0)/v.length : null; };
      var hi = avg('high_act_min'), me = avg('med_act_min'), lo = avg('low_act_min'), sed = avg('sedentary_min');
      var alerts = avg('inactivity_alerts'), met = avg('met_min');
      // Stillasittande vs samma natts sömn
      var pairs = [];
      ouraData.forEach(function(d){
        if (d.sedentary_min == null) return;
        var next = ouraData.find(function(x){ return x.date === (function(){ var dd = new Date(d.date); dd.setDate(dd.getDate()+1); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); })(); });
        if (next && next.sleep_score != null) pairs.push([d.sedentary_min, next.sleep_score]);
      });
      var rSed = A.calcPearson(pairs);
      return { n: days.length, hi: hi, me: me, lo: lo, sed: sed, alerts: alerts, met: met, rSed: rSed, nSed: pairs.length };
  };
  // Långsiktiga mått (senaste värde)
  A.getOuraLongTerm = function(ouraData) {
      var latestOf = function(key){ var d = ouraData.find(function(x){ return x[key] != null; }); return d ? { v: d[key], date: d.date } : null; };
      var res = { resilience: latestOf('resilience'), vo2: latestOf('vo2max'), cardio: latestOf('cardio_age') };
      return (res.resilience || res.vo2 || res.cardio) ? res : null;
  };
  // Sömnbanken: ackumulerad skuld/överskott 14 nätter
  A.getOuraSleepBank = function(ouraData, sleepNeed) {
      var nights = ouraData.slice(0, 14).filter(function(d){ return d.total_sleep_min != null; });
      if (nights.length < 7) return null;
      var need = sleepNeed || 450;
      var balance = nights.reduce(function(s,d){ return s + (d.total_sleep_min - need); }, 0);
      var bars = nights.slice().reverse().map(function(d){ return { date: d.date, diff: d.total_sleep_min - need }; });
      var payback = balance < 0 ? Math.ceil(Math.abs(balance) / 60) : null;
      return { balance: Math.round(balance), bars: bars, need: need, n: nights.length, payback: payback };
  };
  // Dagsljus & säsong (astronomisk beräkning, inget API)
  // ── ALGORITHM: Topp-signaler v2 — rankar dagens viktigaste avvikelser ──
  // Rankar på (a) hur mycket måttet avviker från DIN baslinje, (b) momentum
  // (förvärras/återhämtar), (c) konfidens (hur mycket data signalen vilar på).
  // Deduplicerar på mått, inte rubrik — HRV kan aldrig visas två gånger.
  // ── Mål & prognos för kroppsmått ────────────────────────────────────────
  // Målen är cm-nivåer användaren satt själv. Prognosen är en OLS-regression av
  // måttet mot tid (veckor) — inte "senaste minus första", som blir extremt
  // brusigt när en enskild söndagsmätning råkar bli snedmätt. Vi projicerar bara
  // framåt när takten faktiskt pekar mot målet; annars säger vi det rent ut
  // istället för att låtsas att ett måldatum finns.
  A.MATT_MAL = { midja: 79, brost: 95, lar: 54, vad: 37.5 }; // arm mäts men är inget mål (Davids val 22/12)
  A.MATT_HORISONT_V = 26;   // projicerar max ett halvår framåt — bortom det är takten ren fantasi
  A.getMattMal = function(dayLogs, mkeys, mal, horisontVeckor) {
    mal = mal || A.MATT_MAL;
    var HOR = horisontVeckor || A.MATT_HORISONT_V;
    var VECKA = 7 * 86400000;
    var out = [];
    (mkeys || []).forEach(function(m) {
      var key = m[0], pts = [];
      Object.keys(dayLogs).sort().forEach(function(d) {
        var v = dayLogs[d][key];
        if (v != null && v !== '' && !isNaN(+v)) pts.push({ t: new Date(d).getTime(), v: +v });
      });
      if (!pts.length) return;
      var start = pts[0], nu = pts[pts.length - 1];
      var target = (mal[key] == null ? null : +mal[key]);
      var o = {
        key: key, name: m[1], color: m[2], n: pts.length,
        start: start.v, startT: start.t, nu: nu.v, nuT: nu.t,
        spanV: Math.round(((nu.t - start.t) / VECKA) * 10) / 10,
        mal: target
      };
      if (target == null) { out.push(o); return; }

      // riktning: -1 = målet ligger under startvärdet (minska), +1 = öka
      var riktning = target < start.v ? -1 : 1;
      o.riktning = riktning;
      o.klar = riktning < 0 ? (nu.v <= target) : (nu.v >= target);
      o.kvar = Math.round(Math.abs(nu.v - target) * 10) / 10;

      var total = Math.abs(start.v - target);
      var gjort = (start.v - nu.v) * -riktning;   // positivt = rört sig mot målet
      o.total = Math.round(total * 10) / 10;
      o.gjort = Math.round(gjort * 10) / 10;
      o.pct = total > 0 ? Math.max(-1, Math.min(1, gjort / total)) : 1;

      // takt: OLS när vi har ≥3 punkter, annars rå lutning mellan ändpunkterna
      var lut = null;
      if (pts.length >= 3) {
        var t0 = pts[0].t, n = pts.length, sx = 0, sy = 0, sxy = 0, sxx = 0, xy = [];
        pts.forEach(function(p) {
          var x = (p.t - t0) / VECKA;
          sx += x; sy += p.v; sxy += x * p.v; sxx += x * x; xy.push([x, p.v]);
        });
        var den = n * sxx - sx * sx;
        if (den) lut = (n * sxy - sx * sy) / den;
        o.r = A.calcPearson(xy);
      } else if (pts.length === 2) {
        var wk = (nu.t - start.t) / VECKA;
        if (wk > 0) lut = (nu.v - start.v) / wk;
      }
      o.takt = lut == null ? null : Math.round(lut * 100) / 100;   // cm per vecka, tecknat

      // konfidens: få mätningar eller kort spann → säg det istället för att låta säker
      o.konf = (pts.length < 4 || o.spanV < 3) ? 'svag' : (pts.length < 7 ? 'ok' : 'bra');

      if (o.klar) { o.status = 'klar'; out.push(o); return; }
      if (lut == null || Math.abs(lut) < 0.02) { o.status = 'platt'; out.push(o); return; }
      if ((lut < 0 ? -1 : 1) !== riktning) { o.status = 'felriktning'; out.push(o); return; }

      var veckorKvar = o.kvar / Math.abs(lut);
      o.veckorKvar = Math.round(veckorKvar * 10) / 10;
      if (veckorKvar > HOR) {
        o.status = 'bortom';
        o.projT = nu.t + HOR * VECKA;
        o.projV = Math.round((nu.v + lut * HOR) * 10) / 10;
      } else {
        o.status = 'pa_vag';
        o.projT = nu.t + veckorKvar * VECKA;
        o.projV = target;
        o.malDatum = new Date(o.projT);
      }
      out.push(o);
    });
    return out;
  };
  // ── Återhämtningsprojektet: HRV & vilopuls mot de egna insatserna ───────
  // Oura daterar en natt efter morgonen den slutar. En insats som taggas på dag
  // d syns därför i natten som får datum d+1 — därav lag 1 överallt här.
  // Jämförelsen "med tagg vs utan tagg" görs BARA inom perioden efter första
  // taggen, annars jämförs dagens kropp med en kropp från ett halvår sedan och
  // hela Wegovy-resan läcker in i effekten.
  A.RECOVERY_METRICS = [
    { key: 'hrv_avg', name: 'HRV', unit: ' ms', bra: 1 },
    { key: 'resting_hr', name: 'Vilopuls', unit: '', bra: -1 }
  ];
  A.RECOVERY_TAGS = [
    { key: 'powerwalk', name: '🚶 Powerwalk' },
    { key: 'spikmatta', name: '🪡 Spikmatta' },
    { key: 'yoga', name: '🧘 Yoga' }
  ];
  A.getRecovery = function(ouraData, dayLogs, trendDagar) {
    if (!ouraData || ouraData.length < 14) return null;
    dayLogs = dayLogs || {};
    var DAG = 86400000;
    var addDays = function(ds, n){ var dd = new Date(ds); dd.setDate(dd.getDate()+n); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); };
    var byDate = {}; ouraData.forEach(function(d){ byDate[d.date] = d; });
    var dates = Object.keys(byDate).sort();                    // stigande
    var senaste = dates[dates.length-1];
    var TREND = trendDagar || 60;

    var snitt = function(arr){ return arr.length ? arr.reduce(function(a,b){return a+b;},0)/arr.length : null; };
    var r1 = function(v){ return v == null ? null : Math.round(v*10)/10; };
    var vals = function(key, from, to){
      var out = [];
      dates.forEach(function(ds){
        if (from && ds < from) return;
        if (to && ds > to) return;
        var v = byDate[ds][key];
        if (v != null && !isNaN(v)) out.push(+v);
      });
      return out;
    };

    var metrics = A.RECOVERY_METRICS.map(function(m){
      var senasteV = null;
      for (var i = dates.length-1; i >= 0; i--) { var v = byDate[dates[i]][m.key]; if (v != null) { senasteV = +v; break; } }
      var fran7 = addDays(senaste, -6), fran30 = addDays(senaste, -29), franT = addDays(senaste, -(TREND-1));
      var v7 = vals(m.key, fran7), v30 = vals(m.key, fran30), vT = [];
      dates.forEach(function(ds){
        if (ds < franT) return;
        var v = byDate[ds][m.key];
        if (v != null && !isNaN(v)) vT.push([ (new Date(ds) - new Date(franT)) / (7*DAG), +v ]);
      });
      var lut = null;
      if (vT.length >= 10) {
        var n = vT.length, sx=0, sy=0, sxy=0, sxx=0;
        vT.forEach(function(p){ sx+=p[0]; sy+=p[1]; sxy+=p[0]*p[1]; sxx+=p[0]*p[0]; });
        var den = n*sxx - sx*sx;
        if (den) lut = (n*sxy - sx*sy)/den;
      }
      // brusgräns: en lutning mindre än 5 % av spridningen per vecka är inte en trend
      var sd = null;
      if (vT.length >= 10) {
        var mv = snitt(vT.map(function(p){ return p[1]; }));
        sd = Math.sqrt(snitt(vT.map(function(p){ return (p[1]-mv)*(p[1]-mv); })));
      }
      var riktning = 'platt';
      if (lut != null && sd && Math.abs(lut) > sd * 0.08) riktning = ((lut > 0 ? 1 : -1) === m.bra) ? 'battre' : 'samre';
      return { key: m.key, name: m.name, unit: m.unit, bra: m.bra, nu: r1(senasteV),
               snitt7: r1(snitt(v7)), snitt30: r1(snitt(v30)),
               trendPerV: lut == null ? null : Math.round(lut*100)/100, riktning: riktning, nTrend: vT.length, trendDagar: TREND };
    });

    var taggar = A.RECOVERY_TAGS.map(function(t){
      var taggade = Object.keys(dayLogs).filter(function(k){ return dayLogs[k] && dayLogs[k][t.key]; }).sort();
      if (!taggade.length) return null;
      var start = taggade[0];
      var effekt = A.RECOVERY_METRICS.map(function(m){
        var med = [], utan = [];
        dates.forEach(function(ds){
          if (ds <= start) return;                       // bara perioden efter start
          var v = byDate[ds][m.key];
          if (v == null) return;
          var dagFore = addDays(ds, -1);
          if (dayLogs[dagFore] && dayLogs[dagFore][t.key]) med.push(+v); else utan.push(+v);
        });
        if (med.length < 5 || utan.length < 5) return { key: m.key, name: m.name, unit: m.unit, svag: true, n1: med.length, n0: utan.length };
        var mm = snitt(med), mu = snitt(utan);
        return { key: m.key, name: m.name, unit: m.unit, med: r1(mm), utan: r1(mu),
                 diff: Math.round((mm-mu)*10)/10, battre: ((mm-mu > 0 ? 1 : -1) === m.bra), n1: med.length, n0: utan.length };
      });
      var foreEfter = A.RECOVERY_METRICS.map(function(m){
        var fore = vals(m.key, addDays(start, -14), addDays(start, -1));
        var efter = vals(m.key, addDays(senaste, -13), senaste);
        if (fore.length < 5 || efter.length < 5) return { key: m.key, svag: true };
        var f = snitt(fore), e = snitt(efter);
        return { key: m.key, name: m.name, unit: m.unit, fore: r1(f), efter: r1(e),
                 diff: Math.round((e-f)*10)/10, battre: ((e-f > 0 ? 1 : -1) === m.bra), nFore: fore.length, nEfter: efter.length };
      });
      return { key: t.key, name: t.name, start: start, dagar: taggade.length,
               dagarSedanStart: Math.round((new Date(senaste) - new Date(start)) / DAG),
               effekt: effekt, foreEfter: foreEfter };
    }).filter(function(x){ return x; });

    return { metrics: metrics, taggar: taggar, senaste: senaste,
             start: taggar.length ? taggar.map(function(t){ return t.start; }).sort()[0] : null };
  };
  A.getTopSignals = function(ctx) {
    ctx = ctx || {};
    var oh = ctx.ouraHealth, sb = ctx.sleepBank, sr = ctx.sleepReg;
    var od = ctx.ouraData || [], dl = ctx.dayLogs || {}, ent = ctx.entries || [];
    var out = [];
    var push = function(o){
      o.conf = o.n == null ? 1 : (o.n < 8 ? 0.65 : o.n < 14 ? 0.8 : o.n < 30 ? 0.92 : 1);
      o.score = o.score * o.conf;
      out.push(o);
    };
    var avg = function(a){ var v = a.filter(function(x){ return x != null; }); return v.length ? v.reduce(function(x,y){ return x+y; },0)/v.length : null; };

    // Momentum: hur många dygn i rad avviker måttet, och är det på väg åt rätt håll?
    var momentum = function(key, isBad) {
      var streak = 0;
      for (var i = 0; i < od.length && i < 14; i++) {
        var v = od[i][key];
        if (v == null) break;
        if (isBad(v)) streak++; else break;
      }
      var recent = od.slice(0,2).map(function(d){ return d[key]; });
      var prior = od.slice(2,5).map(function(d){ return d[key]; });
      var a = avg(recent), b = avg(prior), dir = null;
      if (a != null && b != null && b !== 0) {
        var chg = (a - b) / Math.abs(b);
        if (Math.abs(chg) >= 0.03) dir = chg > 0 ? 'up' : 'down';
      }
      return { streak: streak, dir: dir };
    };
    var momTxt = function(m, betterDir) {
      var t = [];
      if (m.streak >= 2) t.push(m.streak + ' dygn i rad');
      if (m.dir) t.push(m.dir === betterDir ? 'men vänder åt rätt håll' : 'och förvärras');
      return t.length ? ' (' + t.join(', ') + ')' : '';
    };

    // 1) Kroppslarm — flera mått avviker samtidigt
    if (oh && oh.bodyAlarm && oh.bodyAlarm.length) {
      push({ metric:'multi', score: 100, sev: 'alert', icon: '🚨', title: 'Kroppslarm',
        text: oh.bodyAlarm.length + ' mått avviker samtidigt mot din baslinje. Det mönstret föregår ofta infektion eller överbelastning.',
        action: 'Ta det lugnt idag och prioritera sömn.' });
    }

    // 2) Hälsoflaggor — med momentum där måttet finns i Oura-serien
    var flagKeyMap = { hrv:['hrv_avg','up'], rhr:['resting_hr','down'], shr:['avg_hr_sleep','down'], breath:['breath_avg','down'], temp:['temp_dev','down'] };
    if (oh && oh.flags) {
      oh.flags.forEach(function(f){
        var mk = f.key ? flagKeyMap[f.key] : null, extra = '';
        if (mk && od.length) {
          var base = avg(od.slice(0,30).map(function(d){ return d[mk[0]]; }));
          if (base != null) {
            var bad = mk[1] === 'up' ? function(v){ return v < base * 0.85; } : function(v){ return v > base * 1.05; };
            extra = momTxt(momentum(mk[0], bad), mk[1] === 'up' ? 'up' : 'down');
          }
        }
        push({ metric: f.key || ('flag' + f.icon), score: f.lvl === 'warn' ? 84 : 46,
          sev: f.lvl === 'warn' ? 'warn' : 'info', icon: f.icon || '⚠️', title: 'Avvikelse',
          text: f.text + extra });
      });
    }

    // 3) Sömnskuld / sömnöverskott
    if (sb && sb.payback != null && sb.payback >= 2) {
      push({ metric:'sleep_debt', score: Math.min(78, 44 + sb.payback * 6), n: sb.n,
        sev: sb.payback >= 5 ? 'warn' : 'info', icon: '😴', title: 'Sömnskuld',
        text: 'Du ligger ' + Math.abs(Math.round(sb.balance/60)) + ' h under ditt sömnbehov de senaste ' + sb.n + ' nätterna.',
        action: 'Lägg dig 30–45 min tidigare de närmaste kvällarna.' });
    } else if (sb && sb.balance != null && sb.balance >= 180) {
      push({ metric:'sleep_debt', score: 38, n: sb.n, sev: 'good', icon: '🛌', title: 'Sömnen i plus',
        text: 'Du ligger ' + Math.round(sb.balance/60) + ' h över ditt sömnbehov senaste ' + sb.n + ' nätterna — bra buffert.' });
    }

    // 4) Största baslinjeavvikelsen (7d vs 30d)
    var rowKey = { '💗 HRV':'hrv', '❤️ Vilopuls':'rhr', '💓 Sömnpuls':'shr', '🫁 Andning':'breath', '🛏️ Sömneffektivitet':'eff', '🌙 Sömnpoäng':'sleep' };
    if (oh && oh.baselineRows && oh.baselineRows.length) {
      var worst = null;
      oh.baselineRows.forEach(function(r){
        var now = r[1], base = r[2], better = r[4];
        if (now == null || base == null || !base) return;
        var rel = (now - base) / Math.abs(base);
        var bad = better === 'up' ? -rel : rel;
        if (bad > 0.04 && (!worst || bad > worst.bad)) worst = { name:r[0], now:now, base:base, unit:r[3], bad:bad };
      });
      if (worst) {
        push({ metric: rowKey[worst.name] || worst.name, score: Math.min(72, 30 + worst.bad * 220), n: 30,
          sev: worst.bad > 0.12 ? 'warn' : 'info', icon: '📉', title: 'Under din baslinje',
          text: worst.name + ' ligger ' + Math.round(worst.bad * 100) + ' % sämre än din 30-dagarsnivå (' +
            (Math.round(worst.now * 10) / 10) + worst.unit + ' mot ' + (Math.round(worst.base * 10) / 10) + worst.unit + ').' });
      }
    }

    // 5) Bästa veckotrenden (positiv kvittens)
    if (oh && oh.trends && oh.trends.length) {
      var best = null;
      oh.trends.forEach(function(t){
        var good = t.better === 'up' ? t.diff : -t.diff;
        var rel = t.now ? good / Math.abs(t.now) : 0;
        if (rel > 0.05 && (!best || rel > best.rel)) best = { t:t, rel:rel };
      });
      if (best) {
        push({ metric:'trend_' + best.t.name, score: 40, n: 14, sev: 'good', icon: '📈', title: 'Går åt rätt håll',
          text: best.t.name + ' är ' + Math.abs(Math.round(best.t.diff * 10) / 10) + ' bättre än förra veckan (nu ' + best.t.now + ').' });
      }
    }

    // 6) Vikt: platå, takt och prognos
    if (ctx.plateau) {
      push({ metric:'weight', score: 66, n: ctx.plateau.days, sev: 'warn', icon: '⚖️', title: 'Viktplatå',
        text: 'Vikten har rört sig under ' + ctx.plateau.range + ' kg på ' + ctx.plateau.days + ' dagar (snitt ' + ctx.plateau.avgWeight + ' kg).',
        action: 'Platåer är normala — håll kursen ett par veckor innan du ändrar något.' });
    } else if (ctx.wegovy && ctx.wegovy.pace != null) {
      var pace = ctx.wegovy.pace;
      if (pace <= -0.2) {
        push({ metric:'weight', score: 42, n: 28, sev: 'good', icon: '⚖️', title: 'Vikten faller stadigt',
          text: 'Takten senaste 4 veckorna är ' + pace + ' kg/vecka' + (ctx.wegovy.forecast ? ' — målvikten om ca ' + ctx.wegovy.forecast.weeks + ' veckor med bibehållen takt.' : '.') });
      } else if (pace > 0.1) {
        push({ metric:'weight', score: 64, n: 28, sev: 'warn', icon: '⚖️', title: 'Vikten vänder uppåt',
          text: 'Takten senaste 4 veckorna är +' + pace + ' kg/vecka.',
          action: 'Kolla om något ändrats i mat, sömn eller aktivitet senaste veckorna.' });
      }
    }

    // 7) WHtR (midja/längd) — mest robusta bukfettsmåttet
    (function(){
      if (!ctx.height) return;
      var wd = Object.keys(dl).filter(function(k){ return dl[k] && dl[k].midja != null; }).sort();
      if (!wd.length) return;
      var latest = dl[wd[wd.length-1]].midja, whtr = latest / ctx.height;
      if (whtr >= 0.5) {
        push({ metric:'whtr', score: 44 + Math.min(20, (whtr - 0.5) * 200), n: wd.length, sev: whtr >= 0.6 ? 'warn' : 'info',
          icon: '📏', title: 'Midja/längd över 0,50',
          text: 'Din WHtR är ' + (Math.round(whtr*100)/100).toFixed(2).replace('.', ',') + ' (midja ' + latest + ' cm). Under 0,50 räknas som sunt bukfett.' });
      } else if (wd.length >= 2) {
        var prev = dl[wd[wd.length-2]].midja;
        if (prev != null && latest < prev) {
          push({ metric:'whtr', score: 36, n: wd.length, sev: 'good', icon: '📏', title: 'Midjan krymper',
            text: 'Midjan är ' + (Math.round((prev - latest)*10)/10) + ' cm mindre än förra mätningen (nu ' + latest + ' cm, WHtR ' + (Math.round(latest/ctx.height*100)/100).toFixed(2).replace('.', ',') + ').' });
        }
      }
    })();

    // 8) Spikmatta — syns den i HRV?
    (function(){
      var sd = Object.keys(dl).filter(function(k){ return dl[k] && dl[k].spikmatta; }).sort();
      if (sd.length < 10) return;
      var start = sd[0];
      var before = od.filter(function(d){ return d.date < start; }).slice(0, 21).map(function(d){ return d.hrv_avg; });
      var after = od.filter(function(d){ return d.date >= start; }).map(function(d){ return d.hrv_avg; });
      var a = avg(after), b = avg(before);
      if (a == null || b == null || !b) return;
      var chg = (a - b) / b;
      if (Math.abs(chg) < 0.05) {
        push({ metric:'spikmatta', score: 34, n: sd.length, sev: 'info', icon: '🪡', title: 'Spikmattan: inget utslag',
          text: sd.length + ' loggade dygn sedan ' + start + '. HRV ligger på ' + Math.round(a) + ' mot ' + Math.round(b) + ' före — ingen tydlig effekt än.' });
      } else {
        push({ metric:'spikmatta', score: 46, n: sd.length, sev: chg > 0 ? 'good' : 'info', icon: '🪡',
          title: chg > 0 ? 'Spikmattan: HRV upp' : 'Spikmattan: HRV ned',
          text: 'HRV är ' + Math.abs(Math.round(chg*100)) + ' % ' + (chg > 0 ? 'högre' : 'lägre') + ' sedan du började (' + Math.round(a) + ' mot ' + Math.round(b) + ' ms, ' + sd.length + ' dygn).' });
      }
    })();

    // 8b) Powerwalk — vilopuls är primärmåttet (svarar snabbare än HRV)
    (function(){
      var pw = Object.keys(dl).filter(function(k){ return dl[k] && dl[k].powerwalk; }).sort();
      if (pw.length < 10) return;
      var start = pw[0];
      var pick = function(arr, key){ return arr.map(function(d){ return d[key]; }); };
      var beforeArr = od.filter(function(d){ return d.date < start; }).slice(0, 28);
      var afterArr = od.filter(function(d){ return d.date >= start; });
      var rhrB = avg(pick(beforeArr,'resting_hr')), rhrA = avg(pick(afterArr,'resting_hr'));
      var hrvB = avg(pick(beforeArr,'hrv_avg')), hrvA = avg(pick(afterArr,'hrv_avg'));
      if (rhrB == null || rhrA == null) return;
      var dRhr = rhrA - rhrB;
      var dHrv = (hrvA != null && hrvB != null) ? hrvA - hrvB : null;
      var hrvTxt = dHrv == null ? '' : ' HRV ' + (dHrv >= 0 ? '+' : '') + (Math.round(dHrv*10)/10) + ' ms.';
      if (dRhr <= -1) {
        push({ metric:'powerwalk', score: 54, n: pw.length, sev: 'good', icon: '🚶', title: 'Powerwalk ger effekt',
          text: 'Vilopulsen är ' + Math.abs(Math.round(dRhr*10)/10) + ' slag lägre sedan du började (' + Math.round(rhrA) + ' mot ' + Math.round(rhrB) + ').' + hrvTxt + ' ' + pw.length + ' loggade dagar.' });
      } else if (dRhr >= 1) {
        push({ metric:'powerwalk', score: 50, n: pw.length, sev: 'info', icon: '🚶', title: 'Powerwalk: vilopulsen stiger än',
          text: 'Vilopulsen är ' + Math.round(dRhr*10)/10 + ' slag högre än före starten (' + Math.round(rhrA) + ' mot ' + Math.round(rhrB) + ').' + hrvTxt + ' Kan betyda att totalbelastningen är för hög — inte att du behöver gå mer.' });
      } else {
        push({ metric:'powerwalk', score: 36, n: pw.length, sev: 'info', icon: '🚶', title: 'Powerwalk: för tidigt att säga',
          text: pw.length + ' loggade dagar sedan ' + start + '. Vilopulsen ligger på ' + Math.round(rhrA) + ' mot ' + Math.round(rhrB) + ' före — ingen tydlig förändring än.' + hrvTxt });
      }
    })();

    // 9) Alkohol senaste veckan
    (function(){
      var wk = od.slice(0,7).map(function(d){ return d.date; });
      var units = wk.reduce(function(sum,k){ return sum + ((dl[k] && dl[k].alkohol) || 0); }, 0);
      if (units >= 8) {
        push({ metric:'alcohol', score: 40 + Math.min(18, units), n: 7, sev: units >= 14 ? 'warn' : 'info',
          icon: '🍷', title: 'Alkohol senaste veckan',
          text: units + ' enheter loggade senaste 7 dagarna — alkohol trycker ner både HRV och djupsömn.' });
      }
    })();

    // 10) Ojämn sömnrytm
    if (sr && sr.sd != null && sr.sd >= 60) {
      push({ metric:'sleep_reg', score: 52, n: sr.n, sev: 'info', icon: '🕰️', title: 'Ojämn sömnrytm',
        text: 'Din sovtid varierar ±' + sr.sd + ' min mellan nätter — oregelbundenhet kostar återhämtning.',
        action: 'Sikta på samma läggtid ±30 min, även på helgen.' });
    }

    // 11) Stillasittande
    if (ctx.activity && ctx.activity.alerts != null && ctx.activity.alerts >= 3) {
      push({ metric:'activity', score: 38, n: ctx.activity.n, sev: 'info', icon: '🪑', title: 'Mycket stillasittande',
        text: ctx.activity.alerts + ' inaktivitetslarm i snitt per dag senaste perioden.',
        action: 'Res dig varje timme — det syns i både steg och dagsform.' });
    }

    // Dedup på MÅTT (inte rubrik) — behåll högst rankade signalen per mått
    out.sort(function(a,b){ return b.score - a.score; });
    var seen = {}, top = [];
    out.forEach(function(o){ if (seen[o.metric]) return; seen[o.metric] = 1; top.push(o); });
    return top.length ? top.slice(0, 4) : null;
  };
  // ── SYNK: säker sammanslagning av lokal och molnlagrad data ──────────────
  // Grundregel: UNION. En post som finns lokalt men saknas i molnet (eller tvärtom)
  // ska ALDRIG försvinna. Bara vid äkta konflikt (samma nyckel, olika innehåll)
  // vinner den sida vars snapshot är nyast.
  A.mergeBackup = function(local, remote) {
    local = local || {}; remote = remote || {};
    var lt = Date.parse(local.updatedAt || local.exportDate || 0) || 0;
    var rt = Date.parse(remote.updatedAt || remote.exportDate || 0) || 0;
    var remoteNewer = rt > lt;
    var stats = { added: 0, updated: 0, kept: 0 };

    // Slår ihop en array av objekt på en nyckelfunktion
    var mergeList = function(a, b, keyFn) {
      a = Array.isArray(a) ? a : []; b = Array.isArray(b) ? b : [];
      var map = {}, order = [];
      a.forEach(function(item){ var k = keyFn(item); if (k == null) return; if (!(k in map)) order.push(k); map[k] = { val: item, from: 'local' }; });
      b.forEach(function(item){
        var k = keyFn(item); if (k == null) return;
        if (!(k in map)) { order.push(k); map[k] = { val: item, from: 'remote' }; stats.added++; return; }
        var cur = map[k];
        if (JSON.stringify(cur.val) === JSON.stringify(item)) { stats.kept++; return; }
        if (remoteNewer) { map[k] = { val: item, from: 'remote' }; stats.updated++; }
        else stats.kept++;
      });
      return order.map(function(k){ return map[k].val; });
    };

    // dayLogs slås ihop per datum OCH per fält — taggar från två enheter
    // samma dag ska båda överleva.
    var mergeDayLogs = function(a, b) {
      a = a || {}; b = b || {};
      var out = {};
      Object.keys(a).forEach(function(d){ out[d] = Object.assign({}, a[d]); });
      Object.keys(b).forEach(function(d){
        if (!out[d]) { out[d] = Object.assign({}, b[d]); stats.added++; return; }
        var merged = Object.assign({}, out[d]);
        Object.keys(b[d] || {}).forEach(function(f){
          if (!(f in merged)) { merged[f] = b[d][f]; stats.added++; }
          else if (JSON.stringify(merged[f]) !== JSON.stringify(b[d][f])) {
            if (remoteNewer) { merged[f] = b[d][f]; stats.updated++; } else stats.kept++;
          }
        });
        out[d] = merged;
      });
      return out;
    };

    var idOrDate = function(x){ return x && (x.id != null ? String(x.id) : x.date != null ? 'd' + x.date : null); };

    var merged = {
      entries:   mergeList(local.entries,   remote.entries,   function(e){ return e && e.date != null ? String(e.date) : null; }),
      workouts:  mergeList(local.workouts,  remote.workouts,  idOrDate),
      wegovyDoses: mergeList(local.wegovyDoses, remote.wegovyDoses, idOrDate),
      experiments: mergeList(local.experiments, remote.experiments, idOrDate),
      checkups:  mergeList(local.checkups,  remote.checkups,  idOrDate),
      dayLogs:   mergeDayLogs(local.dayLogs, remote.dayLogs)
    };

    // Raderade pass (tombstones): union. Ett pass som raderats på någon enhet
    // ska inte väckas till liv av den andra enhetens kopia.
    var dead = {};
    (Array.isArray(local.deletedIds) ? local.deletedIds : []).concat(Array.isArray(remote.deletedIds) ? remote.deletedIds : [])
      .forEach(function(k){ dead[String(k)] = 1; });
    merged.deletedIds = Object.keys(dead);
    merged.workouts = merged.workouts.filter(function(w){ return !(w && w.id != null && dead[String(w.id)]); });

    // Gymplan (yoga): per datum, den senast ändrade vinner (u = tidsstämpel).
    var gp = {}, lg = local.gymPlan || {}, rg = remote.gymPlan || {};
    Object.keys(lg).forEach(function(d){ gp[d] = lg[d]; });
    Object.keys(rg).forEach(function(d){
      if (!gp[d]) { gp[d] = rg[d]; stats.added++; return; }
      if ((rg[d] && rg[d].u || 0) > (gp[d] && gp[d].u || 0)) { gp[d] = rg[d]; stats.updated++; }
    });
    merged.gymPlan = gp;

    // Skalärer: ta från nyaste sidan, men aldrig skriv över ett värde med tomt
    ['goalWeight','height','yearlyGoal','targetRate','wegovyProtocol'].forEach(function(k){
      var lv = local[k], rv = remote[k];
      var pick = remoteNewer ? (rv != null ? rv : lv) : (lv != null ? lv : rv);
      if (pick != null) merged[k] = pick;
    });

    // yearlyGoal innehåller även egna vanor och livshjulet. Nyaste sidan vinner per värde,
    // men inget som bara finns på den andra enheten får försvinna.
    if (local.yearlyGoal && remote.yearlyGoal) {
      var ny = remoteNewer ? remote.yearlyGoal : local.yearlyGoal, gam = remoteNewer ? local.yearlyGoal : remote.yearlyGoal, yg = Object.assign({}, ny);
      Object.keys(gam).forEach(function(k){ if (yg[k] == null) yg[k] = gam[k]; });
      ['mal','livet'].forEach(function(k){
        if (!ny[k] || !gam[k]) return;
        yg[k] = Object.assign({}, ny[k]);
        Object.keys(gam[k]).forEach(function(d){ yg[k][d] = yg[k][d] == null ? gam[k][d] : k === 'livet' ? Object.assign({}, yg[k][d], Object.keys(gam[k][d]).reduce(function(o, f){ if (yg[k][d][f] == null) o[f] = gam[k][d][f]; return o; }, {})) : yg[k][d]; });
      });
      if (Array.isArray(ny.vanor) && Array.isArray(gam.vanor)) {
        var bort = {}, sett = {}; ny.vanor.concat(gam.vanor).forEach(function(v){ if (v.borta) bort[v.id] = 1; });
        yg.vanor = ny.vanor.concat(gam.vanor).filter(function(v){ if (sett[v.id]) return false; sett[v.id] = 1; return true; }).map(function(v){ return bort[v.id] && !v.borta ? Object.assign({}, v, { borta: true }) : v; });
      }
      merged.yearlyGoal = yg;
    }

    // Sortera datumserier stabilt
    merged.entries.sort(function(x,y){ return new Date(x.date) - new Date(y.date); });

    var changedVs = function(orig, key) {
      var o = orig[key];
      if (key === 'dayLogs') return JSON.stringify(o || {}) !== JSON.stringify(merged.dayLogs);
      if (key === 'gymPlan') return JSON.stringify(o || {}) !== JSON.stringify(merged.gymPlan);
      if (key === 'deletedIds') return JSON.stringify((Array.isArray(o) ? o : []).map(String).sort()) !== JSON.stringify(merged.deletedIds.slice().sort());
      if (Array.isArray(merged[key])) return JSON.stringify(Array.isArray(o) ? o : []) !== JSON.stringify(merged[key]);
      return JSON.stringify(o) !== JSON.stringify(merged[key]);
    };
    var keys = ['entries','workouts','wegovyDoses','experiments','checkups','dayLogs','goalWeight','height','yearlyGoal','targetRate','wegovyProtocol','gymPlan','deletedIds'];
    var localChanged = keys.some(function(k){ return changedVs(local, k); });
    var remoteChanged = keys.some(function(k){ return changedVs(remote, k); });

    return { merged: merged, stats: stats, remoteNewer: remoteNewer,
      localChanged: localChanged,   // lokalt tillstånd behöver uppdateras
      remoteChanged: remoteChanged  // molnet behöver skrivas om
    };
  };
  A.getOuraDaylight = function(ouraData, entries, latitude) {
      var lat = latitude != null ? latitude : 59.3;
      var dayLenH = function(date) {
        var J = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
        var decl = 23.45 * Math.sin(2*Math.PI*(284+J)/365) * Math.PI/180;
        var x = -Math.tan(lat*Math.PI/180) * Math.tan(decl);
        if (x <= -1) return 24; if (x >= 1) return 0;
        return 2*Math.acos(x)/(2*Math.PI)*24;
      };
      var today = new Date();
      var now = dayLenH(today);
      var nextWk = new Date(today); nextWk.setDate(today.getDate()+7);
      var deltaMin = Math.round((dayLenH(nextWk) - now) * 60);
      if (ouraData.length < 60) return { now: now, deltaMin: deltaMin, corr: [] };
      var moodBD = {}; entries.forEach(function(e){ if (e.mood) moodBD[e.date] = e.mood; });
      var mk = function(get, name, posMeans) {
        var pairs = [];
        ouraData.forEach(function(d){
          var v = get(d);
          if (v == null) return;
          pairs.push([dayLenH(new Date(d.date)), v]);
        });
        var r = A.calcPearson(pairs);
        return r != null ? { name: name, r: r, n: pairs.length, posMeans: posMeans } : null;
      };
      var corr = [
        mk(function(d){ return d.sleep_score; }, '🌙 Sömnpoäng', 'sover bättre ljusa halvåret'),
        mk(function(d){ return d.total_sleep_min; }, '⏰ Sömntid', 'sover längre ljusa halvåret'),
        mk(function(d){ return d.hrv_avg; }, '💗 HRV', 'högre HRV ljusa halvåret'),
        mk(function(d){ return d.steps; }, '👟 Steg', 'rör dig mer ljusa halvåret'),
        mk(function(d){ return moodBD[d.date]; }, '😊 Humör', 'gladare ljusa halvåret')
      ].filter(function(x){ return x && x.n >= 30; });
      return { now: now, deltaMin: deltaMin, corr: corr, lat: lat };
  };
  // ── I kväll: när behöver du ligga i sängen? ─────────────────────────────
  // Uppstigning = medianen av dina senaste 28 nätter för samma sorts dag (vardag eller ledig),
  // minus sömnmålet, minus tiden du brukar ligga vaken i sängen (också median).
  var kDag = function(k, n){ var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
  var median = function(v){ if (!v.length) return null; var x = v.slice().sort(function(a,b){ return a-b; }), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m-1] + x[m]) / 2; };
  var klMin = function(iso){ var m = /T(\d\d):(\d\d)/.exec(iso || ''); return m ? +m[1]*60 + +m[2] : null; };
  A.klText = function(m){ m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); };
  var LEDIG = { '12-24':1, '12-25':1, '12-26':1, '12-31':1, '01-01':1, '01-06':1, '05-01':1, '06-06':1 };
  A.arLedig = function(k){ var w = new Date(k + 'T12:00:00').getDay(); return w === 0 || w === 6 || !!LEDIG[k.slice(5)]; };
  A.getKvall = function(ouraData, idag, timme, malMin, dayLogs) {
    var upp = timme < 4 ? idag : kDag(idag, 1), ledig = A.arLedig(upp), fran = kDag(idag, -28);
    var alla = ouraData.filter(function(r){ return r && r.date > fran && r.date <= idag && r.bedtime_start && r.bedtime_end && r.total_sleep_min > 0; });
    var lika = alla.filter(function(r){ return A.arLedig(r.date) === ledig; });
    if (alla.length < 10 || lika.length < 4) return null;
    var vanUpp = Math.round(median(lika.map(function(r){ return klMin(r.bedtime_end); })) / 5) * 5;
    var vaken = median(alla.map(function(r){ return r.time_in_bed_min; }).map(function(t, i){ return t != null ? t - alla[i].total_sleep_min : null; }).filter(function(x){ return x != null && x >= 0; }));
    if (vaken == null) return null;
    var vanLagg = median(lika.map(function(r){ var m = klMin(r.bedtime_start); return m < 720 ? m + 1440 : m; }));
    var eget = dayLogs && dayLogs[upp] && dayLogs[upp].upp, uppMin = eget ? +eget : vanUpp;
    var lagg = Math.round((uppMin + 1440 - malMin - vaken) / 5) * 5;
    return { dag: upp, ledig: ledig, uppMin: uppMin, vanUpp: vanUpp, eget: !!eget && +eget !== vanUpp, vaken: Math.round(vaken), lagg: lagg, vanLagg: Math.round(vanLagg / 5) * 5, tidigare: Math.round((vanLagg - lagg) / 5) * 5, snittSomn: Math.round(median(lika.map(function(r){ return r.total_sleep_min; }))), n: lika.length };
  };
  // Stressig dag = bland din egen övre fjärdedel de senaste 60 dagarna (Ouras minuter med hög stress).
  // Sambandet med lägre HRV natten efter är svagt (57 mot 41 % av nätterna, juni till december 2026).
  // Därför föreslås lugnare morgon bara om HRV faktiskt blev lägre än din median.
  A.getStressdag = function(ouraData, idag) {
    var rad = function(k){ return ouraData.find(function(r){ return r && r.date === k; }); };
    var fore = ouraData.filter(function(r){ return r && r.date < idag && r.date >= kDag(idag, -60) && r.stress_high_min != null; });
    if (fore.length < 30) return null;
    var v = fore.map(function(r){ return r.stress_high_min; }).sort(function(a,b){ return a-b; }), grans = Math.max(60, v[Math.floor(0.75 * v.length)]);
    var nu = rad(idag), igar = rad(kDag(idag, -1));
    var hrvB = median(ouraData.filter(function(r){ return r && r.date < idag && r.date >= kDag(idag, -30) && r.hrv_avg != null; }).map(function(r){ return r.hrv_avg; }));
    var igarHog = !!igar && igar.stress_high_min >= grans, hrv = nu ? nu.hrv_avg : null;
    return { grans: grans, median: median(v), idag: nu ? nu.stress_high_min : null, idagHog: !!nu && nu.stress_high_min >= grans, igar: igar ? igar.stress_high_min : null, igarHog: igarHog, hrv: hrv, hrvBas: hrvB, lugnMorgon: igarHog && hrv != null && hrvB != null && hrv < hrvB };
  };
  // ── Före och efter ett datum ────────────────────────────────────────────
  // Lika långa perioder på var sida (högst 56 dagar). "Tydlig" = skillnaden är minst dubbla medelfelet.
  A.getForeEfter = function(ouraData, entries, start, idag, bara) {
    var dgr = Math.round((new Date(idag + 'T12:00:00') - new Date(start + 'T12:00:00')) / 864e5);
    if (!(dgr >= 7)) return null;
    var N = Math.min(56, dgr), fran = kDag(start, -N), till = kDag(start, N);
    var med = function(k){ return bara === 'vardag' ? !A.arLedig(k) : bara === 'ledig' ? A.arLedig(k) : true; };
    var kvall = function(r){ var m = klMin(r.bedtime_start); return m == null ? null : m < 720 ? m + 1440 : m; };
    var DEF = [['lagg','I säng','kl',0,kvall],['upp','Uppe','kl',0,function(r){ return klMin(r.bedtime_end); }],['somn','Sömn','tid',1,function(r){ return r.total_sleep_min; }],['djup','Djupsömn','min',1,function(r){ return r.deep_sleep_min; }],['puls','Vilopuls','',-1,function(r){ return r.resting_hr; }],['hrv','HRV','ms',1,function(r){ return r.hrv_avg; }],['stress','Hög stress per dag','min',-1,function(r){ return r.date < idag ? r.stress_high_min : null; }],['steg','Steg per dag','steg',1,function(r){ return r.date < idag ? r.steps : null; }]];
    var stat = function(v){ var n = v.length, m = n ? v.reduce(function(a,b){ return a+b; }, 0) / n : null; return { n: n, m: m, v: n > 1 ? v.reduce(function(a,b){ return a + (b-m)*(b-m); }, 0) / (n-1) : 0 }; };
    var jmf = function(id, namn, enh, bra, f, e){
      if (f.n < 5 || e.n < 5) return null;
      var d = e.m - f.m, se = Math.sqrt(f.v / f.n + e.v / e.n), tydlig = se > 0 ? Math.abs(d) >= 2 * se : d !== 0;
      return { id: id, namn: namn, enh: enh, fore: f.m, efter: e.m, d: d, tydlig: tydlig, battre: tydlig && bra ? d * bra > 0 : null, nF: f.n, nE: e.n };
    };
    var i = function(k, a, b){ return k >= a && k < b && med(k); };
    var rader = DEF.map(function(x){
      var v = function(a, b){ return stat(ouraData.filter(function(r){ return r && i(r.date, a, b); }).map(x[4]).filter(function(y){ return y != null && !isNaN(y); })); };
      return jmf(x[0], x[1], x[2], x[3], v(fran, start), v(start, till >= idag ? kDag(idag, 1) : till));
    }).filter(Boolean);
    return rader.length ? { rader: rader, dagar: N, fran: fran } : null;
  };
  // ── Veckans insikt (2026-12-22) ────────────────────────────────────────
  // Senaste 7 dygnen mot de 28 före. Alla kandidater poängsätts och den starkaste visas:
  //   ändring   = ett mått som avviker tydligt, med det som ändrades samtidigt
  //   samband   = något du gör som hänger ihop med ett mått i din egen historik (90 dagar)
  //   sömnmål, vikt och midja = läget mot målen
  // Det som var veckans insikt för en vecka sedan får lägre poäng, så att samma sak inte upprepas.
  var tidT = function(m){ m = Math.round(Math.abs(m)); var t = Math.floor(m/60), x = m % 60; return t ? t + ' h' + (x ? ' ' + x + ' min' : '') : x + ' min'; };
  var stat2 = function(v){ v = v.filter(function(x){ return x != null && !isNaN(x); }); var n = v.length, m = n ? v.reduce(function(a,b){ return a+b; }, 0)/n : null; return { n: n, m: m, v: n > 1 ? v.reduce(function(a,b){ return a+(b-m)*(b-m); }, 0)/(n-1) : 0 }; };
  A.insiktKandidater = function(ctx, idag) {
    var od = ctx.ouraData || [], wk = ctx.workouts || [], dl = ctx.dayLogs || {}, ent = ctx.entries || [], malMin = ctx.malMin || 420, ut = [];
    var by = {}; od.forEach(function(r){ if (r && r.date && r.date <= idag) by[r.date] = r; });
    var kv = function(r){ var m = klMin(r.bedtime_start); return m == null ? null : m < 720 ? m + 1440 : m; };
    var natt = function(f){ return function(r){ return r.total_sleep_min >= 120 ? f(r) : null; }; };
    // dag = måttet gäller hela dygnet, så dagens halvfärdiga rad räknas inte
    var M = {
      somn: { f: natt(function(r){ return r.total_sleep_min; }), upp: 1, vikt: 1.2, min: 15, namn: 'Sömnen', t: tidT },
      djup: { f: natt(function(r){ return r.deep_sleep_min; }), upp: 1, vikt: 1, min: 6, namn: 'Djupsömnen', t: function(v){ return Math.round(v) + ' min'; } },
      hrv: { f: natt(function(r){ return r.hrv_avg; }), upp: 1, vikt: 1.05, min: 1.5, namn: 'HRV', t: function(v){ return Math.round(v) + ' ms'; } },
      puls: { f: natt(function(r){ return r.resting_hr; }), upp: -1, vikt: 1, min: 1.5, namn: 'Vilopulsen', t: function(v){ return Math.round(v) + ' slag'; } },
      form: { f: natt(function(r){ return r.dagsform_score; }), upp: 1, vikt: 0.9, min: 3, namn: 'Dagsformen', t: function(v){ return String(Math.round(v)); } },
      stress: { f: function(r){ return r.stress_high_min; }, upp: -1, vikt: 1.05, min: 25, dag: 1, namn: 'Stressen', t: function(v){ return Math.round(v) + ' min per dag'; } },
      steg: { f: function(r){ return r.steps; }, upp: 1, vikt: 0.55, min: 1500, dag: 1, namn: 'Stegen', t: function(v){ return Math.round(v/100)*100 >= 1000 ? (Math.round(v/100)*100).toLocaleString('sv-SE') + ' per dag' : Math.round(v) + ' per dag'; } },
      lagg: { f: kv, dold: 1 }, upp: { f: function(r){ return klMin(r.bedtime_end); }, dold: 1 }
    };
    var per = function(m, a, b){ var v = []; for (var k = a; k <= b; k = kDag(k, 1)) { if (m.dag && k === idag) continue; if (by[k]) v.push(m.f(by[k])); } return stat2(v); };
    var D = {};
    Object.keys(M).forEach(function(id){
      var m = M[id], nu = per(m, kDag(idag, m.dag ? -7 : -6), idag), fo = per(m, kDag(idag, m.dag ? -35 : -34), kDag(idag, m.dag ? -8 : -7));
      if (nu.n < 5 || fo.n < 14) return;
      var se = Math.sqrt(fo.v * (1/nu.n + 1/fo.n)) || 1; D[id] = { nu: nu.m, fo: fo.m, d: nu.m - fo.m, t: (nu.m - fo.m)/se };
    });
    var antal = function(a, b, f){ var s = {}; wk.forEach(function(w){ if (w && w.date >= a && w.date <= b && f(w)) s[w.date] = 1; }); return Object.keys(s).length; };
    var gym = function(w){ return w.type === 'Styrketräning'; };
    var gNu = antal(kDag(idag, -7), kDag(idag, -1), gym), gFo = antal(kDag(idag, -35), kDag(idag, -8), gym) / 4;
    var kvall = A.getKvall(od, idag, 20, malMin, dl), laggTxt = kvall ? A.klText(kvall.lagg) : null;
    var lag = function(id){ return D[id] ? D[id].d : 0; };
    // vad ändrades samtidigt? (samtidighet, inte orsak)
    var samtidigt = function(id){
      var o = [];
      if (id !== 'somn' && Math.abs(lag('somn')) >= 15) o.push('sov du ' + tidT(lag('somn')) + (lag('somn') < 0 ? ' mindre per natt' : ' mer per natt'));
      if (id === 'somn' || id === 'djup') { if (lag('lagg') >= 12) o.push('lade du dig ' + tidT(lag('lagg')) + ' senare'); if (lag('lagg') <= -12 && lag('somn') > 0) o.push('lade du dig ' + tidT(lag('lagg')) + ' tidigare'); if (lag('upp') <= -12) o.push('gick du upp ' + tidT(lag('upp')) + ' tidigare'); }
      if (id !== 'stress' && D.stress && Math.abs(lag('stress')) >= 25) o.push('hade du ' + Math.round(Math.abs(lag('stress'))) + ' min ' + (lag('stress') > 0 ? 'mer' : 'mindre') + ' stress per dag');
      if (id !== 'steg' && D.steg && Math.abs(lag('steg')) >= 2000) o.push('gick du ' + (Math.round(Math.abs(lag('steg'))/100)*100).toLocaleString('sv-SE') + ' steg ' + (lag('steg') > 0 ? 'fler' : 'färre') + ' per dag');
      if (Math.abs(gNu - gFo) >= 1) o.push('gymmade du ' + gNu + (gNu === 1 ? ' gång' : ' gånger') + ' mot i snitt ' + String(Math.round(gFo*10)/10).replace('.', ',') );
      return o.slice(0, 2);
    };
    var tips = function(id, bra){
      if (bra) return id === 'steg' ? 'Behåll promenaderna, även när veckan blir full.' : 'Gör likadant nästa vecka, så ser vi om det håller i sig.';
      if (id === 'somn' || id === 'djup') return laggTxt ? 'Ligg i sängen ' + laggTxt + ' i kväll. Det ger ' + tidT(malMin) + ' sömn.' : 'Lägg dig en kvart tidigare i kväll.';
      if (id === 'stress') return 'Lägg in tio lugna minuter mitt på dagen och ta Legs up the wall i kväll.';
      if (id === 'steg') return 'En promenad på 20 minuter om dagen ger ungefär 2 000 steg.';
      return lag('somn') <= -15 && laggTxt ? 'Börja med sömnen: i sängen ' + laggTxt + ' i kväll.' : 'Välj Lugnare på ett av veckans yogapass och se om det vänder.';
    };
    Object.keys(M).forEach(function(id){
      var m = M[id], x = D[id]; if (m.dold || !x || Math.abs(x.d) < m.min || Math.abs(x.t) < 1.6) return;
      var bra = x.d * m.upp > 0, s = samtidigt(id), up = x.d > 0;
      // en sänkning från mycket bra till bra dagsform är inte veckans viktigaste nyhet
      var okForm = id === 'form' && !bra && x.nu >= 75;
      ut.push({ id: id, poang: Math.min(5, Math.abs(x.t)) * m.vikt * (bra ? 0.85 : 1) * (okForm ? 0.5 : 1), bra: bra,
        rubrik: m.namn + ' har ' + (up ? 'gått upp' : 'gått ner') + ' till ' + m.t(x.nu) + (okForm ? ', men är fortfarande bra.' : '.'),
        varfor: 'Snittet de fyra veckorna före var ' + m.t(x.fo) + '. ' + (s.length ? 'Samma vecka ' + s.join(' och ') + '.' : 'Inget annat i din data ändrades tydligt samtidigt.'),
        gor: tips(id, bra), vy: id === 'steg' ? 'oura' : 'insights', kort: m.namn + ' ' + (up ? 'upp' : 'ner') + ' till ' + m.t(x.nu) + ', från ' + m.t(x.fo) });
    });
    // ── Samband i din egen historik ──
    var dagar = []; for (var k = kDag(idag, -89); k <= idag; k = kDag(k, 1)) if (by[k]) dagar.push(k);
    if (dagar.length >= 45) {
      var medLagg = median(dagar.map(function(d){ return kv(by[d]); }).filter(function(x){ return x != null; })), grLagg = Math.round(medLagg / 15) * 15;
      var stv = dagar.map(function(d){ return by[d].stress_high_min; }).filter(function(x){ return x != null; }).sort(function(a,b){ return a-b; }), grS = stv[Math.floor(0.75 * stv.length)];
      var fanns = function(f){ var s = {}; wk.forEach(function(w){ if (w && f(w)) s[w.date] = 1; }); return s; };
      var gD = fanns(gym), lD = fanns(function(w){ return w.yoga === 'legs-wall' || w.yoga === 'D0LvavdptdM'; });
      var lStart = Object.keys(lD).sort()[0], gStart = Object.keys(gD).sort()[0];
      var F = [
        { id: 'lagg', f: function(d){ var v = kv(by[d]); return v == null ? null : v < grLagg; }, nar: 'när du ligger i sängen före ' + A.klText(grLagg), mot: 'nätter när du lägger dig senare', gor: 'Sikta på att ligga i sängen före ' + A.klText(grLagg) + ' fyra kvällar den här veckan.' },
        { id: 'stress', f: function(d){ var r = by[kDag(d, -1)]; return r && r.stress_high_min != null ? r.stress_high_min >= grS : null; }, nar: 'natten efter en stressig dag', mot: 'nätter efter andra dagar', gor: 'Ta Legs up the wall de kvällar dagen varit stressig.' },
        { id: 'steg', f: function(d){ var r = by[kDag(d, -1)]; return r && r.steps != null ? r.steps >= 10000 : null; }, nar: 'natten efter minst 10 000 steg', mot: 'nätter efter dagar med färre steg', gor: 'Försök nå 10 000 steg de dagar du inte gymmar.' },
        { id: 'gym', f: function(d){ var g = kDag(d, -1); return gStart && g >= gStart ? !!gD[g] : null; }, nar: 'natten efter gym', mot: 'nätter efter dagar utan gym', gor: 'Håll fast vid gymdagarna.' },
        { id: 'legs', f: function(d){ var g = kDag(d, -1); return lStart && g >= lStart ? !!lD[g] : null; }, nar: 'natten efter Legs up the wall', mot: 'nätter efter kvällar utan', gor: 'Ta Legs up the wall fyra kvällar den här veckan.' }
      ];
      // dagsformen är inte med: den räknar redan in gårdagens aktivitet och nattens sömn
      ['somn','djup','hrv','puls'].forEach(function(id){
        var m = M[id], v = {}; dagar.forEach(function(d){ v[d] = m.f(by[d]); });
        // jämför mot de närmaste tio dagarna, så att årstid och långsamma trender inte ser ut som samband
        var rest = function(d){ if (v[d] == null) return null; var n = []; for (var i = -10; i <= 10; i++) { var q = v[kDag(d, i)]; if (i && q != null) n.push(q); } return n.length >= 8 ? v[d] - n.reduce(function(a,b){ return a+b; }, 0)/n.length : null; };
        F.forEach(function(f){
          var ja = [], nej = []; dagar.forEach(function(d){ var g = f.f(d), y = rest(d); if (g == null || y == null) return; (g ? ja : nej).push(y); });
          var a = stat2(ja), b = stat2(nej); if (a.n < 12 || b.n < 12) return;
          var d = a.m - b.m, t = d / (Math.sqrt(a.v/a.n + b.v/b.n) || 1); if (Math.abs(t) < 2.8 || Math.abs(d) < m.min) return;
          var bra = d * m.upp > 0, diff = id === 'somn' || id === 'djup' ? tidT(d) : String(Math.round(Math.abs(d)*10)/10).replace('.', ',') + (id === 'hrv' ? ' ms' : id === 'puls' ? ' slag' : ' poäng');
          ut.push({ id: id + ':' + f.id, poang: Math.min(5, Math.abs(t)) * 0.75 * m.vikt, bra: bra,
            rubrik: m.namn + ' är ' + diff + (d > 0 ? ((id === 'somn' || id === 'djup') ? ' längre ' : ' högre ') : ((id === 'somn' || id === 'djup') ? ' kortare ' : ' lägre ')) + f.nar + '.',
            varfor: 'Jämfört med ' + f.mot + ', räknat på ' + a.n + ' mot ' + b.n + ' nätter de senaste tre månaderna. Ett samband, inget bevis för orsaken.',
            gor: bra || f.id === 'stress' ? f.gor : f.id === 'steg' ? 'Räkna med lite lägre siffror dagen efter en aktiv dag. Det är väntat och inget att oroa sig för.' : f.id === 'gym' ? 'Ta en lugn kväll efter gymmet.' : f.id === 'lagg' ? 'Håll samma läggtid några kvällar i rad och jämför.' : 'Prova några kvällar utan och jämför.', vy: 'insights',
            kort: m.namn + ' ' + diff + (d > 0 ? ' mer ' : ' mindre ') + f.nar });
        });
      });
    }
    if (D.somn && malMin - D.somn.nu >= 15) ut.push({ id: 'mal', poang: Math.min(4, (malMin - D.somn.nu) / 14), bra: false,
      rubrik: 'Du sov ' + tidT(D.somn.nu) + ' i snitt, ' + tidT(malMin - D.somn.nu) + ' under målet.',
      varfor: 'På en vecka blir det ' + tidT((malMin - D.somn.nu) * 7) + ' för lite.' + (kvall && kvall.tidigare >= 10 ? ' Inför ' + (kvall.ledig ? 'lediga dagar' : 'vardagar') + ' lägger du dig oftast ' + A.klText(kvall.vanLagg) + '.' : ''),
      gor: laggTxt ? 'Ligg i sängen ' + laggTxt + ' i kväll.' : 'Lägg dig en kvart tidigare i kväll.', vy: 'insights', kort: 'Sömnen ' + tidT(malMin - D.somn.nu) + ' under målet' });
    // ── Vikt och midja ihop ──
    var vS = function(a, b){ return stat2(ent.filter(function(e){ return e && e.date >= a && e.date <= b; }).map(function(e){ return parseFloat(e.weight); })); };
    var v1 = vS(kDag(idag, -6), idag), v0 = vS(kDag(idag, -34), kDag(idag, -28)), K = function(v){ return String(Math.round(Math.abs(v)*10)/10).replace('.', ','); };
    var mS = Object.keys(dl).filter(function(d){ return d <= idag && d >= kDag(idag, -50) && dl[d] && parseFloat(dl[d].midja) > 0; }).sort();
    var mNu = mS.filter(function(d){ return d >= kDag(idag, -10); }).pop(), mFo = mS.filter(function(d){ return d <= kDag(idag, -24); }).pop(), dm = mNu && mFo ? parseFloat(dl[mNu].midja) - parseFloat(dl[mFo].midja) : null;
    if (v1.n && v0.n) {
      var dv = v1.m - v0.m;
      if (dm != null && dm <= -1 && Math.abs(dv) < 0.6) ut.push({ id: 'kropp', poang: 3.2, bra: true, rubrik: 'Vikten står still men midjan minskar.', varfor: 'Midjan är ' + K(dm) + ' cm mindre än för en månad sedan, vikten ' + K(dv) + ' kg ' + (dv < 0 ? 'lägre' : 'högre') + '. Då säger måttbandet mer än vågen.', gor: 'Fortsätt mäta midjan på söndagar.', vy: 'kropp', kort: 'Midjan ' + K(dm) + ' cm mindre på en månad' });
      else if (dv <= -0.8) ut.push({ id: 'vikt', poang: 1.7, bra: true, rubrik: 'Vikten är ner ' + K(dv) + ' kg på fyra veckor.', varfor: (dm != null && dm < 0 ? 'Midjan har följt med, ' + K(dm) + ' cm mindre. ' : '') + 'Räknat på veckosnitt, så enskilda dagar stör inte.', gor: gNu < 2 ? 'Få in två gympass den här veckan, det hjälper dig att behålla muskler.' : 'Behåll gymmet, det hjälper dig att behålla muskler.', vy: 'kropp', kort: 'Vikten ner ' + K(dv) + ' kg på fyra veckor' });
      else if (dv >= 0.8) ut.push({ id: 'vikt', poang: 2.4, bra: false, rubrik: 'Vikten är upp ' + K(dv) + ' kg på fyra veckor.', varfor: (dm != null ? 'Midjan har ändrats ' + (dm > 0 ? '+' : dm < 0 ? '\u2212' : '±') + K(dm) + ' cm. ' : '') + 'Räknat på veckosnitt, så enskilda dagar stör inte.', gor: 'Mät midjan på söndag. Den visar om det är fett eller något annat.', vy: 'kropp', kort: 'Vikten upp ' + K(dv) + ' kg på fyra veckor' });
    }
    return ut.sort(function(a, b){ return b.poang - a.poang; });
  };
  A.getVeckansInsikt = function(ctx, idag) {
    var forra = A.insiktKandidater(ctx, kDag(idag, -7))[0], c = A.insiktKandidater(ctx, idag);
    c.forEach(function(x){ if (forra && forra.id === x.id) x.poang *= 0.6; });
    c.sort(function(a, b){ return b.poang - a.poang; });
    if (!c.length) {
      var nat = (ctx.ouraData || []).filter(function(x){ return x && x.date <= idag && x.date > kDag(idag, -7) && x.total_sleep_min >= 120; });
      if (nat.length < 5) return null;
      return { topp: { id: 'lugn', poang: 0, bra: true, rubrik: 'En jämn vecka, inget sticker ut.', varfor: 'Du sov ' + tidT(stat2(nat.map(function(x){ return x.total_sleep_min; })).m) + ' i snitt, och sömn, puls, HRV och stress ligger nära dina vanliga nivåer.', gor: 'Fortsätt som du gör.', vy: 'insights' }, fler: [] };
    }
    var topp = c[0], sett = {}; sett[topp.id.split(':')[0]] = 1; if (topp.id === 'mal') sett.somn = 1; if (sett.somn) sett.mal = 1;
    var fler = []; c.slice(1).forEach(function(x){ var b = x.id.split(':')[0]; if (fler.length < 2 && !sett[b]) { sett[b] = 1; if (b === 'mal') sett.somn = 1; if (b === 'somn') sett.mal = 1; fler.push(x); } });
    return { topp: topp, fler: fler };
  };
  // ── Tio år framåt (2026-12-22) ─────────────────────────────────────────
  // Sex områden som betyder mest på lång sikt. Läge: 'bra' | 'nara' | 'jobba' | 'saknas'. Riktning: 1 bättre, -1 sämre, 0 stilla, null okänd.
  // Gränser: syreupptagning män 40 till 49 (Cooper-percentiler, Garmins tabell) 38,5 / 42,4 / 46,4. Midja under halva längden (NICE NG246).
  // Blodtryck ESC 2024 (120/70, 140/90). Armhävningar: Yang m.fl., JAMA Netw Open 2019. Snittfall i kondition omkring 10 % per årtionde (FRIEND).
  A.STYRKETEST = [['armh','Armhävningar i rad','st'],['stol','Resa sig från stol på 30 sek','st'],['hang','Hänga i stång','sek']];
  A.getFramtid = function(ctx, idag) {
    var od = ctx.ouraData || [], dl = ctx.dayLogs || {}, prov = (ctx.checkups || []).filter(function(c){ return c && c.date && c.date <= idag; }).map(function(c){ return Object.assign({}, c.values || {}, { date: String(c.date).slice(0, 10) }); }) /* Provsvar sparar måtten i c.values */.sort(function(a,b){ return b.date.localeCompare(a.date); }), ut = [];
    var nf = function(v, d){ var m = Math.pow(10, d || 0); return String(Math.round(v*m)/m).replace('.', ','); };
    var od1 = function(k, a, b){ return stat2(od.filter(function(r){ return r && r.date > a && r.date <= b; }).map(function(r){ return r[k]; })); };
    var riktn = function(d, tr, upp){ return Math.abs(d) < tr ? 0 : d * upp > 0 ? 1 : -1; };
    // Kondition
    var v = od1('vo2max', kDag(idag, -30), idag), v0 = od1('vo2max', kDag(idag, -120), kDag(idag, -60)), x = { id: 'kond', namn: 'Kondition', mal: 'Minst 43 för män 40 till 49' };
    if (!v.n) { v = od1('vo2max', kDag(idag, -90), idag); }
    if (v.n) {
      x.varde = nf(v.m); x.enh = 'VO2max'; x.lage = v.m >= 42.4 ? 'bra' : v.m >= 38.5 ? 'nara' : 'jobba'; x.rikt = v0.n ? riktn(v.m - v0.m, 0.8, 1) : null; x.fran = v0.n ? nf(v0.m) : null;
      x.pos = Math.max(0.03, Math.min(0.97, (v.m - 30) / 25)); x.gran = (42.4 - 30) / 25;
      x.text = (v.m >= 46.4 ? 'Bättre än ungefär 80 % av män i din ålder.' : v.m >= 42.4 ? 'Bättre än ungefär 60 % av män i din ålder.' : v.m >= 38.5 ? 'Ungefär som snittet i din ålder.' : 'Under snittet i din ålder.') + ' Faller den som för de flesta är den runt ' + nf(v.m * 0.9) + ' om tio år.';
      x.gor = 'Ett pass i veckan där du blir riktigt andfådd. Yoga och gym räcker inte för det här.'; x.kalla = 'Oura, uppskattat värde';
    } else { x.lage = 'saknas'; x.text = 'Oura har inget värde de senaste tre månaderna.'; x.gor = 'Gör Ouras gångtest i Oura-appen.'; }
    ut.push(x);
    // Styrka
    var tD = Object.keys(dl).filter(function(d){ return d <= idag && dl[d] && A.STYRKETEST.some(function(t){ return +dl[d][t[0]] > 0; }); }).sort();
    x = { id: 'styrka', namn: 'Styrka', mal: 'Lika stark eller starkare varje månad', test: [] };
    A.STYRKETEST.forEach(function(t){ var h = tD.filter(function(d){ return +dl[d][t[0]] > 0; }); if (h.length) x.test.push({ id: t[0], namn: t[1], enh: t[2], nu: +dl[h[h.length-1]][t[0]], forst: +dl[h[0]][t[0]], n: h.length }); });
    if (x.test.length) {
      var ar = x.test.find(function(t){ return t.id === 'armh'; }), jm = x.test.filter(function(t){ return t.n > 1; }), dS = jm.map(function(t){ return (t.nu - t.forst) / t.forst; }), sm = dS.length ? dS.reduce(function(a,b){ return a+b; }, 0)/dS.length : null;
      var fr = ar || x.test[0]; x.varde = String(fr.nu); x.enh = fr.id === 'armh' ? 'armhävningar' : fr.enh + ', ' + fr.namn.toLowerCase(); x.senast = tD[tD.length-1];
      x.rikt = sm == null ? null : sm > 0.05 ? 1 : sm < -0.05 ? -1 : 0; x.lage = (x.rikt === -1 || (ar && ar.nu < 10)) ? 'jobba' : (ar && ar.nu > 40) || x.rikt === 1 ? 'bra' : 'nara';
      if (ar) { x.pos = Math.max(0.03, Math.min(0.97, ar.nu / 60)); x.gran = 40/60; x.mal = 'Över 40 armhävningar, eller bättre än förra gången'; }
      x.text = x.test.map(function(t){ return t.namn + ': ' + t.nu + ' ' + t.enh + (t.n > 1 ? ' (första gången ' + t.forst + ')' : ''); }).join('. ') + '.';
      x.gammal = x.senast < kDag(idag, -30); x.gor = x.gammal ? 'Det är över en månad sedan. Gör testet igen.' : x.rikt === -1 ? 'Styrkan sjunker. Lägg gymmet först i veckan och ät mer protein, eller fråga din vårdgivare.' : 'Gör om testet om en månad.';
    } else { x.lage = 'saknas'; x.text = 'Här finns inget värde än. När vikten går ner är det viktigt att veta att det inte är muskler som försvinner.'; x.gor = 'Gör testet en gång i månaden. Det tar fem minuter.'; }
    ut.push(x);
    // Midja
    var mD = Object.keys(dl).filter(function(d){ return d <= idag && dl[d] && parseFloat(dl[d].midja) > 0; }).sort(), L = ctx.height; x = { id: 'midja', namn: 'Midja', mal: 'Under halva din längd, ' + nf(L/2) + ' cm' };
    if (mD.length && L > 0) {
      var m1 = parseFloat(dl[mD[mD.length-1]].midja), m0d = mD.filter(function(d){ return d >= kDag(idag, -120); })[0], kv = m1 / L, d0 = m0d && m0d !== mD[mD.length-1] ? parseFloat(dl[m0d].midja) : null;
      x.varde = nf(m1, 1); x.enh = 'cm'; x.lage = kv < 0.5 ? 'bra' : kv < 0.6 ? 'nara' : 'jobba'; x.rikt = d0 != null ? riktn(m1 - d0, 0.7, -1) : null; x.fran = d0 != null ? nf(d0, 1) : null;
      x.pos = Math.max(0.03, Math.min(0.97, 1 - (kv - 0.38) / 0.27)); x.gran = 1 - (0.5 - 0.38) / 0.27;
      x.text = 'Midjan är ' + nf(kv * 100) + ' % av din längd. ' + (kv < 0.5 ? 'Det är inom det friska området.' : 'Under 50 % är målet.'); x.gor = kv < 0.5 ? 'Håll den här. Mät varje söndag, även när målvikten är nådd.' : nf(m1 - L * 0.5 + 0.1, 1) + ' cm kvar till gränsen.';
    } else { x.lage = 'saknas'; x.text = 'Inget midjemått loggat.'; x.gor = 'Mät midjan på söndag.'; }
    ut.push(x);
    // Sömn
    var nt = function(a, b){ return stat2(od.filter(function(r){ return r && r.date > a && r.date <= b && r.total_sleep_min >= 120; }).map(function(r){ return r.total_sleep_min; })); };
    var s1 = nt(kDag(idag, -30), idag), s0 = nt(kDag(idag, -120), kDag(idag, -60)); x = { id: 'somn', namn: 'Sömn', mal: 'Minst 7 timmar per natt' };
    if (s1.n >= 7) { x.varde = tidT(s1.m); x.enh = 'per natt'; x.lage = s1.m >= 420 ? 'bra' : s1.m >= 390 ? 'nara' : 'jobba'; x.rikt = s0.n >= 14 ? riktn(s1.m - s0.m, 10, 1) : null; x.fran = s0.n >= 14 ? tidT(s0.m) : null; x.pos = Math.max(0.03, Math.min(0.97, (s1.m - 300) / 240)); x.gran = 120/240;
      x.text = s1.m >= 420 ? 'Snittet de senaste 30 nätterna når sju timmar.' : 'Snittet de senaste 30 nätterna är ' + tidT(420 - s1.m) + ' under sju timmar.'; x.gor = s1.m >= 420 ? 'Behåll läggtiden.' : 'Följ läggtiden på startsidan på vardagarna. Helgerna sköter sig redan.'; if (s1.m < 420 && x.id) { var hel = stat2(od.filter(function(r){ return r && r.date > kDag(idag, -30) && r.date <= idag && r.total_sleep_min >= 120 && A.arLedig(r.date); }).map(function(r){ return r.total_sleep_min; })); if (!(hel.n >= 4 && hel.m >= 420)) x.gor = 'Följ läggtiden på startsidan.'; }
    } else { x.lage = 'saknas'; x.text = 'För få nätter från Oura.'; x.gor = 'Bär ringen på natten.'; }
    ut.push(x);
    var senP = function(ks){ var c = prov.filter(function(c){ return ks.every(function(k){ return c[k] != null && c[k] !== '' && !isNaN(parseFloat(c[k])); }); }); return c; };
    var gammalt = function(d){ return d < kDag(idag, -365); };
    // Blodtryck
    var bt = senP(['sys','dia']); x = { id: 'bt', namn: 'Blodtryck', mal: 'Under 120/70' };
    if (bt.length) { var sy = parseFloat(bt[0].sys), di = parseFloat(bt[0].dia); x.varde = nf(sy) + '/' + nf(di); x.enh = 'mmHg'; x.lage = sy >= 140 || di >= 90 ? 'jobba' : sy >= 120 || di >= 70 ? 'nara' : 'bra'; x.rikt = bt[1] ? riktn(sy - parseFloat(bt[1].sys), 5, -1) : null; x.fran = bt[1] ? nf(bt[1].sys) + '/' + nf(bt[1].dia) : null; x.senast = bt[0].date;
      x.pos = Math.max(0.03, Math.min(0.97, 1 - (sy - 100) / 60)); x.gran = 1 - 20/60; x.text = x.lage === 'bra' ? 'Under gränsen för förhöjt.' : x.lage === 'nara' ? 'Räknas som något förhöjt i de europeiska riktlinjerna från 2024. Det är vanligt.' : 'Över gränsen för högt blodtryck.';
      x.gor = x.lage === 'jobba' ? 'Ta om det i lugn och ro och kontakta vården om det ligger kvar.' : gammalt(bt[0].date) ? 'Mätningen är över ett år gammal. Ta en ny.' : 'Mät igen vid nästa kontroll.';
    } else { x.lage = 'saknas'; x.text = 'Inget blodtryck loggat.'; x.gor = 'Mät på ett apotek eller vid nästa kontroll.'; }
    ut.push(x);
    // Blodvärden
    var hb = senP(['hba1c']), ld = senP(['ldl']); x = { id: 'blod', namn: 'Blodvärden', mal: 'HbA1c under 42 och LDL under 3,0' };
    if (hb.length || ld.length) { var h1 = hb.length ? parseFloat(hb[0].hba1c) : null, l1 = ld.length ? parseFloat(ld[0].ldl) : null, ej = (h1 != null && h1 >= 48) || (l1 != null && l1 >= 4.1), na = (h1 != null && h1 >= 42) || (l1 != null && l1 >= 3); x.varde = l1 != null ? nf(l1, 1) : nf(h1); x.enh = l1 != null ? 'LDL' : 'HbA1c'; x.lage = ej ? 'jobba' : na ? 'nara' : 'bra'; x.senast = (ld[0] || hb[0]).date;
      x.rikt = ld.length > 1 ? riktn(l1 - parseFloat(ld[1].ldl), 0.2, -1) : hb.length > 1 ? riktn(h1 - parseFloat(hb[1].hba1c), 2, -1) : null; x.fran = ld.length > 1 ? nf(ld[1].ldl, 1) : null;
      if (l1 != null) { x.pos = Math.max(0.03, Math.min(0.97, 1 - (l1 - 1) / 4.5)); x.gran = 1 - 2/4.5; }
      x.text = [l1 != null ? 'LDL ' + nf(l1, 1) + ' mmol/L' : null, h1 != null ? 'HbA1c ' + nf(h1) + ' mmol/mol' : null].filter(Boolean).join(', ') + '. Vilken nivå som är rätt för dig avgör läkaren.'; x.gor = gammalt(x.senast) ? 'Provet är över ett år gammalt. Ta ett nytt.' : na || ej ? 'Ta upp det med din läkare.' : 'Ett prov om året räcker för att följa riktningen.';
    } else { x.lage = 'saknas'; x.text = 'Inga blodvärden loggade.'; x.gor = 'Lägg in värdena från din senaste kontroll under Provsvar.'; }
    ut.push(x);
    var P = { jobba: 0, saknas: 1, nara: 2, bra: 3 }, forst = ut.slice().sort(function(a,b){ return P[a.lage] - P[b.lage] || (a.rikt == null ? 0 : a.rikt) - (b.rikt == null ? 0 : b.rikt); })[0];
    var antal = function(l){ return ut.filter(function(y){ return y.lage === l; }).length; };
    return { omraden: ut, bra: antal('bra'), nara: antal('nara'), jobba: antal('jobba'), saknas: antal('saknas'), forst: forst.lage === 'bra' ? null : forst };
  };
  // ── Veckans fokus: måndag till söndag, fyra av sju. Sömngränsen låses på måndagens data så att målet inte flyttar sig. ──
  // ctx.grans = låst läggtid från Söndagskollen, om den gjorts.
  A.getFokus = function(ctx, idag) {
    var od = ctx.ouraData || [], wk = ctx.workouts || [], w = (new Date(idag + 'T12:00:00').getDay() + 6) % 7, man = kDag(idag, -w), son = kDag(man, 6), by = {};
    od.forEach(function(r){ if (r && r.date) by[r.date] = r; });
    var kv = A.getKvall(od.filter(function(r){ return r && r.date <= man; }), man, 12, ctx.malMin || 420, {}), gr = ctx.grans ? +ctx.grans : kv ? Math.round(Math.max(kv.lagg, Math.min(kv.vanLagg - 15, kv.lagg + 45)) / 15) * 15 : 1320;
    var lagg = 0, steg = 0, legs = {};
    for (var i = 0; i < 7; i++) { var d = kDag(man, i), n = by[kDag(d, 1)], m = n && n.total_sleep_min >= 120 ? klMin(n.bedtime_start) : null; if (m != null) { if (m < 720) m += 1440; if (m <= gr) lagg++; } if (by[d] && d <= idag && by[d].steps >= 10000) steg++; }
    wk.forEach(function(x){ if (x && x.date >= man && x.date <= son && (x.yoga === 'legs-wall' || x.yoga === 'D0LvavdptdM')) legs[x.date] = 1; });
    return { mandag: man, grans: gr, dagarKvar: 7 - w, val: [
      { id: 'lagg', kort: 'Sömn', rubrik: 'I säng senast ' + A.klText(gr) + ', fyra kvällar', mal: 4, gjort: lagg, kalla: 'Räknas från Oura morgonen efter.' },
      { id: 'steg', kort: 'Steg', rubrik: '10 000 steg, fyra dagar', mal: 4, gjort: steg, kalla: 'Räknas från Oura.' },
      { id: 'legs', kort: 'Kvällsro', rubrik: 'Legs up the wall, fyra kvällar', mal: 4, gjort: Object.keys(legs).length, kalla: 'Räknas när du bockar av kvällspasset.' }] };
  };
  window.Analytics = A;
})();
