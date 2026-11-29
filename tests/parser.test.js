// Run: node tests/parser.test.js
var assert = require('assert');
var P = require('../public/js/parser.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok  ' + name); }

t('digits', function () { assert.strictEqual(P.parseNumber(P.normalize('সকালে ১০ ইউনিট নিলাম')), 10); });
t('word dosh', function () { assert.strictEqual(P.parseNumber('দশ ইউনিট'), 10); });
t('hundreds spaced', function () { assert.strictEqual(P.parseNumber('সুগার এক শো বিরাশি'), 182); });
t('hundreds glued', function () { assert.strictEqual(P.parseNumber('সুগার একশো বিরাশি'), 182); });
t('ambiguous returns null', function () { assert.strictEqual(P.parseNumber('ek dui'), null); });
t('no number', function () { assert.strictEqual(P.parseNumber('ইনসুলিন নিলাম'), null); });

t('distress bengali', function () { assert.strictEqual(P.classify('আমাকে বাঁচাও').intent, 'distress'); });
t('distress roman', function () { assert.strictEqual(P.classify('ami ghamchi').intent, 'distress'); });
t('distress beats dose', function () { assert.strictEqual(P.classify('১০ ইউনিট নিলাম ঘামছি').intent, 'distress'); });
t('ask', function () { assert.strictEqual(P.classify('ইনসুলিন নিলাম কি').intent, 'ask'); });
t('ask roman', function () { assert.strictEqual(P.classify('insulin nilam ki').intent, 'ask'); });
t('dose', function () { var r = P.classify('সকালে ১০ ইউনিট নিলাম'); assert.strictEqual(r.intent, 'dose'); assert.strictEqual(r.value, 10); });
t('dose roman', function () { var r = P.classify('sokale 10 unit nilam'); assert.strictEqual(r.intent, 'dose'); assert.strictEqual(r.value, 10); });
t('sugar', function () { var r = P.classify('সুগার ১৮২'); assert.strictEqual(r.intent, 'sugar'); assert.strictEqual(r.value, 182); });
t('sugar no number', function () { assert.strictEqual(P.classify('সুগার').value, null); });
t('meal', function () { var r = P.classify('লুচি আলুর দম খেলাম'); assert.strictEqual(r.intent, 'meal'); assert.strictEqual(r.food, 'লুচি আলুর দম'); });
t('yes / no', function () { assert.strictEqual(P.classify('হ্যাঁ').intent, 'yes'); assert.strictEqual(P.classify('না').intent, 'no'); });
t('unknown', function () { assert.strictEqual(P.classify('আজ আকাশ মেঘলা').intent, 'unknown'); });
t('empty', function () { assert.strictEqual(P.classify('').intent, 'unknown'); });
t('context fasting', function () { assert.strictEqual(P.contextOf('খালি পেটে'), 'fasting'); });
t('context after', function () { assert.strictEqual(P.contextOf('খাবারের পরে'), 'after'); });
t('context before roman', function () { assert.strictEqual(P.contextOf('khabar er aage'), 'before'); });
t('context none', function () { assert.strictEqual(P.contextOf('সুগার ১৮২'), null); });
t('sugar carries context', function () { assert.strictEqual(P.classify('খালি পেটে সুগার ১১০').ctx, 'fasting'); });
console.log('\n' + n + ' tests passed');
