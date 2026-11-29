/* App: screen wiring, speech in/out, and the conversation state machine. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var bn = Parser.toBengaliDigits;
  var SLOT_NAME = { m: 'সকালে', a: 'দুপুরে', n: 'রাতে' };
  var CTX_NAME = { fasting: 'খালি পেটে', before: 'খাবারের আগে', after: 'খাবারের পরে' };
  var pending = null;   // a dose waiting for "হ্যাঁ" / "না"
  var fails = 0;        // consecutive misunderstood turns
  var tab = 'today';

  function slotOf(t) {
    var h = new Date(t).getHours();
    return h < 12 ? 'm' : h < 17 ? 'a' : 'n';
  }
  function clock(t) {
    return new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  // ---- speech out ----
  function speak(text) {
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'bn-IN'; u.rate = 0.85;
      speechSynthesis.speak(u);
    } catch (e) { /* no speech output on this device: text is still shown */ }
  }
  function say(text) { $('reply').textContent = text; speak(text); }

  // ---- failure handling ----
  function fail(msg) {
    fails++;
    say(msg);
    if (fails >= 2) $('fb').style.display = 'flex';   // tap fallback after two misses
  }
  function ok() { fails = 0; }

  // ---- emergency ----
  function distress() {
    pending = null; ok();
    Store.add({ k: 'sos', t: Date.now() });
    $('sos').style.display = 'block';
    speak('সুগার দেখুন। জরুরি হলে একশো আট নম্বরে ফোন করুন। পরিবারকে জানানো হলো।');
    render();
  }
  $('safe').onclick = function () {
    $('sos').style.display = 'none';
    Store.add({ k: 'cancel', t: Date.now() });
    say('ঠিক আছে। লিখে রাখলাম।');
    render();
  };

  // ---- one conversation turn ----
  function handle(raw, confidence) {
    $('heard').textContent = raw;
    var r = Parser.classify(raw);

    if (r.intent === 'distress') return distress();      // always checked first

    if (confidence != null && confidence < 0.35 || r.intent === 'unknown' && r.text.length < 2) {
      return fail('ভালো শুনতে পেলাম না। একটু আস্তে, কাছে থেকে বলুন।');
    }

    // Waiting for "when was this reading taken?"
    if (pending && pending.type === 'ctx') {
      var c = Parser.contextOf(r.text);
      if (c) {
        pending.entry.ctx = c; Store.save(); pending = null; ok(); render();
        return say('লিখে নিলাম: ' + CTX_NAME[c] + '।');
      }
      pending = null;   // not an answer: treat it as a normal command
    }

    if (pending && r.intent === 'yes') {
      var p = pending; pending = null; ok();
      if (p.type === 'sugar') return saveSugar(p);
      Store.add({ k: 'dose', n: p.n, t: Date.now(), slot: slotOf(Date.now()), flag: p.flag });
      render();
      return say('ঠিক আছে। ' + bn(p.n) + ' ইউনিট ইনসুলিন লিখে রাখলাম।');
    }
    if (pending && r.intent === 'no') {
      pending = null;
      return say('ঠিক আছে, লিখলাম না। আবার বলুন।');
    }

    if (r.intent === 'ask') return answerAsk();
    if (r.intent === 'sugar') return logSugar(r);
    if (r.intent === 'dose') return proposeDose(r);
    if (r.intent === 'meal') return logMeal(r);

    fail('এটা বুঝলাম না। ইনসুলিন, সুগার না খাবার বলবেন?');
  }

  function answerAsk() {
    ok();
    var doses = Store.today().filter(function (x) { return x.k === 'dose'; });
    if (!doses.length) return say('আজ এখনও কোনো ইনসুলিন লেখা নেই।');
    var d = doses[0];
    say('হ্যাঁ, আজ ' + SLOT_NAME[slotOf(d.t)] + ' ' + clock(d.t) + '-এ ' + bn(d.n) + ' ইউনিট নিয়েছেন।');
  }

  // Like doses: read back first, save only after "হ্যাঁ".
  function logSugar(r) {
    if (r.value === null) return fail('কত? আবার বলুন, যেমন “সুগার ১৮২”।');
    ok();
    pending = { type: 'sugar', n: r.value, ctx: r.ctx };
    say('সুগার ' + bn(r.value) + ', ঠিক? বলুন “হ্যাঁ”।');
  }

  function saveSugar(p) {
    var entry = Store.add({ k: 'sugar', n: p.n, t: Date.now(), ctx: p.ctx || null });
    render();
    if (p.ctx) return say('সুগার ' + bn(p.n) + ' লিখলাম (' + CTX_NAME[p.ctx] + ')।');
    pending = { type: 'ctx', entry: entry };
    say('সুগার ' + bn(p.n) + ' লিখলাম। খালি পেটে, খাবারের আগে, না পরে?');
  }

  // Never saves directly: reads back and waits for confirmation.
  function proposeDose(r) {
    if (r.value === null) return fail('কত ইউনিট? আবার বলুন, যেমন “দশ ইউনিট”।');
    ok();
    var slot = slotOf(Date.now());
    var already = Store.today().some(function (x) { return x.k === 'dose' && x.slot === slot; });
    if (already) {
      pending = { type: 'dose', n: r.value, flag: 1 };
      return say('আজ ' + SLOT_NAME[slot] + ' আগেই ডোজ লেখা আছে। আরেকবার নিলেন? বলুন “হ্যাঁ” বা “না”।');
    }
    pending = { type: 'dose', n: r.value };
    say(bn(r.value) + ' ইউনিট, ঠিক? বলুন “হ্যাঁ”।');
  }

  function logMeal(r) {
    ok();
    Store.add({ k: 'meal', txt: r.food, t: Date.now() });
    render();
    say('লিখে নিলাম: ' + r.food + '।');
  }

  // ---- tabs ----
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function todayHtml() {
    var rows = Store.today();
    if (!rows.length) return 'আজ এখনও কিছু লেখা হয়নি।';
    return '<ul>' + rows.map(function (x) {
      var label = x.k === 'dose' ? bn(x.n) + ' ইউনিট ইনসুলিন' + (x.flag ? ' <span class="flag">(দু’বার চিহ্নিত)</span>' : '')
        : x.k === 'sugar' ? 'সুগার ' + bn(x.n) + (x.ctx ? ' (' + CTX_NAME[x.ctx] + ')' : '')
        : x.k === 'meal' ? esc(x.txt)
        : '<span class="flag">জরুরি সংকেত</span>';
      return '<li>' + clock(x.t) + ' · ' + label + '</li>';
    }).join('') + '</ul>';
  }
  function dayLabel(t) { return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }
  function readingFlag(n) { return n < Store.LOW || n > Store.HIGH; }

  function familyHtml() {
    var s = Store.summary(7), rs = Store.readings(7).slice(0, 6);
    var cls = function (n) { return n ? 'flag' : ''; };
    var list = rs.length ? '<ul>' + rs.map(function (x) {
      var txt = dayLabel(x.t) + ' ' + clock(x.t) + ' · ' + bn(x.n) + (x.ctx ? ' (' + CTX_NAME[x.ctx] + ')' : '');
      return '<li' + (readingFlag(x.n) ? ' class="flag"' : '') + '>' + txt + '</li>';
    }).join('') + '</ul>' : '<p>কোনো রিডিং নেই।</p>';
    return '<p><b>সাম্প্রতিক সুগার</b></p>' + list +
      '<ul><li>গত ৭ দিনে ' + bn(s.doses) + 'টি ডোজ লেখা হয়েছে</li>' +
      '<li>দু’বার ডোজ চিহ্নিত: <span class="' + cls(s.flagged) + '">' + bn(s.flagged) + '</span></li>' +
      '<li>সুগার কম বা বেশি: <span class="' + cls(s.lows + s.highs) + '">' + bn(s.lows + s.highs) + '</span></li>' +
      '<li>জরুরি সংকেত: ' + bn(s.sos) + '</li></ul>' +
      '<p class="note">Auto-written from the log. No advice given. Thresholds are placeholders for a doctor to set.</p>';
  }
  function doctorHtml() {
    var s = Store.summary(7), rs = Store.readings(7).reverse();
    var CTX_EN = { fasting: 'fasting', before: 'before meal', after: 'after meal' };
    var lines = rs.map(function (x) {
      return dayLabel(x.t) + ' ' + clock(x.t) + '  ' + x.n + ' mg/dL  ' + (x.ctx ? CTX_EN[x.ctx] : 'context not given') +
        (readingFlag(x.n) ? '  (flagged)' : '');
    }).join('\n') || 'No readings';
    return '<pre>Patient: Mr. R. Dasgupta, 71 (mock)\nPeriod: last 7 days\n' +
      'Insulin doses logged: ' + s.doses + ' (flagged double: ' + s.flagged + ')\n' +
      'Readings: ' + s.sugars + ', average ' + s.avg + ', min ' + s.min + ', max ' + s.max + ' mg/dL\n' +
      'Low: ' + s.lows + '  High: ' + s.highs + '  Emergency triggers: ' + s.sos + '\n\n' + lines + '\n\n' +
      'Note: patient-reported log, not a clinical record.</pre>';
  }
  function render() {
    $('pane').innerHTML = tab === 'family' ? familyHtml() : tab === 'doctor' ? doctorHtml() : todayHtml();
  }

  // ---- wiring ----
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.onclick = function () {
      tab = b.dataset.t;
      document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      render();
    };
  });
  document.querySelectorAll('[data-s]').forEach(function (b) {
    b.onclick = function () { handle(b.dataset.s, null); };
  });
  $('go').onclick = function () {
    var v = $('txt').value.trim();
    if (v) { handle(v, null); $('txt').value = ''; }
  };
  $('txt').onkeydown = function (e) { if (e.key === 'Enter') $('go').click(); };
  $('reset').onclick = function () { Store.reset(); pending = null; fails = 0; render(); say('ডেমো ডেটা রিসেট হয়েছে।'); };

  // ---- microphone ----
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec, timer;
  if (!SR) $('srnote').textContent = 'This browser has no speech input. Use Chrome, or the demo buttons above.';
  $('mic').onclick = function () {
    if (!SR) return say('এই ব্রাউজারে মাইক চলছে না। নিচের বোতাম ব্যবহার করুন।');
    try {
      rec = new SR();
      rec.lang = 'bn-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onstart = function () {
        $('mic').classList.add('on'); $('mic').textContent = 'শুনছি…';
        timer = setTimeout(function () { try { rec.stop(); } catch (e) {} }, 8000);   // silence limit
      };
      rec.onresult = function (e) { var r = e.results[0][0]; handle(r.transcript, r.confidence); };
      rec.onerror = function () { fail('ভালো শুনতে পেলাম না। আবার চেষ্টা করুন।'); };
      rec.onend = function () { clearTimeout(timer); $('mic').classList.remove('on'); $('mic').textContent = 'বলুন'; };
      rec.start();
    } catch (e) { /* recognition already running */ }
  };

  render();
})();
