'use strict';
const fs = require('fs'), path = require('path');
const { JSDOM } = require('/home/hatch/workspace/kids-tv-learning/node_modules/jsdom');
const WWW = path.join(__dirname, '..', 'app/src/main/assets/www');
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }

const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8')
  .replace(/<script src="[^"]+"><\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://littlepanda.local/', runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
w.Audio = class { constructor(src) { this.src = src; } play() { setTimeout(() => this.onended && this.onended(), 1); return Promise.resolve(); } pause() {} };
w.HTMLElement.prototype.scrollIntoView = function () {};
w.eval(['data.js', 'strokes.js', 'app.js']
  .map(f => fs.readFileSync(path.join(WWW, f), 'utf8')).join('\n') +
  '\n;window.DATA=DATA;window.STROKES=STROKES;');
const doc = w.document;
const text = () => doc.body.textContent;
const click = sel => { const el = doc.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
const key = k => doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));

// data integrity
ok(w.eval('window.DATA.pinyin.initials.length') === 23, '23 initials');
ok(w.eval('window.DATA.pinyin.finals.length') === 24, '24 finals');
ok(w.eval('window.DATA.chars.length') >= 200, '200+ chars');
ok(w.eval('[1,2,3,4,5,6].every(l=>window.DATA.chars.filter(c=>c.level===l).length>=20)'), '6 graded levels');
ok(w.eval('window.DATA.chars.every(c=>window.STROKES[c.c]&&window.STROKES[c.c].strokes.length>0)'), 'strokes for all chars');
ok(w.eval('window.DATA.books.length>=8&&DATA.songs.length>=8&&DATA.scenes.length>=12&&DATA.pinyin.blends.length>=48'), 'books/songs/scenes/blends expanded');

// every referenced clip exists
const clips = [];
w.eval(`(function(){const DATA=window.DATA;const c=[];
 DATA.pinyin.initials.forEach((x,i)=>c.push('py-init-'+i+'.mp3'));
 DATA.pinyin.finals.forEach((x,i)=>c.push('py-fin-'+i+'.mp3'));
 DATA.pinyin.tones.forEach((x,i)=>c.push('tone-'+i+'.mp3'));
 DATA.pinyin.blends.forEach((x,i)=>c.push('blend-'+i+'.mp3'));
 DATA.chars.forEach((x,i)=>c.push('char-'+i+'.mp3'));
 DATA.scenes.forEach((s,si)=>s.lines.forEach((l,li)=>c.push('scene-'+si+'-'+li+'.mp3')));
 DATA.books.forEach((b,bi)=>b.pages.forEach((p,pi)=>c.push('book-'+bi+'-'+pi+'.mp3')));
 DATA.songs.forEach((s,si)=>s.lines.forEach((l,li)=>c.push('song-'+si+'-'+li+'.mp3')));
 return c})()`).forEach(c => clips.push(c));
['ui-yes.mp3','ui-tryagain.mp3','ui-welldone.mp3','ui-look.mp3','ui-rest.mp3','ui-hello-en.mp3','ui-hello-zh.mp3']
  .forEach(c => clips.push(c));
const missing = clips.filter(c => !fs.existsSync(path.join(WWW, 'audio', c)) ||
  fs.statSync(path.join(WWW, 'audio', c)).size < 800);
ok(missing.length === 0, 'all ' + clips.length + ' clips exist ' + missing.join(','));

// home
ok(text().includes('Little Panda Chinese') && text().includes('小熊猫学中文'), 'home title');
ok(doc.querySelectorAll('.tile').length === 5, '5 home tiles');
ok(text().includes("Today's Plan"), 'plan entry');
ok(!!doc.querySelector('#dlBtn'), 'web APK download button on home');
ok(!doc.querySelector('#bannerUpdateBtn'), 'no update banner on web');

// D-pad moves focus
key('ArrowDown');
ok(!!doc.querySelector('.focused'), 'focus exists after arrow');

// pinyin learn
click('[data-go="pinyinMenu"]');
ok(text().includes('Initials') && text().includes('声母'), 'pinyin menu');
click('[data-arg="initials"]');
ok(doc.querySelectorAll('.card').length === 23, 'initial cards');
key('Escape');
click('[data-arg="tones"]');
ok(text().includes('mā'), 'tones shown');
key('Escape'); key('Escape');

// chars + stroke detail
click('[data-go="charsMenu"]');
ok(doc.querySelectorAll('[data-arg]').length >= 8, 'chars menu 6 levels + games');
click('[data-arg="1"]');
ok(doc.querySelectorAll('.card').length === 20, 'level1 cards');
doc.querySelector('.card').click();
ok(text().includes('Stroke order'), 'stroke button');
ok(doc.querySelectorAll('[data-stroke]').length > 0, 'stroke paths rendered');
click('#strokeBtn');
key('Escape'); key('Escape'); key('Escape');

