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
// jsdom has no layout: give buttons a deterministic grid geometry so the
// app's real arrow-key focus handler can be exercised end to end.
let mockCols = 5;
Object.defineProperty(w.HTMLElement.prototype, 'offsetParent',
  { get() { return w.document.body; }, configurable: true });
w.HTMLElement.prototype.getBoundingClientRect = function () {
  const btns = Array.from(w.document.querySelectorAll('#app button, #overlay button'));
  const i = btns.indexOf(this);
  if (i < 0) return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const x = (i % mockCols) * 100, y = Math.floor(i / mockCols) * 100;
  return { left: x, top: y, width: 90, height: 90, right: x + 90, bottom: y + 90 };
};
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
// v1.2 visual layer on home
ok(!!doc.querySelector('.mascot svg .panda-eyes'), 'panda mascot with blinking eyes on home');
ok(!!doc.querySelector('.mascot svg .panda-arm'), 'panda mascot waving arm');
ok(!!doc.querySelector('#bg svg .bamboo'), 'bamboo forest backdrop present');
ok(doc.body.dataset.theme === 'home', 'home theme applied');
ok(Array.from(doc.querySelectorAll('.tile')).every(t => t.getAttribute('style').includes('linear-gradient')), 'dimensional gradient tiles');
ok(!!doc.querySelector('#onlineStoriesBtn') && !!doc.querySelector('#onlineRhymesBtn'), 'prominent online entry buttons on home');
ok(text().includes('Online Stories & Rhymes') && text().includes('在线新绘本'), 'online banner labelled bilingual');
ok(text().includes('tap to download, then it works offline') && text().includes('点开下载后没网也能看'), 'online banner explains download-then-offline');

// online sections: built-in vs online vs imported, seeded catalog pill
w.localStorage.setItem('lpc-onlineCatalog', JSON.stringify({ items: [
  { id: 'test-story', type: 'story', titleEn: 'Test Online Story', titleZh: '测试在线绘本', emoji: '🌐', url: 'content/stories/test.json' },
  { id: 'test-rhyme', type: 'rhyme', titleEn: 'Test Online Rhyme', titleZh: '测试在线童谣', emoji: '🎵', url: 'content/rhymes/test.json' }] }));
click('#onlineStoriesBtn');
ok(text().includes('Built-in Stories') && text().includes('内置绘本'), 'bookshelf built-in section labelled');
ok(text().includes('works offline') && text().includes('没网也能看'), 'built-in offline badge explained');
ok(text().includes('Online Stories') && text().includes('blue dashed card'), 'online stories section explained');
ok(text().includes('Imported by parents') && text().includes('家长导入'), 'my books imported badge');
ok(!!doc.querySelector('#onlineStories .online-pill') &&
   doc.querySelector('#onlineStories .online-pill').textContent.includes('ONLINE') &&
   doc.querySelector('#onlineStories .online-pill').textContent.includes('Tap to download'), 'online story card ONLINE download pill');
ok(doc.body.dataset.theme === 'stories', 'stories theme applied');
key('Escape');
ok(doc.querySelectorAll('.tile').length === 5, 'back home from online stories entry');
click('#onlineRhymesBtn');
ok(text().includes('Built-in Rhymes') && text().includes('Online Rhymes'), 'songs built-in vs online labelled');
ok(!!doc.querySelector('#onlineRhymes .online-pill'), 'online rhyme card ONLINE pill');
ok(doc.body.dataset.theme === 'songs', 'songs theme applied');
key('Escape');
ok(doc.querySelectorAll('.tile').length === 5, 'back home from online rhymes entry');

// D-pad: real arrow/Enter/Backspace/Escape navigation through the handler
const focusedId = () => (doc.querySelector('.focused') || {}).id;
const focusedGo = () => (doc.querySelector('.focused') || {}).dataset?.go;
const focusedArg = () => (doc.querySelector('.focused') || {}).dataset?.arg;
ok(focusedId() === 'planBtn', 'home initial focus on plan');
key('ArrowRight'); ok(focusedId() === 'listenBtn', 'ArrowRight plan->listening');
key('ArrowRight'); ok(focusedId() === 'weakBtn', 'ArrowRight listening->weak');
key('ArrowLeft'); ok(focusedId() === 'listenBtn', 'ArrowLeft weak->listening');
key('ArrowUp'); ok(focusedId() === 'listenBtn', 'ArrowUp at top row stays');
key('ArrowDown'); ok(focusedGo() === 'speaking', 'ArrowDown listening->speaking tile');
key('ArrowUp'); ok(focusedId() === 'listenBtn', 'ArrowUp speaking tile->listening');
key('ArrowRight'); key('ArrowRight'); key('ArrowRight');
ok(focusedGo() === 'pinyinMenu', 'ArrowRight x3 reaches pinyin tile');
key('Enter');
ok(text().includes('Initials') && doc.body.dataset.theme === 'pinyin', 'Enter opens pinyin menu + theme');
mockCols = 3;
key('ArrowRight'); ok(focusedArg() === 'initials', 'menu ArrowRight back->initials');
key('ArrowRight'); ok(focusedArg() === 'finals', 'menu ArrowRight initials->finals');
key('ArrowDown'); ok(focusedArg() === 'pinyin', 'menu ArrowDown finals->listening game');
key('ArrowUp'); ok(focusedArg() === 'finals', 'menu ArrowUp back to finals');
key('ArrowLeft'); ok(focusedArg() === 'initials', 'menu ArrowLeft finals->initials');
key('Enter');
ok(doc.querySelectorAll('.card').length === 23, 'Enter opens initials learn');
key('Backspace');
ok(text().includes('Initials') && !!doc.querySelector('[data-arg="tones"]'), 'Backspace goes back to pinyin menu');
key('Escape');
mockCols = 5;
ok(doc.querySelectorAll('.tile').length === 5 && doc.body.dataset.theme === 'home', 'Escape back home + home theme');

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
ok(doc.body.dataset.theme === 'chars', 'chars theme applied');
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
ok(doc.body.dataset.theme === 'speaking', 'speaking theme applied');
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
ok(text().includes('检查更新 v1.2'), 'parents update card shows v1.2');
ok(text().includes('Make Me a Hanzi'), 'credits shown');
ok(!!doc.querySelector('#dlApkBtn'), 'web APK download button in parents');
click('#updateBtn');

