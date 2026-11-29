/* Parser: turns what the elder said (Bengali script, Roman Bengali or mixed)
   into an intent. Pure functions, no browser needed, so it can be tested in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Parser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';

  // Bengali number words 0 to 99 (index = value). Spellings vary in speech
  // output, so digits remain the most reliable path.
  var WORDS = ('শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চোদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ ' +
    'কুড়ি একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ ' +
    'পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ' +
    'ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন ' +
    'আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর ' +
    'একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি ' +
    'চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ' +
    'ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই').split(' ');

  // Roman Bengali, only the common words.
  var ROMAN = { ek: 1, dui: 2, tin: 3, char: 4, panch: 5, choy: 6, sat: 7, at: 8, noy: 9,
    dosh: 10, ten: 10, bish: 20, tirish: 30, challish: 40, ponchash: 50 };
  var HUNDRED = ['শো', 'শ', 'শত', 'sho', 'shyo'];

  var DISTRESS = ['বাঁচাও', 'ঘামছি', 'হাত কাঁপ', 'বুকে ব্যথা', 'বুক ব্যথা', 'মাথা ঘুর', 'দম নিতে',
    'bachao', 'ghamchi', 'kapche', 'kapchhe', 'buk byatha', 'buke byatha', 'matha ghur', 'dom nite'];

  var YES = /^(হ্যাঁ|হ্যা|হাঁ|ঠিক|ঠিক আছে|haan|han|ha|thik|thik ache|yes)$/;
  var NO = /^(না|na|no)$/;
  var ASK = /নিলাম কি|নিয়েছি কি|নিলাম নাকি|nilam ki|niyechi ki/;
  var SUGAR = /সুগার|sugar/;
  var DOSE = /ইউনিট|unit|ইনসুলিন|insulin|নিলাম|nilam/;
  var MEAL = /খেলাম|খেয়েছি|খাইলাম|khelam|kheyechi/g;

  function normalize(s) {
    return String(s || '').toLowerCase()
      .replace(/[০-৯]/g, function (c) { return BN_DIGITS.indexOf(c); })
      .replace(/[।,.?!\-]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function toBengaliDigits(n) {
    return String(n).replace(/\d/g, function (c) { return BN_DIGITS[c]; });
  }

  function wordValue(tok) {
    var i = WORDS.indexOf(tok);
    if (i > -1) return i;
    return Object.prototype.hasOwnProperty.call(ROMAN, tok) ? ROMAN[tok] : -1;
  }

  // Returns a number, or null when it cannot be read safely.
  // Two number words in a row without a "hundred" marker is ambiguous, so null.
  function parseNumber(text) {
    var m = text.match(/\d+/);
    if (m) return Number(m[0]);
    var tokens = text.split(' '), total = 0, cur = null, found = false;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (HUNDRED.indexOf(t) > -1) {
        total += (cur === null ? 1 : cur) * 100; cur = null; found = true; continue;
      }
      var glued = /(শো|শ)$/.exec(t);          // for example "একশো"
      if (glued && wordValue(t.slice(0, -glued[0].length)) > 0) {
        if (cur !== null) return null;
        total += wordValue(t.slice(0, -glued[0].length)) * 100; found = true; continue;
      }
      var v = wordValue(t);
      if (v > -1) {
        if (cur !== null) return null;
        cur = v; found = true;
      }
    }
    if (cur !== null) total += cur;
    return found ? total : null;
  }

  // When the reading was taken. Fasting is checked first.
  function contextOf(s) {
    if (/খালি ?পেটে|fasting|khali pete/.test(s)) return 'fasting';
    if (/খাবারের আগে|খাওয়ার আগে|আগে|before|aage/.test(s)) return 'before';
    if (/খাবারের পরে|খাওয়ার পরে|পরে|after|pore/.test(s)) return 'after';
    return null;
  }

  function isDistress(s) {
    for (var i = 0; i < DISTRESS.length; i++) if (s.indexOf(DISTRESS[i]) > -1) return true;
    return false;
  }

  // Order matters: distress first, always.
  function classify(raw) {
    var s = normalize(raw);
    if (!s) return { intent: 'unknown', text: s };
    if (isDistress(s)) return { intent: 'distress', text: s };
    if (YES.test(s)) return { intent: 'yes', text: s };
    if (NO.test(s)) return { intent: 'no', text: s };
    if (ASK.test(s)) return { intent: 'ask', text: s };
    if (SUGAR.test(s)) return { intent: 'sugar', value: parseNumber(s), ctx: contextOf(s), text: s };
    if (DOSE.test(s)) return { intent: 'dose', value: parseNumber(s), text: s };
    if (MEAL.test(raw)) {
      MEAL.lastIndex = 0;
      var food = raw.replace(MEAL, '').trim() || 'খাবার';
      MEAL.lastIndex = 0;
      return { intent: 'meal', food: food, text: s };
    }
    MEAL.lastIndex = 0;
    return { intent: 'unknown', text: s };
  }

  return { normalize: normalize, parseNumber: parseNumber, classify: classify,
    isDistress: isDistress, contextOf: contextOf, toBengaliDigits: toBengaliDigits };
});