// quiz flow: answer correctly by finding target via feedback loop
click('[data-go="pinyinMenu"]');
click('[data-arg="pinyin"]');
ok(doc.querySelectorAll('.opt').length === 4, 'quiz 4 options');
ok(text().includes('Listen'), 'quiz prompt');
// click options until one is right (wrong ones disable)
let advanced = false;
for (let i = 0; i < 4 && !advanced; i++) {
  const opts = Array.from(doc.querySelectorAll('.opt')).filter(o => !o.disabled);
  if (!opts.length) break;
  opts[0].click();
  if (doc.querySelector('.opt.right')) advanced = true;
}
ok(advanced, 'quiz correct answer accepted');
key('Escape'); key('Escape');

// speaking
click('[data-go="speaking"]');
doc.querySelector('[data-arg="0"]').click();
ok(doc.querySelectorAll('.line-row').length === 6, 'scene lines');
ok(text().includes('Record me'), 'record button');
key('Escape'); key('Escape');

// books reader + pinyin toggle
click('[data-go="books"]');
ok(text().includes('My Books'), 'my books section');
ok(text().includes('Online Stories'), 'online stories section');
doc.querySelector('[data-arg="0"]').click();
ok(text().includes('Page 1 / 6'), 'reader page');
const pyBefore = doc.querySelector('.page-text .py') !== null;
click('#pyBtn');
ok((doc.querySelector('.page-text .py') !== null) === !pyBefore, 'pinyin toggle');
click('#nextBtn');
ok(text().includes('Page 2 / 6'), 'next page');
key('Escape'); key('Escape');

// songs + listening dim/wake via keys
click('[data-go="songs"]');
doc.querySelector('[data-arg="0"]').click();
ok(doc.querySelectorAll('.line-row').length === 4, 'song lines');
key('Escape'); key('Escape');
click('#listenBtn');
ok(text().includes('Listening'), 'listening screen');
click('#dimBtn');
ok(!!doc.querySelector('#wakeBtn'), 'dim overlay wake button');
key('Enter');
ok(!doc.querySelector('#wakeBtn'), 'OK wakes dim screen');
key('Escape');

// weak + plan + parents gate
click('#weakBtn'); ok(text().includes('Weak Words'), 'weak screen'); key('Escape');
click('#planBtn'); ok(doc.querySelectorAll('.plan-step').length === 5, 'plan 5 steps'); key('Escape');
click('#parentBtn');
ok(text().includes('Grown-ups only'), 'parent gate');
const m = text().match(/What is (\d+) × (\d+)/);
const ans = String(+m[1] * +m[2]);
Array.from(doc.querySelectorAll('[data-v]')).find(b => b.dataset.v === ans).click();
ok(text().includes('Import a book'), 'parents unlocked');
ok(text().includes('Make Me a Hanzi'), 'credits shown');
ok(!!doc.querySelector('#dlApkBtn'), 'web APK download button in parents');
click('#updateBtn');

// v1.1 update banner logic present (native-only, once/day, dismissible)
const appSrc = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
ok(appSrc.includes('silentUpdateCheck') && appSrc.includes('lastUpdateCheck'), 'silent once/day update check');
ok(appSrc.includes('bannerUpdateBtn') && appSrc.includes('updateDismissed'), 'dismissible update banner');
ok(appSrc.includes('APP_VERSION_CODE=4') && appSrc.includes("APP_VERSION='1.1.1'"), 'version 1.1.1 code 4');
ok(appSrc.includes('homeUpdateBtn') && appSrc.includes("hu.onclick=checkUpdate"), 'home check-update button wired');
ok(appSrc.includes('releases/latest/download/little-panda-chinese.apk'), 'stable APK download link');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/AndroidManifest.xml'), 'utf8');
ok(manifest.includes('versionCode="4"') && manifest.includes('versionName="1.1.1"'), 'manifest v1.1.1');
ok(manifest.includes('ApkProvider'), 'apk provider declared');

// online catalog seed files in repo content/
const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content/catalog.json'), 'utf8'));
ok(cat.items.length >= 8, 'online catalog seeded 8+');
ok(cat.items.every(x => fs.existsSync(path.join(__dirname, '..', x.url))), 'catalog item files exist');
ok(cat.items.filter(x=>x.type==='story').length>=4 && cat.items.filter(x=>x.type==='rhyme').length>=4, 'online stories+rhymes');
ok(cat.items.every(x => { const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..',x.url),'utf8'));
  return d.id===x.id && (d.pages||d.lines||[]).length>=4; }), 'online docs valid');
ok(appSrc.includes('content/catalog.json') && appSrc.includes('onlineSaved'), 'online fetch+cache logic');

console.log(`\n${pass} passed, ${fail} failed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES PRESENT');
process.exit(fail ? 1 : 0);
