/* Store: the dose / sugar / meal log. Lives in this browser's localStorage only.
   Mock data only. Nothing is sent to any server. */
(function (root) {
  var KEY = 'rosogolla007.v1';
  var DAY = 864e5;
  var LOW = 70;    // placeholder thresholds: a doctor should set the real ones
  var HIGH = 250;
  var log = [];

  function seed() {
    var now = Date.now();
    var sugars = [142, 155, 168, 131, 176, 149, 160];
    log = [];
    for (var d = 7; d >= 1; d--) {
      var t = now - d * DAY;
      log.push({ k: 'dose', n: 10, t: t, slot: 'm' });
      log.push({ k: 'sugar', n: sugars[d - 1], t: t + 36e5, ctx: 'fasting' });
      log.push({ k: 'meal', txt: d % 2 ? 'luchi, alur dom' : 'ruti, torkari', t: t + 2e7 });
      if (d === 4) log.push({ k: 'dose', n: 10, t: t + 9e5, slot: 'm', flag: 1 });
      if (d === 5) log.push({ k: 'sugar', n: 62, t: t + 5e7, ctx: 'before' });
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) { /* storage may be blocked */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { log = JSON.parse(raw); return; }
    } catch (e) { /* fall through to seed */ }
    seed(); save();
  }

  function add(entry) { log.push(entry); save(); return entry; }
  function reset() { seed(); save(); }
  function isToday(t) { return new Date(t).toDateString() === new Date().toDateString(); }

  function today() {
    return log.filter(function (x) { return isToday(x.t) && x.k !== 'cancel'; })
      .sort(function (a, b) { return a.t - b.t; });
  }

  function recent(days) {
    return log.filter(function (x) { return Date.now() - x.t < days * DAY; });
  }

  function summary(days) {
    var w = recent(days);
    var doses = w.filter(function (x) { return x.k === 'dose'; });
    var sugars = w.filter(function (x) { return x.k === 'sugar'; });
    var sum = sugars.reduce(function (a, x) { return a + x.n; }, 0);
    return {
      doses: doses.length,
      flagged: doses.filter(function (x) { return x.flag; }).length,
      sugars: sugars.length,
      lows: sugars.filter(function (x) { return x.n < LOW; }).length,
      highs: sugars.filter(function (x) { return x.n > HIGH; }).length,
      min: sugars.length ? Math.min.apply(null, sugars.map(function (x) { return x.n; })) : 0,
      max: sugars.length ? Math.max.apply(null, sugars.map(function (x) { return x.n; })) : 0,
      avg: sugars.length ? Math.round(sum / sugars.length) : 0,
      sos: w.filter(function (x) { return x.k === 'sos'; }).length
    };
  }

  // Sugar readings from the last N days, newest first.
  function readings(days) {
    return recent(days).filter(function (x) { return x.k === 'sugar'; })
      .sort(function (a, b) { return b.t - a.t; });
  }

  load();
  root.Store = { LOW: LOW, HIGH: HIGH, save: save, readings: readings, add: add, reset: reset, today: today, summary: summary, isToday: isToday };
})(window);