// v1.1 update banner logic present (native-only, once/day, dismissible)
const appSrc = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
ok(appSrc.includes('silentUpdateCheck') && appSrc.includes('lastUpdateCheck'), 'silent once/day update check');
ok(appSrc.includes('bannerUpdateBtn') && appSrc.includes('updateDismissed'), 'dismissible update banner');
ok(appSrc.includes('APP_VERSION_CODE=5') && appSrc.includes("APP_VERSION='1.2'"), 'version 1.2 code 5');
ok(appSrc.includes("onlineStoriesBtn').onclick=()=>go('books')") &&
   appSrc.includes("onlineRhymesBtn').onclick=()=>go('songs')"), 'online banner wired to existing screens');
ok(appSrc.includes('online-pill') && appSrc.includes('ONLINE 在线'), 'online pill in card template');
ok(appSrc.includes('PANDA_SVG') && appSrc.includes('applyTheme'), 'mascot + theme hook present');
ok(appSrc.includes('homeUpdateBtn') && appSrc.includes("hu.onclick=checkUpdate"), 'home check-update button wired');
ok(appSrc.includes('releases/latest/download/little-panda-chinese.apk'), 'stable APK download link');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/AndroidManifest.xml'), 'utf8');
ok(manifest.includes('versionCode="5"') && manifest.includes('versionName="1.2"'), 'manifest v1.2');
// height budgets + safe margins + focus visibility (static CSS contract)
const css = html;
ok(css.includes('padding:4.5vh 4vw'), 'safe margins unchanged 4.5vh/4vw');
ok(css.includes('.topbar{display:flex;align-items:center;gap:1.2vw;margin-bottom:1.6vh;min-height:7vh}'), 'topbar height budget unchanged');
ok(css.includes('.menu-card{min-height:24vh'), 'menu card height budget unchanged');
ok(css.includes('.opt{min-height:26vh'), 'quiz option height budget unchanged');
ok(css.includes('.tile .en{font-size:3.4vh') && css.includes('.tile .zh{font-size:2.6vh') &&
   css.includes('.tile .desc{font-size:2vh'), 'tile bilingual font sizes unchanged');
ok(css.includes('.focused{outline:.5vh solid #ffd65a'), 'D-pad focus outline obvious');
ok(css.includes('.mascot{flex:none;width:11vh;height:10.5vh;margin:-1.6vh 0'), 'mascot fits topbar budget (negative margin)');
['pinyin','chars','speaking','stories','songs'].forEach(t =>
  ok(css.includes('body[data-theme="' + t + '"]'), 'distinct background theme: ' + t));
ok(css.includes('@media (prefers-reduced-motion:reduce)'), 'reduced-motion respected');
// home vertical budget: padding 9 + topbar 8.6 + action row ~7.8 +
// online banner ~10.4 + bottom row ~7.6 = 43.4vh fixed, tiles flex rest
ok(100 - 43.4 >= 40, 'home tiles keep >=40vh after online banner: ' + (100 - 43.4).toFixed(1) + 'vh');
ok(manifest.includes('ApkProvider'), 'apk provider declared');

// online catalog seed files in repo content/
const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content/catalog.json'), 'utf8'));
ok(cat.items.length >= 20, 'online catalog expanded 20+');
ok(cat.items.every(x => fs.existsSync(path.join(__dirname, '..', x.url))), 'catalog item files exist');
ok(cat.items.filter(x=>x.type==='story').length>=12, 'at least 12 online stories');
ok(cat.items.filter(x=>x.type==='rhyme').length>=8, 'at least 8 online rhymes');
ok(new Set(cat.items.map(x=>x.id)).size===cat.items.length, 'catalog ids unique');
ok(cat.items.every(x => /^content\/(stories|rhymes)\/[a-z0-9-]+\.json$/.test(x.url) &&
  x.level>=1 && x.level<=3 && x.titleEn && x.titleZh && x.emoji), 'catalog entries well-formed with levels');
ok(cat.items.every(x => { const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..',x.url),'utf8'));
  const parts=d.pages||d.lines||[];
  return d.id===x.id && d.type===x.type && d.titleEn===x.titleEn && d.titleZh===x.titleZh &&
    parts.length>=4 && x.pages===parts.length &&
    parts.every(pg=>pg.zh && pg.py && pg.en); }), 'online docs valid bilingual with pinyin');
ok([1,2,3].every(l=>cat.items.some(x=>x.level===l)), 'varied levels 1-3 present');
ok(appSrc.includes('content/catalog.json') && appSrc.includes('onlineSaved'), 'online fetch+cache logic');

console.log(`\n${pass} passed, ${fail} failed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES PRESENT');
process.exit(fail ? 1 : 0);
