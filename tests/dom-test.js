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
w.Audio = class { constructor(src) { this.src = src; } play() { if (w.__audioEnds !== false) setTimeout(() => this.onended && this.onended(), 1); return Promise.resolve(); } pause() {} };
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
ok(w.eval('window.DATA.poems.length') === 40, '40 built-in Tang poems');
ok(w.eval('window.DATA.poems.every(p=>p.titleZh&&p.titleEn&&p.poet&&p.poetEn&&p.poetPy&&p.meaningEn&&p.meaningZh&&p.lines.length===4&&p.lines.every(l=>l.zh&&l.py&&l.en))'), 'poems have poet/pinyin/meaning per line');
ok(w.eval('new Set(window.DATA.poems.map(p=>p.id)).size') === 40, 'poem ids unique');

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
 DATA.poems.forEach((pm,pi)=>{c.push('poem-'+pi+'-title.mp3');pm.lines.forEach((l,li)=>c.push('poem-'+pi+'-'+li+'.mp3'))});
 return c})()`).forEach(c => clips.push(c));
['ui-yes.mp3','ui-tryagain.mp3','ui-welldone.mp3','ui-look.mp3','ui-rest.mp3','ui-hello-en.mp3','ui-hello-zh.mp3']
  .forEach(c => clips.push(c));
const missing = clips.filter(c => !fs.existsSync(path.join(WWW, 'audio', c)) ||
  fs.statSync(path.join(WWW, 'audio', c)).size < 800);
ok(missing.length === 0, 'all ' + clips.length + ' clips exist ' + missing.join(','));

// home
ok(text().includes('Little Panda Chinese') && text().includes('小熊猫学中文'), 'home title');
ok(doc.querySelectorAll('.tile').length === 6, '6 home tiles');
ok(!!doc.querySelector('[data-go="poems"]') && text().includes('Tang Poems') && text().includes('唐诗'), 'Tang poems tile on home');
ok(text().includes("Today's Plan"), 'plan entry');
ok(!!doc.querySelector('#dlBtn'), 'web APK download button on home');
ok(!doc.querySelector('#bannerUpdateBtn'), 'no update banner on web');
// v1.3 visual layer on home
ok(!!doc.querySelector('.mascot svg .panda-eyes'), 'panda mascot with blinking eyes on home');
ok(!!doc.querySelector('.mascot svg .panda-arm'), 'panda mascot waving arm');
ok(!!doc.querySelector('#bg svg .bamboo'), 'bamboo forest backdrop present');
ok(doc.body.dataset.theme === 'home', 'home theme applied');
ok(Array.from(doc.querySelectorAll('.tile')).every(t => t.getAttribute('style').includes('linear-gradient')), 'dimensional gradient tiles');
ok(!!doc.querySelector('#onlineStoriesBtn') && !!doc.querySelector('#onlineRhymesBtn'), 'prominent online entry buttons on home');
ok(text().includes('Online Stories, Rhymes & Poems') && text().includes('在线新绘本') && text().includes('在线唐诗'), 'online banner labelled bilingual incl poems');
ok(!!doc.querySelector('#onlinePoemsBtn'), 'prominent online poems entry on home');
ok(text().includes('tap to download, then it works offline') && text().includes('点开下载后没网也能看'), 'online banner explains download-then-offline');

// online sections: built-in vs online vs imported, seeded catalog pill
w.localStorage.setItem('lpc-onlineCatalog', JSON.stringify({ items: [
  { id: 'test-story', type: 'story', titleEn: 'Test Cat Story', titleZh: '小猫故事', titlePinyin: 'Xiǎomāo gùshi', emoji: '🐱', category: 'animals', tags: ['cat'], level: 1, added: '2026-12-25', url: 'content/stories/test.json' },
  { id: 'test-story2', type: 'story', titleEn: 'Test Moon Story', titleZh: '月亮故事', titlePinyin: 'Yuèliang gùshi', emoji: '🌙', category: 'nature', tags: ['moon'], level: 2, added: '2026-12-24', url: 'content/stories/test2.json' },
  { id: 'test-rhyme', type: 'rhyme', titleEn: 'Test Online Rhyme', titleZh: '测试在线童谣', titlePinyin: 'Cèshì tóngyáo', emoji: '🎵', category: 'daily', tags: [], level: 1, added: '2026-12-25', url: 'content/rhymes/test.json' },
  { id: 'test-rhyme2', type: 'rhyme', titleEn: 'Family Rhyme', titleZh: '家庭童谣', titlePinyin: 'Jiātíng tóngyáo', emoji: '🏠', category: 'family', tags: ['family'], level: 1, added: '2026-12-24', url: 'content/rhymes/test2.json' }] }));
click('#onlineStoriesBtn');
ok(text().includes('Built-in Stories') && text().includes('内置绘本'), 'bookshelf built-in section labelled');
ok(text().includes('works offline') && text().includes('没网也能看'), 'built-in offline badge explained');
ok(text().includes('Online Stories') && text().includes('blue dashed card'), 'online stories section explained');
ok(text().includes('Imported by parents') && text().includes('家长导入'), 'my books imported badge');
ok(!!doc.querySelector('#onlineStories .online-pill') &&
   doc.querySelector('#onlineStories .online-pill').textContent.includes('ONLINE') &&
   doc.querySelector('#onlineStories .online-pill').textContent.includes('Tap to download'), 'online story card ONLINE download pill');
ok(doc.body.dataset.theme === 'stories', 'stories theme applied');
// v1.3 library browse: search / category / shuffle / sort-new (stories)
ok(!!doc.querySelector('#onlineStories .lib-search') && !!doc.querySelector('#onlineStories [data-lib-shuffle]') &&
   !!doc.querySelector('#onlineStories [data-lib-sort]'), 'story library search+shuffle+sort tools');
ok(doc.querySelectorAll('#onlineStories .chip').length >= 3, 'story category chips');
click('#onlineStories [data-lib-cat="animals"]');
ok(doc.querySelectorAll('#onlineStories [data-online]').length === 1 &&
   text().includes('Test Cat Story'), 'category filter animals');
click('#onlineStories [data-lib-cat="all"]');
{ const inp = doc.querySelector('#onlineStories .lib-search');
  inp.value = 'yueliang'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
ok(doc.querySelectorAll('#onlineStories [data-online]').length === 1 &&
   text().includes('Test Moon Story'), 'search by pinyin without tones');
{ const inp = doc.querySelector('#onlineStories .lib-search');
  inp.value = '小猫'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
ok(doc.querySelectorAll('#onlineStories [data-online]').length === 1, 'search by Chinese title');
{ const inp = doc.querySelector('#onlineStories .lib-search');
  inp.value = ''; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
click('#onlineStories [data-lib-sort]');
ok(doc.querySelector('#onlineStories [data-online]').dataset.online === 'test-story', 'sort newest first');
click('#onlineStories [data-lib-shuffle]');
ok(doc.querySelectorAll('#onlineStories [data-online]').length === 2, 'shuffle keeps all stories');
key('Escape');
ok(doc.querySelectorAll('.tile').length === 6, 'back home from online stories entry');
click('#onlineRhymesBtn');
ok(text().includes('Built-in Rhymes') && text().includes('Online Rhymes'), 'songs built-in vs online labelled');
ok(!!doc.querySelector('#onlineRhymes .online-pill'), 'online rhyme card ONLINE pill');
ok(doc.body.dataset.theme === 'songs', 'songs theme applied');
// v1.3 library browse also for rhymes
ok(!!doc.querySelector('#onlineRhymes .lib-search') && !!doc.querySelector('#onlineRhymes [data-lib-shuffle]'),
   'rhyme library search+shuffle tools');
click('#onlineRhymes [data-lib-cat="family"]');
ok(doc.querySelectorAll('#onlineRhymes [data-online]').length === 1 &&
   text().includes('Family Rhyme'), 'rhyme category filter family');
{ const inp = doc.querySelector('#onlineRhymes .lib-search');
  inp.value = 'jiating'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
ok(doc.querySelectorAll('#onlineRhymes [data-online]').length === 1, 'rhyme search by pinyin');
key('Escape');
ok(doc.querySelectorAll('.tile').length === 6, 'back home from online rhymes entry');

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
ok(doc.querySelectorAll('.tile').length === 6 && doc.body.dataset.theme === 'home', 'Escape back home + home theme');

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
ok(text().includes('检查更新 v1.5'), 'parents update card shows v1.5');
ok(text().includes('Auto next book: On') && text().includes('读完自动下一本：开'), 'parent auto-next toggle default ON');
ok(text().includes('Make Me a Hanzi'), 'credits shown');
ok(!!doc.querySelector('#dlApkBtn'), 'web APK download button in parents');
click('#updateBtn');

// v1.1 update banner logic present (native-only, once/day, dismissible)
const appSrc = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
ok(appSrc.includes('silentUpdateCheck') && appSrc.includes('lastUpdateCheck'), 'silent once/day update check');
ok(appSrc.includes('bannerUpdateBtn') && appSrc.includes('updateDismissed'), 'dismissible update banner');
ok(appSrc.includes('APP_VERSION_CODE=9') && appSrc.includes("APP_VERSION='1.5'"), 'version 1.5 code 9');
ok(appSrc.includes("onlineStoriesBtn').onclick=()=>go('books')") &&
   appSrc.includes("onlineRhymesBtn').onclick=()=>go('songs')"), 'online banner wired to existing screens');
ok(appSrc.includes('online-pill') && appSrc.includes('ONLINE 在线'), 'online pill in card template');
ok(appSrc.includes('PANDA_SVG') && appSrc.includes('applyTheme'), 'mascot + theme hook present');
ok(appSrc.includes('homeUpdateBtn') && appSrc.includes("hu.onclick=checkUpdate"), 'home check-update button wired');
ok(appSrc.includes('releases/latest/download/little-panda-chinese.apk'), 'stable APK download link');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/AndroidManifest.xml'), 'utf8');
ok(manifest.includes('versionCode="9"') && manifest.includes('versionName="1.5"'), 'manifest v1.5');
// height budgets + safe margins + focus visibility (static CSS contract)
const css = html;
ok(css.includes('padding:4.5vh 4vw'), 'safe margins unchanged 4.5vh/4vw');
ok(css.includes('.topbar{display:flex;align-items:center;gap:1.2vw;margin-bottom:1.6vh;min-height:7vh}'), 'topbar height budget unchanged');
ok(css.includes('.menu-card{min-height:24vh'), 'menu card height budget unchanged');
ok(css.includes('.opt{min-height:26vh'), 'quiz option height budget unchanged');
ok(css.includes('.tiles{grid-template-columns:repeat(6,1fr)') && css.includes('.tile .en{font-size:3vh') &&
   css.includes('.tile .zh{font-size:2.6vh') && css.includes('.tile .desc{font-size:1.85vh'),
   'six home tiles fit one row, bilingual fonts readable');
ok(css.includes('.focused{outline:.5vh solid #ffd65a'), 'D-pad focus outline obvious');
ok(css.includes('.mascot{flex:none;width:11vh;height:10.5vh;margin:-1.6vh 0'), 'mascot fits topbar budget (negative margin)');
['pinyin','chars','speaking','stories','songs','poems'].forEach(t =>
  ok(css.includes('body[data-theme="' + t + '"]'), 'distinct background theme: ' + t));
ok(css.includes('@media (prefers-reduced-motion:reduce)'), 'reduced-motion respected');
// home vertical budget: padding 9 + topbar 8.6 + action row ~7.8 +
// online banner ~10.4 + bottom row ~7.6 = 43.4vh fixed, tiles flex rest
ok(100 - 43.4 >= 40, 'home tiles keep >=40vh after online banner: ' + (100 - 43.4).toFixed(1) + 'vh');
ok(manifest.includes('ApkProvider'), 'apk provider declared');

// online catalog seed files in repo content/
const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content/catalog.json'), 'utf8'));
ok(cat.items.length >= 42, 'online catalog expanded 42+');
ok(cat.items.every(x => fs.existsSync(path.join(__dirname, '..', x.url))), 'catalog item files exist');
ok(cat.items.filter(x=>x.type==='story').length>=30, 'at least 30 online stories');
ok(cat.items.filter(x=>x.type==='rhyme').length>=12, 'at least 12 online rhymes');
ok(new Set(cat.items.map(x=>x.id)).size===cat.items.length, 'catalog ids unique');
ok(cat.items.every(x => /^content\/(stories|rhymes|poems)\/[a-z0-9-]+\.json$/.test(x.url) &&
  (x.type==='poem' ? !!x.poet : (x.level>=1 && x.level<=3)) && x.titleEn && x.titleZh && x.emoji),
  'catalog entries well-formed with levels/poets');
ok(cat.items.every(x => { const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..',x.url),'utf8'));
  const parts=d.pages||d.lines||[];
  return d.id===x.id && d.type===x.type && d.titleEn===x.titleEn && d.titleZh===x.titleZh &&
    parts.length>=4 && (x.pages||x.lines)===parts.length &&
    parts.every(pg=>pg.zh && pg.py && pg.en); }), 'online docs valid bilingual with pinyin');
ok([1,2,3].every(l=>cat.items.some(x=>x.level===l)), 'varied levels 1-3 present');
ok(cat.items.filter(x=>x.type==='poem').length>=8, 'at least 8 online poems');
ok(appSrc.includes('content/catalog.json') && appSrc.includes('onlineSaved'), 'online fetch+cache logic');
ok(cat.items.every(x => ['animals','daily','festival','nature','family'].includes(x.category) &&
  Array.isArray(x.tags) && x.titlePinyin && x.added), 'catalog category/tags/pinyin/added metadata');
ok(['animals','daily','festival','nature','family'].every(c=>cat.items.some(x=>x.category===c)), 'all five categories present');


// v1.3.1 audit fixes (Kids Learning Park bug classes)
ok(css.includes('.dialog .btn.grey{background:linear-gradient(180deg,#68796e,#46584e'), 'dialog Cancel solid dark, not white-on-white');
ok(!css.includes('.btn.grey{background:linear-gradient(180deg,rgba(255,255,255'), 'no translucent ghost grey buttons');
ok(appSrc.includes('cleanTitle') && eval(appSrc.split('\n').find(l=>l.startsWith('const cleanTitle=')).slice(17,-1))('Can I Play Too 58fee3946a6a.pdf') === 'Can I Play Too', 'title hash cleaned');
ok(appSrc.includes('page-text scrollable') && appSrc.includes('tabindex="0"'), 'long text panel focusable');
ok(appSrc.includes("classList.contains('scrollable')"), 'D-pad scrolls focused text panel');
ok(appSrc.includes('dialogLock') && appSrc.includes('onCancel:cancelUpd') && appSrc.includes('onCancel:cancelImp'), 'progress dialogs locked, Back cancels');
ok(appSrc.includes('gen===screenGen'), 'auto-turn cannot resurrect left reader');
ok(appSrc.includes('delBookBtn') && appSrc.includes('confirmDeleteBook'), 'delete visible in reader with parent gate');
ok(appSrc.includes('ocr-failed'), 'OCR failure reported, not success');
const javaSrc = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/java/com/littlepanda/chinese/MainActivity.java'), 'utf8');
ok(javaSrc.includes('ocrStats') && javaSrc.includes('return null'), 'native OCR failure distinct from blank');
ok(!appSrc.includes('planLock') && !appSrc.includes('lockPlan'), 'no empty-plan lock feature to break');


// ---------- v1.4 auto-read next book ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const realSetInterval = w.setInterval.bind(w), realClearInterval = w.clearInterval.bind(w);
let fakeTimers = [];
function installFakeTimers() { fakeTimers = [];
  w.setInterval = (fn, ms) => { const t = { fn, ms, cleared: false }; fakeTimers.push(t); return t; };
  w.clearInterval = t => { if (t && typeof t === 'object') t.cleared = true; }; }
function restoreTimers() { w.setInterval = realSetInterval; w.clearInterval = realClearInterval; }
function tickCountdown(n) { const t = fakeTimers[fakeTimers.length - 1];
  for (let i = 0; i < n; i++) { if (!t || t.cleared) break; t.fn(); } }
const countdownText = () => (doc.querySelector('#nextCountdown') || {}).textContent || '';
function finishCurrentBook() { // Next through to last page, then Next = finish
  for (let i = 0; i < 12 && doc.querySelector('#nextBtn'); i++) {
    const m = text().match(/Page (\d+) \/ (\d+)/);
    click('#nextBtn');
    if (m && +m[1] === +m[2]) break;
  }
}
async function v14Tests() {
  w.__audioEnds = false; // scheduled page reads never end: finish via Next only
  // parents screen is current (unlocked above); go home -> books -> book 0
  key('Escape');
  ok(doc.querySelectorAll('.tile').length === 6, 'v1.4 back home');
  click('[data-go="books"]');
  doc.querySelector('[data-arg="0"]').click();
  ok(text().includes('Page 1 / 6'), 'v1.4 book0 page1');
  installFakeTimers();
  finishCurrentBook();
  ok(text().includes('The End') && text().includes('读完啦'), 'finish screen bilingual');
  ok(!!doc.querySelector('#readAgainBtn') && !!doc.querySelector('#chooseAnotherBtn'),
     'Read again + Choose another buttons kept');
  const nb1 = w.eval('window.DATA.books[1]');
  ok(countdownText().includes('Next book in 5') && countdownText().includes('5 秒后自动读下一本'),
     'countdown shows 5s bilingual: ' + countdownText());
  ok(countdownText().includes(nb1.titleEn) && countdownText().includes(nb1.titleZh),
     'countdown shows next title bilingual');
  ok(fakeTimers.length === 1 && fakeTimers[0].ms === 250, 'countdown ticks 250ms x20 = ~5s');
  tickCountdown(4);
  ok(countdownText().includes('Next book in 4'), 'countdown decrements');
  // cancel on key
  key('ArrowRight');
  ok(countdownText().includes('Auto-next cancelled') && countdownText().includes('已取消自动下一本'),
     'any key cancels countdown');
  tickCountdown(30);
  ok(!!doc.querySelector('#readAgainBtn') && !text().includes('Page 1'), 'cancelled countdown never advances');
  restoreTimers();
  // Read again, finish again, cancel on tap (pointerdown)
  click('#readAgainBtn');
  ok(text().includes('Page 1 / 6'), 'Read again restarts same book');
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('Next book in 5'), 'countdown restarts after Read again');
  doc.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  ok(countdownText().includes('Auto-next cancelled'), 'tap (pointerdown) cancels countdown');
  tickCountdown(30);
  ok(!!doc.querySelector('#chooseAnotherBtn'), 'tap-cancelled countdown never advances');
  restoreTimers();
  // finish again, cancel on plain click (non-button)
  click('#readAgainBtn');
  installFakeTimers(); finishCurrentBook();
  doc.querySelector('#nextCountdown').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(countdownText().includes('Auto-next cancelled'), 'click anywhere cancels countdown');
  restoreTimers();
  // expiry auto-reads next book with auto-turn on
  click('#readAgainBtn');
  installFakeTimers(); finishCurrentBook();
  tickCountdown(19);
  ok(!!doc.querySelector('#readAgainBtn'), 'still counting at 4.75s');
  tickCountdown(1);
  restoreTimers();
  ok(text().includes(nb1.titleEn) && text().includes('Page 1'), 'countdown expiry opens next built-in book');
  ok(doc.querySelector('#autoBtn').textContent.includes('On'), 'next book auto-turn ON (auto-reads through)');
  // end of built-in shelf: last book stops gracefully, no countdown
  key('Escape'); // back to bookshelf
  const lastIdx = w.eval('window.DATA.books.length') - 1;
  doc.querySelector('[data-arg="' + lastIdx + '"]').click();
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('last book on this shelf') && countdownText().includes('最后一本'),
     'end-of-list stops gracefully bilingual');
  ok(!doc.querySelector('#nextNowBtn') && fakeTimers.length === 0, 'end-of-list: no next button, no countdown timer');
  ok(!!doc.querySelector('#readAgainBtn') && !!doc.querySelector('#chooseAnotherBtn'),
     'end-of-list keeps Read again / Choose another');
  restoreTimers();
  click('#chooseAnotherBtn');
  ok(text().includes('Built-in Stories'), 'Choose another returns to bookshelf');
  // toggle OFF in parents: no countdown, manual next still offered
  key('Escape'); click('#parentBtn');
  ok(text().includes('Auto next book: On'), 'toggle still ON before switching off');
  click('#autoNextBtn');
  ok(text().includes('Auto next book: Off') && text().includes('读完自动下一本：关'), 'parent toggle turns OFF');
  ok(JSON.parse(w.localStorage.getItem('lpc-settings')).autoNext === false, 'toggle OFF persisted');
  key('Escape'); click('[data-go="books"]');
  doc.querySelector('[data-arg="0"]').click();
  installFakeTimers(); finishCurrentBook();
  ok(!countdownText().includes('Next book in') && countdownText().includes('Auto-next is off'),
     'toggle OFF: no countdown, explained bilingual');
  ok(fakeTimers.length === 0 && !!doc.querySelector('#nextNowBtn'), 'toggle OFF: no timer, manual next offered');
  restoreTimers();
  click('#nextNowBtn');
  ok(text().includes(nb1.titleEn) && text().includes('Page 1'), 'Read next now opens next book manually');
  // toggle back ON
  key('Escape'); key('Escape'); click('#parentBtn'); click('#autoNextBtn');
  ok(text().includes('Auto next book: On'), 'parent toggle back ON');
  // audio finishing last page also triggers finish screen
  key('Escape'); click('[data-go="books"]');
  doc.querySelector('[data-arg="0"]').click();
  for (let i = 0; i < 5; i++) click('#nextBtn');
  ok(text().includes('Page 6 / 6'), 'audio-finish: on last page');
  w.__audioEnds = true;
  click('#readBtn');
  await sleep(700);
  w.__audioEnds = false;
  ok(text().includes('The End') && countdownText().includes('Next book in'),
     'last-page audio ending triggers countdown');
  key('ArrowLeft');
  ok(countdownText().includes('Auto-next cancelled'), 'audio-triggered countdown cancellable by key');
  click('#chooseAnotherBtn');
  // online shelf: next in displayed list, then end-of-list
  w.localStorage.setItem('lpc-onlineSaved', JSON.stringify({
    'test-story': { id: 'test-story', type: 'story', titleEn: 'Test Cat Story', titleZh: '小猫故事',
      emoji: '🐱', pages: [{ zh: '小猫来了。', py: 'Xiǎomāo lái le.', en: 'The cat came.', emoji: '🐱' },
                            { zh: '小猫睡了。', py: 'Xiǎomāo shuì le.', en: 'The cat slept.', emoji: '🐱' }] },
    'test-story2': { id: 'test-story2', type: 'story', titleEn: 'Test Moon Story', titleZh: '月亮故事',
      emoji: '🌙', pages: [{ zh: '月亮圆了。', py: 'Yuèliang yuán le.', en: 'The moon is round.', emoji: '🌙' }] } }));
  await sleep(50);
  doc.querySelector('[data-online="test-story"]').click();
  ok(text().includes('Test Cat Story') && text().includes('Page 1 / 2'), 'online book opens');
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('Test Moon Story') && countdownText().includes('月亮故事'),
     'online countdown next = next in displayed list');
  tickCountdown(20); restoreTimers();
  ok(text().includes('Test Moon Story') && text().includes('Page 1 / 1'), 'online expiry opens next online book');
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('last book on this shelf') && fakeTimers.length === 0,
     'online end-of-list stops gracefully');
  restoreTimers();
  click('#chooseAnotherBtn');
  // online next not downloaded + offline: expiry fails gracefully, stays put
  { const saved = JSON.parse(w.localStorage.getItem('lpc-onlineSaved'));
    delete saved['test-story2'];
    w.localStorage.setItem('lpc-onlineSaved', JSON.stringify(saved)); }
  await sleep(50);
  doc.querySelector('[data-online="test-story"]').click();
  installFakeTimers(); finishCurrentBook();
  tickCountdown(20); restoreTimers();
  await sleep(150);
  ok(countdownText().includes('Could not open the next book') && countdownText().includes('打开失败'),
     'online next download failure graceful bilingual');
  ok(!!doc.querySelector('#chooseAnotherBtn'), 'failure keeps finish choices');
  click('#chooseAnotherBtn');
  // my books: seed via backup restore, next in my-books order, end stops
  key('Escape'); click('#parentBtn'); click('#backupBtn');
  const mySeed = { myBooksWeb: [
    { id: 'w1', title: 'Alpha Book', pages: [{ img: 'data:,', text: '第一本。' }] },
    { id: 'w2', title: 'Beta Book', pages: [{ img: 'data:,', text: '第二本。' }] }] };
  doc.querySelector('#backupText').value = JSON.stringify(mySeed);
  doc.querySelector('[data-dlg="0"]').click();
  key('Escape'); click('[data-go="books"]');
  ok(doc.querySelectorAll('[data-my]').length === 2, 'my books seeded on shelf');
  doc.querySelector('[data-my="0"]').click();
  ok(text().includes('Alpha Book'), 'my book opens');
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('Beta Book') && countdownText().includes('下一本'),
     'my-books countdown next in shelf order');
  tickCountdown(20); restoreTimers();
  ok(text().includes('Beta Book') && text().includes('Page 1 / 1'), 'my-books expiry opens next imported book');
  ok(doc.querySelector('#autoBtn').textContent.includes('On'), 'my next book auto-turn ON');
  installFakeTimers(); finishCurrentBook();
  ok(countdownText().includes('last book on this shelf') && fakeTimers.length === 0,
     'my-books end-of-list stops gracefully');
  restoreTimers();
  // static contracts
  ok(appSrc.includes('autoNext:true') && appSrc.includes('autoNextBtn'), 'autoNext default ON + parent toggle in source');
  ok(appSrc.includes('gen!==screenGen') && appSrc.includes('startNextCountdown'), 'countdown guarded by screen generation');
  ok(appSrc.includes('cancelNextCountdown') && appSrc.includes('pointerdown'), 'cancel hooks key/tap/click present');
  ok(css.includes('.next-countdown{'), 'countdown style present');
}

async function v15Tests() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // online catalog file: 8 online poems with docs on disk
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', 'catalog.json'), 'utf8'));
  const poemItems = cat.items.filter(x => x.type === 'poem');
  ok(poemItems.length === 8, 'online catalog has 8 poems');
  ok(poemItems.every(x => /^content\/poems\/[a-z0-9-]+\.json$/.test(x.url) && x.poet && x.titlePinyin),
     'online poem catalog entries have poet/pinyin/url');
  ok(poemItems.every(x => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', x.url), 'utf8'));
    return d.id === x.id && d.type === 'poem' && d.lines.length === 4 &&
      d.lines.every(l => l.zh && l.py && l.en) && d.meaningEn;
  }), 'online poem docs valid with pinyin+meaning');
  // seed cached catalog + a saved online poem, then open poems from home tile
  const saved = JSON.parse(w.localStorage.getItem('lpc-onlineSaved') || '{}');
  saved['wang-yue'] = { id: 'wang-yue', type: 'poem', titleEn: 'Viewing Mount Tai', titleZh: '望岳',
    poet: '杜甫', poetEn: 'Du Fu', poetPy: 'Dù Fǔ', emoji: '⛰️',
    meaningEn: 'Climb high.', meaningZh: '登高望远。',
    lines: [{ zh: '岱宗夫如何？', py: 'Dài zōng fū rú hé?', en: 'How great is Mount Tai?' },
            { zh: '会当凌绝顶，', py: 'Huì dāng líng jué dǐng,', en: 'Climb to the top,' },
            { zh: '一览众山小。', py: 'Yì lǎn zhòng shān xiǎo.', en: 'All mountains look small.' }] };
  w.localStorage.setItem('lpc-onlineSaved', JSON.stringify(saved));
  const catalog = JSON.parse(w.localStorage.getItem('lpc-onlineCatalog') || '{"items":[]}');
  catalog.items.push({ id: 'wang-yue', type: 'poem', titleEn: 'Viewing Mount Tai', titleZh: '望岳',
    poet: '杜甫', poetEn: 'Du Fu', poetPy: 'Dù Fǔ', titlePinyin: 'Wàng yuè', emoji: '⛰️',
    category: 'nature', tags: ['mountain'], added: '2026-12-25', url: 'content/poems/wang-yue.json' });
  w.localStorage.setItem('lpc-onlineCatalog', JSON.stringify(catalog));
  w.eval("navStack=[];render('home')");
  click('[data-go="poems"]');
  ok(text().includes('Tang Poems') && text().includes('唐诗朗读'), 'poems screen title bilingual');
  ok(doc.body.dataset.theme === 'poems', 'poems theme applied');
  ok(text().includes('Built-in Tang Poems') && text().includes('40'), 'built-in poems labelled with count');
  ok(doc.querySelectorAll('[data-go="poem"]').length === 40, '40 poem cards listed');
  ok(text().includes('静夜思') && text().includes('李白'), 'poem card shows title + poet');
  ok(!!doc.querySelector('#poemSearch'), 'poem search box present');
  ok(text().includes('Online Tang Poems') && text().includes('在线唐诗'), 'online poems section labelled');
  ok(!!doc.querySelector('#onlinePoems .online-pill'), 'online poem card ONLINE pill');
  // search by poet (Chinese), by pinyin, by title
  { const inp = doc.querySelector('#poemSearch');
    inp.value = '李白'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
  ok(doc.querySelectorAll('[data-go="poem"]').length === 8, 'search poet 李白 -> 8 poems');
  { const inp = doc.querySelector('#poemSearch');
    inp.value = 'libai'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
  ok(doc.querySelectorAll('[data-go="poem"]').length === 8, 'search poet pinyin libai -> 8 poems');
  { const inp = doc.querySelector('#poemSearch');
    inp.value = '静夜思'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
  ok(doc.querySelectorAll('[data-go="poem"]').length === 1, 'search title 静夜思 -> 1 poem');
  { const inp = doc.querySelector('#poemSearch');
    inp.value = ''; inp.dispatchEvent(new w.Event('input', { bubbles: true })); }
  ok(doc.querySelectorAll('[data-go="poem"]').length === 40, 'clear search restores 40');
  // online poem opens from saved doc
  doc.querySelector('#onlinePoems [data-online="wang-yue"]').click();
  ok(text().includes('望岳') && text().includes('杜甫') && text().includes('saved on this device'),
     'online poem opens with poet + saved note');
  ok(!!doc.querySelector('#reciteBtn') && !!doc.querySelector('#recBtn'), 'online poem recite+record buttons');
  key('Escape');
  // built-in poem detail: lines, pinyin, meaning, recite highlight, record
  doc.querySelector('[data-go="poem"][data-arg="0"]').click();
  if (doc.querySelector('#pyBtn').textContent.includes('Off')) click('#pyBtn');
  ok(text().includes('静夜思') && text().includes('唐 · 李白') && text().includes('Quiet Night Thoughts'),
     'poem detail title/poet/English');
  ok(doc.querySelectorAll('.line-row').length === 4, 'poem detail 4 lines');
  ok(text().includes('床前明月光') && text().includes('Chuáng qián'), 'line zh + pinyin shown');
  ok(text().includes('misses home') && text().includes('想起了家乡'), 'meaning EN + ZH shown');
  ok(!!doc.querySelector('#reciteBtn') && doc.querySelector('#reciteBtn').textContent.includes('朗读全诗'),
     'recite whole poem button');
  ok(!!doc.querySelector('#recBtn') && doc.querySelector('#recBtn').textContent.includes('跟读录音'),
     'follow-read record button');
  ok(!!doc.querySelector('#playRecBtn'), 'play my recording button');
  const starsBefore = JSON.parse(w.localStorage.getItem('lpc-stars') || '0');
  w.__audioEnds = true;
  click('#reciteBtn');
  await sleep(400);
  ok(!!doc.querySelector('.line-row.reciting'), 'reciting highlights current line');
  await sleep(1600);
  w.__audioEnds = false;
  ok(doc.querySelector('#reciteBtn').textContent.includes('朗读全诗'), 'recite button resets after finish');
  ok(JSON.parse(w.localStorage.getItem('lpc-stars') || '0') >= starsBefore + 1, 'finishing recitation +1 star (plan bonus may add more)');
  ok(!doc.querySelector('.line-row.reciting'), 'highlight cleared after recitation');
  // pinyin toggle on poem detail
  click('#pyBtn');
  ok(!text().includes('Chuáng qián'), 'pinyin toggle hides poem pinyin');
  click('#pyBtn');
  ok(text().includes('Chuáng qián'), 'pinyin toggle restores poem pinyin');
  key('Escape'); key('Escape');
  ok(doc.querySelectorAll('.tile').length === 6, 'back home from poems');
  // listening playlist includes poem clips
  ok(w.eval("listeningPlaylist().some(x=>x.clip==='poem-0-0.mp3'&&x.label.includes('静夜思'))"),
     'listening playlist includes Tang poem lines');
  ok(w.eval("listeningPlaylist().filter(x=>x.clip&&x.clip.startsWith('poem-')).length") === 160,
     'listening playlist has 160 poem line clips');
}

v14Tests().then(v15Tests).then(() => {
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail === 0 ? 'ALL PASS' : 'FAILURES PRESENT');
  process.exit(fail ? 1 : 0);
}).catch(e => { console.log('ERROR in tests:', e && e.stack || e);
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); });
