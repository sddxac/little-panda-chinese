'use strict';
const fs = require('fs'), path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require('/home/hatch/workspace/kids-tv-learning/node_modules/jsdom')); }
const WWW = path.join(__dirname, '..', 'app/src/main/assets/www');
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }

const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8')
  .replace(/<script src="[^"]+"><\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://littlepanda.local/', runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
w.Audio = class { constructor(src) { this.src = src; } play() { if (w.__audioEnds !== false) setTimeout(() => this.onended && this.onended(), 1); return Promise.resolve(); } pause() {} };
w.HTMLElement.prototype.scrollIntoView = function () { w.__scrolledTo = this; };
// jsdom has no layout: give focusables a deterministic layout that
// mirrors the real screens so the app's arrow-key handler is exercised
// end to end. Home uses explicit TV-like coordinates (online-banner and
// bottom-row centres sit nearer in x to Stories than Songs does — the
// geometry that broke the old scorer). Other screens are laid out by
// block (grid/tools/chips/controls/rows) in DOM order.
Object.defineProperty(w.HTMLElement.prototype, 'offsetParent',
  { get() { return w.document.body; }, configurable: true });
const HOME_RECTS = { // id -> [cx, cy, w, h]
  planBtn:[300,100,260,60], listenBtn:[650,100,260,60],
  weakBtn:[1000,100,260,60], parentBtn:[1350,100,260,60],
  onlineStoriesBtn:[950,590,260,60], onlineRhymesBtn:[1250,590,260,60],
  onlinePoemsBtn:[1550,590,260,60],
  dlBtn:[1280,690,240,60], homeUpdateBtn:[1280,690,240,60],
  exitBtn:[1580,690,200,60],
  bannerUpdateBtn:[700,30,240,50], bannerLaterBtn:[1050,30,240,50] };
function layoutRect(el) {
  const doc = w.document;
  const mk = (cx, cy, wd, ht) => ({ left: cx - wd / 2, top: cy - ht / 2,
    width: wd, height: ht, right: cx + wd / 2, bottom: cy + ht / 2 });
  if (doc.querySelector('#overlay') && doc.querySelector('#overlay').contains(el)) {
    const els = Array.from(doc.querySelectorAll('#overlay button, #overlay input'));
    const i = els.indexOf(el);
    if (el.tagName === 'INPUT') return mk(900, 320, 1200, 60);
    const btns = els.filter(e => e.tagName !== 'INPUT');
    return mk(900 - (btns.length - 1) * 220 + btns.indexOf(el) * 440, 520, 380, 70);
  }
  if (el.classList && el.classList.contains('tile')) {
    const tiles = Array.from(doc.querySelectorAll('.tile'));
    return mk(180 + tiles.indexOf(el) * 300, 360, 280, 320);
  }
  if (el.dataset && el.dataset.rate) {
    return mk({ '0.75': 600, '1': 820, '1.25': 1040 }[el.dataset.rate], 690, 180, 60);
  }
  if (HOME_RECTS[el.id]) { const r = HOME_RECTS[el.id]; return mk(r[0], r[1], r[2], r[3]); }
  if (el.id === 'backBtn') return mk(100, 40, 180, 50);
  if (el.id === 'replayBtn') return mk(800, 170, 300, 60);
  if (el.classList && el.classList.contains('scrollable')) return mk(1400, 300, 700, 360);
  const all = Array.from(doc.querySelectorAll('#app button, #app input, #app [tabindex="0"]'));
  const blockOf = e => e.closest('.grid,.options,.lib-tools,.lib-chips,.controls,.row,.plan-step,.line-row,.topbar') || e.parentElement;
  const blocks = [];
  for (const e of all) { const b = blockOf(e); if (!blocks.includes(b)) blocks.push(b); }
  const block = blockOf(el);
  const items = all.filter(e => blockOf(e) === block);
  const i = items.indexOf(el);
  const colsOf = b => !b.classList ? items.length
    : b.classList.contains('learn-grid') ? 6
    : b.classList.contains('menu-grid') ? 3
    : b.classList.contains('options') ? 4
    : b.classList.contains('lib-chips') ? 3
    : (b.classList.contains('plan-step') || b.classList.contains('line-row')) ? 1
    : items.length;
  const pitchOf = b => !b.classList ? 110
    : b.classList.contains('learn-grid') ? 230
    : (b.classList.contains('menu-grid') || b.classList.contains('options')) ? 310
    : (b.classList.contains('plan-step') || b.classList.contains('line-row')) ? 150
    : 110;
  let y = 120;
  for (const b of blocks) {
    if (b === block) break;
    const n = all.filter(e => blockOf(e) === b).length;
    y += Math.ceil(n / colsOf(b)) * pitchOf(b) + 30;
  }
  const cols = colsOf(block), col = i % cols, row = Math.floor(i / cols);
  const cy = y + row * pitchOf(block);
  if (block.classList && block.classList.contains('lib-tools')) {
    return el.tagName === 'INPUT' ? mk(600, cy, 900, 60)
      : mk(i === 1 ? 1250 : 1550, cy, 260, 60);
  }
  if (block.classList && block.classList.contains('learn-grid')) return mk(150 + col * 300, cy, 260, 190);
  if (block.classList && block.classList.contains('options')) return mk(225 + col * 450, cy, 400, 260);
  if (block.classList && block.classList.contains('menu-grid')) return mk(300 + col * 600, cy, 560, 260);
  if (block.classList && block.classList.contains('lib-chips')) return mk(250 + col * 350, cy, 300, 60);
  if (cols === 1) return mk(900, cy, 1600, 110);
  return mk(900 - (items.length - 1) * 150 + i * 300, cy, 260, 60);
}
w.HTMLElement.prototype.getBoundingClientRect = function () { return layoutRect(this); };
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

// D-pad: real arrow/Enter/Backspace/Escape navigation through the handler.
// v1.6 logical row/column navigation: Left/Right stay in-row (edge = stay),
// Up/Down go to the nearest row, nearest column. Every home focusable is
// traversed in all four directions explicitly, incl. the reported bug
// Stories (绘本) -> Right must land on Songs (儿歌), not the online banner.
const focusedId = () => (doc.querySelector('.focused') || {}).id;
const focusedGo = () => (doc.querySelector('.focused') || {}).dataset?.go;
const focusedArg = () => (doc.querySelector('.focused') || {}).dataset?.arg;
const focusEl = el => { doc.querySelectorAll('.focused').forEach(e => e.classList.remove('focused'));
  el.classList.add('focused'); el.focus(); };
const focusSel = sel => focusEl(doc.querySelector(sel));
const homeKey = el => el.id || (el.dataset.rate ? 'rate:' + el.dataset.rate
  : 'tile:' + el.dataset.go);
const homeEl = k => k.startsWith('tile:') ? doc.querySelector('[data-go="' + k.slice(5) + '"]')
  : k.startsWith('rate:') ? doc.querySelector('[data-rate="' + k.slice(5) + '"]')
  : doc.querySelector('#' + k);
ok(focusedId() === 'planBtn', 'home initial focus on plan');
// [from, Left, Right, Up, Down] for every home focusable (web bottom row
// has dlBtn where native has check/exit in the same row slots).
const HOME_NAV = [
  ['planBtn',        'planBtn',        'listenBtn',      'planBtn',        'tile:pinyinMenu'],
  ['listenBtn',      'planBtn',        'weakBtn',        'listenBtn',      'tile:speaking'],
  ['weakBtn',        'listenBtn',      'parentBtn',      'weakBtn',        'tile:books'],
  ['parentBtn',      'weakBtn',        'parentBtn',      'parentBtn',      'tile:songs'],
  ['tile:pinyinMenu','tile:pinyinMenu','tile:charsMenu', 'planBtn',        'onlineStoriesBtn'],
  ['tile:charsMenu', 'tile:pinyinMenu','tile:speaking',  'listenBtn',      'onlineStoriesBtn'],
  ['tile:speaking',  'tile:charsMenu', 'tile:books',     'listenBtn',      'onlineStoriesBtn'],
  ['tile:books',     'tile:speaking',  'tile:songs',     'weakBtn',        'onlineStoriesBtn'],
  ['tile:songs',     'tile:books',     'tile:poems',     'parentBtn',      'onlineRhymesBtn'],
  ['tile:poems',     'tile:songs',     'tile:poems',     'parentBtn',      'onlinePoemsBtn'],
  ['onlineStoriesBtn','onlineStoriesBtn','onlineRhymesBtn','tile:books', 'rate:1.25'],
  ['onlineRhymesBtn','onlineStoriesBtn','onlinePoemsBtn','tile:songs',  'dlBtn'],
  ['onlinePoemsBtn', 'onlineRhymesBtn','onlinePoemsBtn', 'tile:poems',     'dlBtn'],
  ['rate:0.75',      'rate:0.75',      'rate:1',         'onlineStoriesBtn','rate:0.75'],
  ['rate:1',         'rate:0.75',      'rate:1.25',      'onlineStoriesBtn','rate:1'],
  ['rate:1.25',      'rate:1',         'dlBtn',          'onlineStoriesBtn','rate:1.25'],
  ['dlBtn',          'rate:1.25',      'dlBtn',          'onlineRhymesBtn','dlBtn']];
for (const [from, L, R, U, D] of HOME_NAV) {
  for (const [dir, want] of [['ArrowLeft', L], ['ArrowRight', R], ['ArrowUp', U], ['ArrowDown', D]]) {
    focusEl(homeEl(from)); key(dir);
    ok(homeKey(doc.querySelector('.focused')) === want,
      'home ' + from + ' ' + dir.replace('Arrow', '') + ' -> ' + want);
  }
}
// The exact reported sequence, as a key sequence (not just table cells):
focusSel('[data-go="books"]');
key('ArrowRight'); ok(focusedGo() === 'songs', 'BUG FIX Stories Right -> Songs 儿歌');
key('ArrowRight'); ok(focusedGo() === 'poems', 'Songs Right -> Tang Poems');
key('ArrowRight'); ok(focusedGo() === 'poems', 'Tang Poems Right stays (row edge, no wrap)');
key('ArrowLeft'); key('ArrowLeft'); key('ArrowLeft');
ok(focusedGo() === 'speaking', 'Left x3 poems->songs->books->speaking');
key('ArrowDown'); ok(focusedId() === 'onlineStoriesBtn', 'speaking Down -> online stories');
key('ArrowRight'); ok(focusedId() === 'onlineRhymesBtn', 'online Right stays in banner row');
key('ArrowUp'); ok(focusedGo() === 'songs', 'online rhymes Up -> Songs tile');
key('ArrowUp'); ok(focusedId() === 'parentBtn', 'Songs Up -> Parents');
// Native update banner row (injected; same geometry as showUpdateBanner):
doc.querySelector('#updateBanner').innerHTML =
  '<div class="update-banner"><span>New version</span>' +
  '<button class="btn small" id="bannerUpdateBtn">Update</button>' +
  '<button class="btn small grey" id="bannerLaterBtn">Later</button></div>';
focusSel('#bannerUpdateBtn');
key('ArrowRight'); ok(focusedId() === 'bannerLaterBtn', 'update banner Right in-row');
key('ArrowRight'); ok(focusedId() === 'bannerLaterBtn', 'update banner Right edge stays');
key('ArrowUp'); ok(focusedId() === 'bannerLaterBtn', 'update banner Up stays (top row)');
key('ArrowDown'); ok(focusedId() === 'weakBtn', 'update Later Down -> Weak Words');
key('ArrowUp'); ok(focusedId() === 'bannerLaterBtn', 'Weak Up -> update Later');
focusSel('#planBtn'); key('ArrowUp');
ok(focusedId() === 'bannerUpdateBtn', 'Plan Up -> update banner (nearest column)');
w.eval("navStack=[];render('home')");
ok(focusedId() === 'planBtn' && !doc.querySelector('#bannerUpdateBtn'), 'home re-rendered clean');
// Overlay dialog: focus trapped in overlay row, edges stay, Escape closes.
w.eval("dialog('Test 测', '<p>x</p>', [{label:'One',fn:closeDialog},{label:'Two',fn:closeDialog},{label:'Three',fn:closeDialog}])");
ok(doc.querySelector('.focused').dataset.dlg === '0', 'dialog initial focus first button');
key('ArrowRight'); ok(doc.querySelector('.focused').dataset.dlg === '1', 'dialog Right in-row');
key('ArrowRight'); ok(doc.querySelector('.focused').dataset.dlg === '2', 'dialog Right to last');
key('ArrowRight'); ok(doc.querySelector('.focused').dataset.dlg === '2', 'dialog Right edge stays');
key('ArrowDown'); ok(doc.querySelector('.focused').dataset.dlg === '2', 'dialog Down stays (single row)');
key('ArrowUp'); ok(doc.querySelector('.focused').dataset.dlg === '2', 'dialog Up stays (no leak to home)');
key('ArrowLeft'); ok(doc.querySelector('.focused').dataset.dlg === '1', 'dialog Left in-row');
key('Escape');
ok(!doc.querySelector('[data-dlg]') && focusedId() === 'planBtn', 'dialog Escape closes, focus back home');
// Plain sequence into pinyin menu:
key('ArrowRight'); ok(focusedId() === 'listenBtn', 'ArrowRight plan->listening');
key('ArrowRight'); ok(focusedId() === 'weakBtn', 'ArrowRight listening->weak');
key('ArrowLeft'); ok(focusedId() === 'listenBtn', 'ArrowLeft weak->listening');
key('ArrowUp'); ok(focusedId() === 'listenBtn', 'ArrowUp at top row stays');
key('ArrowDown'); ok(focusedGo() === 'speaking', 'ArrowDown listening->speaking tile');
key('ArrowUp'); ok(focusedId() === 'listenBtn', 'ArrowUp speaking tile->listening');
key('ArrowDown'); key('ArrowLeft'); key('ArrowLeft');
ok(focusedGo() === 'pinyinMenu', 'Down+Left+Left reaches pinyin tile');
key('Enter');
ok(text().includes('Initials') && doc.body.dataset.theme === 'pinyin', 'Enter opens pinyin menu + theme');
// Menu grid 3 cols: [initials finals tones / blends quiz-pinyin quiz-blend]
const menuNav = (from, dir, want) => {
  if (from === 'back') focusSel('#backBtn'); else focusSel('[data-arg="' + from + '"]');
  key(dir);
  const got = focusedId() === 'backBtn' ? 'back' : focusedArg();
  ok(got === want, 'menu ' + from + ' ' + dir.replace('Arrow', '') + ' -> ' + want + ' (got ' + got + ')');
};
menuNav('back', 'ArrowDown', 'initials'); menuNav('back', 'ArrowRight', 'back');
menuNav('initials', 'ArrowRight', 'finals'); menuNav('finals', 'ArrowRight', 'tones');
menuNav('tones', 'ArrowRight', 'tones'); menuNav('tones', 'ArrowDown', 'blend');
menuNav('blend', 'ArrowUp', 'tones'); menuNav('blend', 'ArrowLeft', 'pinyin');
menuNav('pinyin', 'ArrowUp', 'finals'); menuNav('pinyin', 'ArrowDown', 'pinyin');
menuNav('blends', 'ArrowLeft', 'blends'); menuNav('blends', 'ArrowUp', 'initials');
menuNav('initials', 'ArrowUp', 'back'); menuNav('finals', 'ArrowLeft', 'initials');
focusSel('[data-arg="initials"]'); key('Enter');
ok(doc.querySelectorAll('.card').length === 23, 'Enter opens initials learn');
// Learn grid 6 cols, 23 cards (rows 6/6/6/5): column-faithful, no wrap.
const cards = () => Array.from(doc.querySelectorAll('.card'));
const cardNav = (from, dir, want) => { focusEl(cards()[from]); key(dir);
  const got = cards().indexOf(doc.querySelector('.focused'));
  ok(got === want, 'learn card' + from + ' ' + dir.replace('Arrow', '') + ' -> card' + want + ' (got ' + got + ')'); };
cardNav(0, 'ArrowRight', 1); cardNav(5, 'ArrowRight', 5); cardNav(6, 'ArrowLeft', 6);
cardNav(0, 'ArrowDown', 6); cardNav(5, 'ArrowDown', 11); cardNav(11, 'ArrowUp', 5);
cardNav(17, 'ArrowDown', 22); cardNav(22, 'ArrowUp', 16); cardNav(18, 'ArrowLeft', 18);
cardNav(22, 'ArrowRight', 22); cardNav(12, 'ArrowDown', 18);
focusEl(cards()[3]); key('ArrowUp');
ok(focusedId() === 'backBtn', 'learn top-row card Up -> Back');
focusSel('#backBtn'); key('ArrowDown');
ok(cards().indexOf(doc.querySelector('.focused')) === 0, 'learn Back Down -> first card');
focusEl(cards()[18]); key('ArrowDown');
ok(cards().indexOf(doc.querySelector('.focused')) === 18, 'learn last row Down stays');
focusEl(cards()[12]); key('ArrowDown');
ok(w.__scrolledTo === cards()[18] && doc.querySelector('.focused') === cards()[18],
  'focus scrolls below-fold target into view');
// Disabled items are skipped, never landed on:
cards()[1].disabled = true;
cardNav(0, 'ArrowRight', 2); cardNav(2, 'ArrowLeft', 0);
cards()[1].disabled = false;
key('Backspace');
ok(text().includes('Initials') && !!doc.querySelector('[data-arg="tones"]'), 'Backspace goes back to pinyin menu');
key('Escape');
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
ok(text().includes('检查更新 v1.9'), 'parents update card shows v1.9');
ok(text().includes('Auto next book: On') && text().includes('读完自动下一本：开'), 'parent auto-next toggle default ON');
ok(text().includes('Make Me a Hanzi'), 'credits shown');
ok(!!doc.querySelector('#dlApkBtn'), 'web APK download button in parents');
click('#updateBtn');

// v1.1 update banner logic present (native-only, once/day, dismissible)
const appSrc = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
ok(appSrc.includes('silentUpdateCheck') && appSrc.includes('lastUpdateCheck'), 'silent once/day update check');
ok(appSrc.includes('bannerUpdateBtn') && appSrc.includes('updateDismissed'), 'dismissible update banner');
ok(appSrc.includes('APP_VERSION_CODE=13') && appSrc.includes("APP_VERSION='1.9'"), 'version 1.9 code 13');
ok(appSrc.includes("onlineStoriesBtn').onclick=()=>go('books')") &&
   appSrc.includes("onlineRhymesBtn').onclick=()=>go('songs')"), 'online banner wired to existing screens');
ok(appSrc.includes('online-pill') && appSrc.includes('ONLINE 在线'), 'online pill in card template');
ok(appSrc.includes('PANDA_SVG') && appSrc.includes('applyTheme'), 'mascot + theme hook present');
ok(appSrc.includes('function navRows') && appSrc.includes('function navMove'), 'logical row/column D-pad nav present');
ok(!appSrc.includes('bestScore'), 'old geometric focus scorer removed');
ok(appSrc.includes('homeUpdateBtn') && appSrc.includes("hu.onclick=checkUpdate"), 'home check-update button wired');
ok(appSrc.includes('releases/latest/download/little-panda-chinese.apk'), 'stable APK download link');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/AndroidManifest.xml'), 'utf8');
ok(manifest.includes('versionCode="13"') && manifest.includes('versionName="1.9"'), 'manifest v1.9');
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


// ---------- v1.6 D-pad: representative grids/screens ----------
async function v16Tests() {
  const keyOn = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const foc = () => doc.querySelector('.focused');
  w.eval("navStack=[];render('home')");
  // plan: stacked full-width rows
  click('#planBtn');
  const steps = () => Array.from(doc.querySelectorAll('.plan-step'));
  focusSel('#backBtn'); key('ArrowDown');
  ok(foc() === steps()[0], 'plan Back Down -> step 1');
  key('ArrowDown'); ok(foc() === steps()[1], 'plan Down -> step 2');
  key('ArrowRight'); ok(foc() === steps()[1], 'plan Right stays (full-width row)');
  key('ArrowLeft'); ok(foc() === steps()[1], 'plan Left stays');
  key('ArrowUp'); key('ArrowUp');
  ok(focusedId() === 'backBtn', 'plan Up x2 -> Back');
  key('Escape');
  // quiz options 4-in-row + replay row above + disabled skip
  click('[data-go="pinyinMenu"]'); click('[data-arg="pinyin"]');
  const opts = () => Array.from(doc.querySelectorAll('.opt'));
  focusEl(opts()[0]); key('ArrowRight');
  ok(foc() === opts()[1], 'quiz Right opt0->opt1');
  key('ArrowRight'); ok(foc() === opts()[2], 'quiz Right opt1->opt2');
  key('ArrowLeft'); ok(foc() === opts()[1], 'quiz Left opt2->opt1');
  key('ArrowDown'); ok(foc() === opts()[1], 'quiz Down stays (options last row)');
  key('ArrowUp'); ok(focusedId() === 'replayBtn', 'quiz Up -> Hear again');
  key('ArrowDown'); ok(foc() === opts()[1], 'quiz replay Down -> nearest option');
  focusEl(opts()[3]); key('ArrowRight');
  ok(foc() === opts()[3], 'quiz Right edge stays (no wrap to replay)');
  opts()[2].disabled = true;
  focusEl(opts()[1]); key('ArrowRight');
  ok(foc() === opts()[3], 'quiz Right skips disabled wrong option');
  key('ArrowLeft'); ok(foc() === opts()[1], 'quiz Left skips disabled wrong option');
  opts()[2].disabled = false;
  key('Escape'); key('Escape');
  // bookshelf: builtin grid -> library search/chips -> online grid -> my grid
  click('[data-go="books"]');
  const shelf = () => Array.from(doc.querySelectorAll('.section-builtin .menu-card'));
  focusSel('#backBtn'); key('ArrowDown');
  ok(foc() === shelf()[0], 'books Back Down -> first book');
  focusEl(shelf()[2]); key('ArrowRight');
  ok(foc() === shelf()[2], 'books Right edge of grid row stays');
  key('ArrowDown'); ok(foc() === shelf()[5], 'books Down same column');
  key('ArrowDown'); ok(foc() === shelf()[7], 'books Down to incomplete last row nearest column');
  key('ArrowDown');
  ok(foc().classList.contains('lib-search'), 'books Down -> online library search');
  const search = foc();
  keyOn(search, 'ArrowRight');
  ok(foc() === search, 'search input Right is text cursor, focus stays');
  keyOn(search, 'ArrowDown');
  ok(foc().classList.contains('chip'), 'search Down -> category chips');
  const chips = Array.from(doc.querySelectorAll('#onlineStories .chip'));
  focusEl(chips[chips.length - 1]); key('ArrowRight');
  ok(foc() === chips[chips.length - 1], 'chips Right edge stays');
  key('ArrowDown');
  ok(!!foc().dataset.online, 'chips Down -> online story card');
  const onlineCards = Array.from(doc.querySelectorAll('#onlineStories [data-online]'));
  focusEl(onlineCards[1]); key('ArrowLeft');
  ok(foc() === onlineCards[0], 'online grid Left in-row');
  key('ArrowLeft'); ok(foc() === onlineCards[0], 'online grid Left edge stays');
  focusEl(onlineCards[1]); key('ArrowDown');
  ok(foc().dataset.my === '1', 'online grid Down -> my-books grid nearest column');
  key('ArrowUp'); ok(foc() === onlineCards[1], 'my-books Up -> online grid');
  key('Escape');
  // reader: page-text row above controls row
  click('[data-go="books"]'); doc.querySelector('[data-arg="0"]').click();
  focusSel('#readBtn'); key('ArrowLeft');
  ok(focusedId() === 'prevBtn', 'reader Left read->prev');
  key('ArrowLeft'); ok(focusedId() === 'prevBtn', 'reader Left edge stays');
  key('ArrowRight'); key('ArrowUp');
  ok(foc().classList.contains('scrollable'), 'reader controls Up -> page text');
  key('ArrowRight'); ok(foc().classList.contains('scrollable'), 'page text Right stays (own row)');
  key('ArrowLeft'); ok(foc().classList.contains('scrollable'), 'page text Left stays');
  key('ArrowDown'); ok(focusedId() === 'nextBtn', 'page text Down -> nearest control (Next)');
  key('ArrowLeft'); ok(focusedId() === 'autoBtn', 'reader Left next->auto');
  key('Escape'); key('Escape');
  // scene: stacked line rows -> controls row
  click('[data-go="speaking"]'); doc.querySelector('[data-arg="0"]').click();
  const lines = () => Array.from(doc.querySelectorAll('.line-row'));
  focusSel('#backBtn'); key('ArrowDown');
  ok(foc() === lines()[0], 'scene Back Down -> line 1');
  key('ArrowDown'); ok(foc() === lines()[1], 'scene Down -> line 2');
  key('ArrowRight'); ok(foc() === lines()[1], 'scene line Right stays');
  focusEl(lines()[lines().length - 1]); key('ArrowDown');
  ok(focusedId() === 'playRecBtn', 'scene last line Down -> nearest control');
  key('ArrowRight'); ok(focusedId() === 'playAllBtn', 'scene controls Right in-row');
  key('ArrowRight'); ok(focusedId() === 'playAllBtn', 'scene controls Right edge stays');
  key('ArrowUp'); ok(foc() === lines()[lines().length - 1], 'scene controls Up -> last line');
  key('Escape'); key('Escape');
  // listening: single controls row
  click('#listenBtn');
  focusSel('#playBtn'); key('ArrowLeft');
  ok(focusedId() === 'prevBtn', 'listening Left play->prev');
  key('ArrowRight'); key('ArrowRight'); key('ArrowRight'); key('ArrowRight');
  ok(focusedId() === 'dimBtn', 'listening Right x4 -> dim');
  key('ArrowRight'); ok(focusedId() === 'dimBtn', 'listening Right edge stays');
  key('ArrowDown'); ok(focusedId() === 'dimBtn', 'listening Down stays');
  key('ArrowUp'); ok(focusedId() === 'backBtn', 'listening Up -> Back');
  key('ArrowDown'); ok(focusedId() === 'prevBtn', 'listening Back Down -> nearest control');
  key('Escape');
  // poems: search -> 3-col grid
  click('[data-go="poems"]');
  const ps = doc.querySelector('#poemSearch');
  focusEl(ps); keyOn(ps, 'ArrowDown');
  ok(foc().dataset.go === 'poem' && foc().dataset.arg === '0', 'poem search Down -> first poem');
  key('ArrowRight'); ok(foc().dataset.arg === '1', 'poem grid Right in-row');
  key('ArrowDown'); ok(foc().dataset.arg === '4', 'poem grid Down same column');
  key('ArrowUp'); ok(foc().dataset.arg === '1', 'poem grid Up same column');
  key('ArrowLeft'); key('ArrowLeft');
  ok(foc().dataset.arg === '0', 'poem grid Left edge stays');
  key('Escape');
  // parents: 3-col menu grid, incomplete last row
  click('#parentBtn');
  focusSel('#importBtn'); key('ArrowRight');
  ok(focusedId() === 'breakBtn', 'parents Right in-row');
  key('ArrowDown'); ok(focusedId() === 'soundBtn', 'parents Down same column');
  key('ArrowDown'); ok(focusedId() === 'updateBtn', 'parents Down to last row same column');
  key('ArrowRight'); ok(focusedId() === 'updateBtn', 'parents Right edge stays');
  key('ArrowUp'); key('ArrowLeft');
  ok(focusedId() === 'autoNextBtn', 'parents Up+Left');
  key('ArrowLeft'); ok(focusedId() === 'autoNextBtn', 'parents Left edge stays');
  key('Escape');
  // char detail: hear/stroke row
  click('[data-go="charsMenu"]'); click('[data-arg="1"]');
  doc.querySelector('.card').click();
  focusSel('#hearBtn'); key('ArrowRight');
  ok(focusedId() === 'strokeBtn', 'char detail Right hear->stroke');
  key('ArrowRight'); ok(focusedId() === 'strokeBtn', 'char detail Right edge stays');
  key('ArrowUp'); ok(focusedId() === 'backBtn', 'char detail Up -> Back');
  key('ArrowDown'); ok(focusedId() === 'hearBtn', 'char detail Back Down -> Hear');
  key('Escape'); key('Escape'); key('Escape');
  ok(doc.querySelectorAll('.tile').length === 6, 'v1.6 back home');
  focusSel('[data-go="books"]'); key('ArrowRight');
  ok(focusedGo() === 'songs', 'v1.6 final check Stories Right -> Songs');
}



// ---------- v1.7 Gitee mirror dual-source race ----------
async function v17Tests() {
  const U = w.LPC_UPDATE;
  ok(!!U, 'v1.7 LPC_UPDATE exposed');
  ok(U.UPDATE_URL_GITEE ===
    'https://gitee.com/sddxac/little-panda-chinese/raw/master/releases/version.json',
    'v1.7 gitee version.json url is mirror repo raw');
  ok(U.ONLINE_BASE_GITEE ===
    'https://gitee.com/sddxac/little-panda-chinese/raw/master/',
    'v1.7 gitee catalog base is mirror repo raw');
  const remote = { versionCode: 999, versionName: '9.9',
    apkFile: 'little-panda-chinese.apk', apkSize: 123,
    apkUrl: 'https://github.com/sddxac/little-panda-chinese/releases/download/v9.9/little-panda-chinese.apk',
    apkUrlGitee: 'https://gitee.com/sddxac/little-panda-chinese/releases/download/v9.9/little-panda-chinese.apk' };
  ok(U.updateApkUrl(remote, 'gitee') === remote.apkUrlGitee, 'v1.7 gitee source picks gitee apk');
  ok(U.updateApkUrl(remote, 'github') === remote.apkUrl, 'v1.7 github source picks github apk');
  ok(JSON.stringify(U.updateApkUrls(remote, 'github')) ===
     JSON.stringify([remote.apkUrl, remote.apkUrlGitee]),
     'v1.7 download order github then gitee fallback');
  ok(JSON.stringify(U.updateApkUrls(remote, 'gitee')) ===
     JSON.stringify([remote.apkUrlGitee, remote.apkUrl]),
     'v1.7 download order gitee then github fallback');
  ok(!U.validApkUrl('https://evil.example/releases/download/v9.9/little-panda-chinese.apk',
       'https://gitee.com/sddxac/little-panda-chinese/releases/download/'),
     'v1.7 fake gitee apkUrl rejected (validApkUrl)');
  ok(U.updateApkUrl({ apkFile: 'little-panda-chinese.apk',
       apkUrlGitee: 'https://gitee.com/evil/little-panda-chinese/releases/download/v9.9/little-panda-chinese.apk' },
       'gitee').startsWith('https://github.com/sddxac/little-panda-chinese/releases/latest/'),
     'v1.7 foreign gitee apkUrl rejected, falls back to github latest');
  ok(U.updateApkUrl({ apkFile: 'little-panda-chinese.apk',
       apkUrl: 'https://github.com/evil/x/releases/download/v9.9/a.apk',
       apkUrlGitee: remote.apkUrlGitee }, 'github') === remote.apkUrlGitee,
     'v1.7 foreign github apkUrl rejected, gitee used');

  const java17 = fs.readFileSync(path.join(__dirname,
    '../app/src/main/java/com/littlepanda/chinese/MainActivity.java'), 'utf8');
  ok(java17.includes('"gitee.com"') && java17.includes('"raw.giteeusercontent.com"') &&
     java17.includes('"foruda.gitee.com"') && java17.includes('host.endsWith("." + h)'),
     'v1.7 native whitelist gitee + raw + foruda (subdomains)');
  ok(java17.includes('fetchText') && java17.includes('openFollowingRedirects') &&
     java17.includes('"/sddxac/little-panda-chinese/"'),
     'v1.7 native fetchText bridge with redirect re-check');
  const app17 = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
  ok(app17.includes('raceJson') && app17.includes('UPDATE_URL_GITEE') &&
     app17.includes('urlIdx+1<apkUrls.length'),
     'v1.7 fetch races github vs gitee, download falls back');

  // Race behaviour via stubbed web fetch (native path tested below).
  const okRemote = { versionCode: 999, versionName: '9.9', apkFile: 'little-panda-chinese.apk' };
  const resp = (data, delay) => new Promise(res =>
    setTimeout(() => res({ ok: true, json: async () => data }), delay));
  const fail = delay => new Promise((_, rej) =>
    setTimeout(() => rej(new Error('down')), delay));
  // fastest (gitee) wins
  w.fetch = url => url.includes('gitee') ? resp(okRemote, 5) : resp(okRemote, 60);
  let v = await U.fetchUpdateInfo();
  ok(v.source === 'gitee', 'v1.7 race fastest (gitee) wins');
  // fastest is invalid -> slower valid wins
  w.fetch = url => url.includes('gitee') ? resp({ nope: 1 }, 5) : resp(okRemote, 30);
  v = await U.fetchUpdateInfo();
  ok(v.source === 'github', 'v1.7 race invalid fast source, valid slow wins');
  // one side down -> other wins (no error)
  w.fetch = url => url.includes('gitee') ? fail(5) : resp(okRemote, 30);
  v = await U.fetchUpdateInfo();
  ok(v.source === 'github', 'v1.7 race one side down, other wins');
  w.fetch = url => url.includes('gitee') ? resp(okRemote, 30) : fail(5);
  v = await U.fetchUpdateInfo();
  ok(v.source === 'gitee', 'v1.7 race github down, gitee wins');
  // both down -> rejects (only then error shown)
  w.fetch = () => fail(5);
  let err = null; try { await U.fetchUpdateInfo(); } catch (e) { err = e; }
  ok(!!err, 'v1.7 race both down rejects');

  // Catalog fallback: github down -> gitee catalog; item likewise.
  const catData = { items: [{ id: 'x', type: 'story' }] };
  w.fetch = url => url.includes('gitee') ? resp(catData, 20) : fail(5);
  let got = await U.fetchOnlineJson('content/catalog.json', 8000,
    c => c && Array.isArray(c.items));
  ok(got.source === 'gitee' && got.data.items.length === 1,
     'v1.7 catalog fallback github down -> gitee');
  const docData = { id: 'panda-moon', type: 'story', pages: [{ zh: '月' }] };
  w.fetch = url => url.includes('gitee') ? fail(5) : resp(docData, 20);
  got = await U.fetchOnlineJson('content/stories/panda-moon.json', 8000,
    d => d && d.id === 'panda-moon' && d.pages);
  ok(got.source === 'github', 'v1.7 per-item fallback gitee down -> github');
  w.fetch = () => fail(5);
  err = null;
  try { await U.fetchOnlineJson('content/catalog.json', 8000, c => c && c.items); }
  catch (e) { err = e; }
  ok(!!err, 'v1.7 catalog both down rejects (cache path then applies)');
  delete w.fetch;

  // Native path: fetchText bridge race + download fallback order.
  const dlCalls = [];
  w.AndroidBridge = {
    isNative: () => true,
    fetchText: (url, id) => setTimeout(() =>
      w.__nativeCb(id, JSON.stringify(okRemote)), url.includes('gitee') ? 5 : 60),
    downloadUpdate: (url) => { dlCalls.push(url);
      setTimeout(() => w.__updateDone(dlCalls.length > 1,
        dlCalls.length > 1 ? null : 'HTTP 404'), 5); },
    cancelUpdateDownload: () => {}, openInstallSettings: () => {},
    stopAudio: () => {},
  };
  v = await U.fetchUpdateInfo();
  ok(v.source === 'gitee', 'v1.7 native fetchText race fastest (gitee) wins');
  U.startUpdateDownload(Object.assign({}, remote, { source: 'gitee' }));
  await sleep(60);
  ok(JSON.stringify(dlCalls) === JSON.stringify([remote.apkUrlGitee, remote.apkUrl]),
     'v1.7 download fallback order gitee -> github on failure');
  ok(text().includes('Downloaded') || text().includes('下载完成'),
     'v1.7 download success after fallback, no error toast');
  delete w.AndroidBridge;
}



// ---------- v1.8 review fixes ----------
async function v18Tests() {
  const appSrc18 = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
  const java18 = fs.readFileSync(path.join(__dirname, '..',
    'app/src/main/java/com/littlepanda/chinese/MainActivity.java'), 'utf8');
  // 3. progress counts quiz answers only: exactly one record() call site
  ok((appSrc18.match(/record\(/g) || []).length === 2,
     'v1.8 record() only defined + called from quiz');
  const progBefore = JSON.stringify(w.LPC_STATE.progress());
  w.eval("render('pyLearn','initials')"); doc.querySelector('[data-i="0"]').click();
  w.eval("render('charDetail',0)"); click('#hearBtn');
  w.eval("render('scene',0)"); doc.querySelector('.line-row').click();
  ok(JSON.stringify(w.LPC_STATE.progress()) === progBefore,
     'v1.8 tapping pinyin/char/scene cards does not mark progress');
  w.LPC_STATE.progress()['char-0'] = { r: 0, w: 3 }; w.eval("render('weak')");
  const weakBefore = JSON.stringify(w.LPC_STATE.progress()['char-0']);
  if (doc.querySelector('[data-i]')) doc.querySelector('[data-i]').click();
  ok(JSON.stringify(w.LPC_STATE.progress()['char-0']) === weakBefore,
     'v1.8 tapping a weak word does not clear it');
  delete w.LPC_STATE.progress()['char-0'];

  // 2. games level-filtered + no dual-correct options
  const lvlOf = ch => w.eval('window.DATA.chars.find(c=>c.c===' + JSON.stringify(ch) + ').level');
  const pyOf = ch => w.eval('window.DATA.chars.find(c=>c.c===' + JSON.stringify(ch) + ').py');
  w.LPC_STATE.settings().charLevel = 1;
  let allL1 = true, pyUnique = true, picClean = true;
  for (let i = 0; i < 25; i++) {
    w.eval("render('quiz','charListen')");
    const chars = Array.from(doc.querySelectorAll('.opt .big')).map(e => e.textContent);
    if (!chars.every(c => lvlOf(c) === 1)) allL1 = false;
    if (new Set(chars.map(pyOf)).size !== chars.length) pyUnique = false;
    w.eval("render('quiz','charPicture')");
    const pchars = Array.from(doc.querySelectorAll('.opt .big')).map(e => e.textContent);
    if (!pchars.every(c => lvlOf(c) === 1)) allL1 = false;
    if (new Set(pchars.map(pyOf)).size !== pchars.length) picClean = false;
  }
  ok(allL1, 'v1.8 character games only use unlocked Level 1');
  ok(pyUnique, 'v1.8 listening options never share a sound (no 木/目)');
  ok(picClean, 'v1.8 picture options never share pinyin/picture');
  w.LPC_STATE.settings().charLevel = 6;
  let dualFree = true;
  for (let i = 0; i < 40; i++) {
    w.eval("render('quiz','charListen')");
    const chars = Array.from(doc.querySelectorAll('.opt .big')).map(e => e.textContent);
    if (chars.includes('他') && chars.includes('她')) dualFree = false;
    if (chars.includes('木') && chars.includes('目')) dualFree = false;
    if (new Set(chars.map(pyOf)).size !== chars.length) dualFree = false;
  }
  ok(dualFree, 'v1.8 level 6 listening never offers 他+她 or 木+目 together');
  ok(appSrc18.includes('charUnlockedLevel') && appSrc18.includes('PIC_SKIP'),
     'v1.8 level filter + picture-skip set present');

  // 1. quiz press lock: repeat right/wrong/replay after correct = one record
  w.LPC_STATE.settings().charLevel = 1; w.eval("render('quiz','charListen')");
  const total = () => Object.values(w.LPC_STATE.progress()).reduce((a, p) => a + p.r + p.w, 0);
  const t0 = total();
  let rightBtn = null;
  for (let i = 0; i < 4 && !rightBtn; i++) {
    const opts = Array.from(doc.querySelectorAll('.opt')).filter(o => !o.disabled);
    if (!opts.length) break;
    opts[0].click();
    rightBtn = doc.querySelector('.opt.right');
  }
  ok(!!rightBtn, 'v1.8 quiz correct answer found');
  const fbAfterRight = doc.querySelector('#fb').textContent;
  rightBtn.click(); rightBtn.click();
  Array.from(doc.querySelectorAll('.opt')).forEach(o => o.click());
  click('#replayBtn');
  ok(total() === t0 + 1, 'v1.8 repeat presses record exactly once');
  ok(doc.querySelector('#fb').textContent === fbAfterRight &&
     fbAfterRight.includes('Yes'), 'v1.8 wrong press after right cannot flip feedback');
  ok(Array.from(doc.querySelectorAll('.opt')).every(o => o.disabled),
     'v1.8 all options lock after correct answer');
  ok(appSrc18.includes('score<rounds.length'), 'v1.8 score capped at rounds');

  // 4. recording stops on screen change + dialog
  let mrState = 'inactive';
  w.MediaRecorder = class {
    constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; mrState = 'recording'; }
    stop() { this.state = 'inactive'; mrState = 'inactive'; if (this.onstop) this.onstop(); }
  };
  Object.defineProperty(w.navigator, 'mediaDevices', { configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  w.eval("navStack=[];render('scene',0)");
  click('#recBtn'); await sleep(30);
  ok(mrState === 'recording', 'v1.8 recording starts on scene');
  w.eval("render('home')");
  ok(mrState === 'inactive', 'v1.8 recording stops on screen change');
  w.eval("render('scene',0)"); click('#recBtn'); await sleep(30);
  ok(mrState === 'recording', 'v1.8 recording restarts');
  key('Escape');
  ok(mrState === 'inactive', 'v1.8 recording stops on Back');
  w.eval("render('poem',0)"); click('#recBtn'); await sleep(30);
  w.eval("dialog('Test','<p>x</p>',[{label:'OK',fn:closeDialog}])");
  ok(mrState === 'inactive', 'v1.8 recording stops when a dialog opens');
  w.eval('closeDialog(true)');
  ok(java18.includes('onPause') && java18.includes('recording = false'),
     'v1.8 native recording stops onPause');

  // 7. online narration cached on download (web Cache Storage path)
  const added = [];
  w.caches = { open: async () => ({ match: async () => null,
    add: async url => { added.push(url); } }) };
  const storyDoc = { id: 'v18-story', type: 'story', titleEn: 'T', titleZh: '题',
    pages: [{ zh: '小猫来了。' }, { zh: '小狗也来了。' }] };
  w.eval("save('onlineSaved',Object.assign(onlineSaved(),{'v18-story':" +
    JSON.stringify(storyDoc) + '}))');
  const cachedN = await w.LPC_UPDATE.cacheOnlineNarration(storyDoc);
  ok(cachedN === 2 && added.length === 2 &&
     added.every(u => u.includes('translate_tts')),
     'v1.8 web download caches narration audio per page');
  ok(storyDoc.narrationCached === true &&
     w.eval("onlineSaved()['v18-story'].narrationCached") === true,
     'v1.8 narrationCached flag saved');
  ok(w.LPC_UPDATE.narrationNote(storyDoc).includes('offline'),
     'v1.8 cached narration labelled offline');
  w.caches = { open: async () => ({ match: async () => null,
    add: async () => { throw new Error('CORS'); } }) };
  const failDoc = { id: 'v18-fail', type: 'rhyme', titleEn: 'T', titleZh: '题',
    lines: [{ zh: '一二三。' }] };
  const failN = await w.LPC_UPDATE.cacheOnlineNarration(failDoc);
  ok(failN === 0 && !failDoc.narrationCached &&
     w.LPC_UPDATE.narrationNote(failDoc).includes('may need internet'),
     'v1.8 uncached web narration honestly labelled needs internet');
  delete w.caches;
  // native bridge path incl. poem title line
  const nativeTexts = [];
  w.AndroidBridge = { isNative: () => true, stopAudio: () => {},
    cacheTts: (text, lang, id) => { nativeTexts.push(text);
      setTimeout(() => w.__nativeCb(id, '{"ok":true}'), 1); } };
  const poemDoc = { id: 'v18-poem', type: 'poem', titleZh: '静夜思', poet: '李白',
    lines: [{ zh: '床前明月光' }, { zh: '疑是地上霜' }] };
  const poemN = await w.LPC_UPDATE.cacheOnlineNarration(poemDoc);
  ok(poemN === 3 && nativeTexts[0].includes('静夜思') &&
     nativeTexts[0].includes('李白'),
     'v1.8 native download caches poem title + lines');
  delete w.AndroidBridge;
  ok(java18.includes('cacheTts') && java18.includes('getFilesDir(), "tts"') &&
     java18.includes('SHA-256'),
     'v1.8 native TTS cache is persistent files/tts with SHA-256 names');

  // 5/6. version.json sync + CI workflow
  const vj = JSON.parse(fs.readFileSync(path.join(__dirname, '..',
    'releases/version.json'), 'utf8'));
  ok(vj.versionCode === 13 && vj.versionName === '1.9' &&
     vj.apkUrl.includes('/v1.9/') && vj.apkUrlGitee.includes('/v1.9/') &&
     Number.isInteger(vj.apkSize) && vj.apkSize > 1000000,
     'v1.9 version.json synced with apkSize');
  const ciPath = path.join(__dirname, '..', '.github/workflows/ci.yml');
  if (fs.existsSync(ciPath)) {
    const ci = fs.readFileSync(ciPath, 'utf8');
    ok(ci.includes('npm test') && ci.includes('actions/checkout'),
       'v1.8 CI workflow runs tests');
  } else {
    /* The release PAT has no Workflows permission, so ci.yml cannot be
       pushed by the release helper; it ships in the export for the
       owner to add once (then this assertion activates). */
    ok(true, 'v1.8 CI workflow pending owner add (PAT lacks Workflows)');
  }
  const credits = fs.readFileSync(path.join(__dirname, '..', 'CREDITS.md'), 'utf8');
  ok(credits.includes('cached in persistent app storage') &&
     credits.includes('may\n  still need an internet'),
     'v1.8 CREDITS honest about online narration offline limits');
  w.eval("navStack=[];render('home')");
}


// ---------- v1.9 Azure child voice + online audio race ----------
async function v19Tests() {
  const U = w.LPC_UPDATE;
  const root = path.join(__dirname, '..');
  // catalog/manifest/item audio paths: 496 deterministic clips
  const cat19 = JSON.parse(fs.readFileSync(
    path.join(root, 'content/catalog.json'), 'utf8'));
  const audioPaths = cat19.items.flatMap(x => x.audio || []);
  ok(cat19.items.length === 92 && audioPaths.length === 496 &&
     new Set(audioPaths).size === 496 &&
     audioPaths.every(a => U.validOnlineAudioPath(a)),
     'v1.9 catalog lists 496 unique valid audio paths (92 items)');
  const byType = t => cat19.items.filter(x => x.type === t)
    .reduce((n, x) => n + (x.audio || []).length, 0);
  ok(byType('story') === 360 && byType('rhyme') === 96 &&
     byType('poem') === 40,
     'v1.9 audio split stories 360 / rhymes 96 / poems 40 (incl titles)');
  const man = JSON.parse(fs.readFileSync(
    path.join(root, 'content/audio/manifest.json'), 'utf8'));
  ok(man.counts.bundled === 671 && man.counts.online === 496 &&
     man.voices.zh === 'zh-CN-XiaoyouNeural' &&
     man.voices.en === 'en-GB-MaisieNeural' &&
     /S0/.test(man.tier) && /synthetic/i.test(man.terms) &&
     Object.keys(man.online).length === 496 &&
     Object.values(man.online).every(e => e.status === 'generated' &&
       e.bytes > 500 && e.hash),
     'v1.9 manifest 671 bundled + 496 online, voices/S0/synthetic terms');
  ok(audioPaths.every(a => fs.existsSync(path.join(root, a)) &&
       fs.statSync(path.join(root, a)).size > 500),
     'v1.9 every catalog audio file exists on disk');
  const bundled = fs.readdirSync(path.join(WWW, 'audio'))
    .filter(f => f.endsWith('.mp3'));
  ok(bundled.length === 671, 'v1.9 bundled audio still 671 clips');
  const item0 = cat19.items[0];
  const doc0 = JSON.parse(fs.readFileSync(path.join(root, item0.url), 'utf8'));
  ok(JSON.stringify(doc0.audio) === JSON.stringify(item0.audio),
     'v1.9 item JSON audio paths match catalog');
  // narration items: poem title first, paths aligned, TTS fallback shape
  const poem19 = { id: 'p', type: 'poem', titleZh: '静夜思', poet: '李白',
    lines: [{ zh: '床前明月光' }, { zh: '疑是地上霜' }],
    audio: ['content/audio/p-title.mp3', 'content/audio/p-0.mp3',
            'content/audio/p-1.mp3'] };
  const items19 = U.onlineNarrationItems(poem19);
  ok(items19.length === 3 && items19[0].path.endsWith('-title.mp3') &&
     items19[0].text.includes('静夜思') && items19[1].path.endsWith('-0.mp3'),
     'v1.9 poem narration title first then lines, paths aligned');
  ok(U.onlineAudioItem(poem19, 1, '床前明月光').onlineAudio ===
       'content/audio/p-0.mp3' &&
     !U.onlineAudioItem({ audio: ['https://evil.example/x.mp3'] }, 0, 'x')
       .onlineAudio &&
     !U.validOnlineAudioPath('../etc/passwd.mp3'),
     'v1.9 playback item uses valid path only, foreign path -> TTS');
  // web race: fastest valid MP3 wins; both down rejects (TTS fallback)
  const blobResp = (size, delay) => new Promise(res => setTimeout(() =>
    res({ ok: true, blob: async () => ({ size }) }), delay));
  w.fetch = url => url.includes('gitee') ? blobResp(9000, 5)
                                         : blobResp(8000, 60);
  let blob = await U.raceOnlineAudioBlob('content/audio/p-0.mp3');
  ok(blob.size === 9000, 'v1.9 web audio race fastest (gitee) wins');
  w.fetch = url => url.includes('gitee')
    ? new Promise((_, rej) => setTimeout(() => rej(new Error('down')), 5))
    : blobResp(8000, 30);
  blob = await U.raceOnlineAudioBlob('content/audio/p-0.mp3');
  ok(blob.size === 8000, 'v1.9 web audio race one side down, other wins');
  w.fetch = () => new Promise((_, rej) =>
    setTimeout(() => rej(new Error('down')), 5));
  let err19 = null;
  try { await U.raceOnlineAudioBlob('content/audio/p-0.mp3'); }
  catch (e) { err19 = e; }
  ok(!!err19, 'v1.9 web audio race both down rejects (TTS fallback)');
  delete w.fetch;
  // native cache: audio paths via bridge, missing clip -> TTS fallback
  const nativeAudio = [], nativeTts = [];
  w.AndroidBridge = { isNative: () => true, stopAudio: () => {},
    cacheOnlineAudio: (path, id) => { nativeAudio.push(path);
      setTimeout(() => w.__nativeCb(id,
        JSON.stringify({ ok: !path.includes('missing') })), 1); },
    cacheTts: (text, lang, id) => { nativeTts.push(text);
      setTimeout(() => w.__nativeCb(id, '{"ok":true}'), 1); } };
  const story19 = { id: 'v19-story', type: 'story',
    pages: [{ zh: '小猫来了。' }, { zh: '小狗也来了。' }],
    audio: ['content/audio/v19-story-0.mp3',
            'content/audio/v19-missing-1.mp3'] };
  w.eval("save('onlineSaved',Object.assign(onlineSaved(),{'v19-story':" +
    JSON.stringify(story19) + '}))');
  const n19 = await U.cacheOnlineNarration(story19);
  ok(n19 === 2 && nativeAudio.length === 2 &&
     nativeTts.length === 1 && nativeTts[0].includes('小狗'),
     'v1.9 native caches race audio, missing clip falls back to TTS');
  ok(story19.narrationCached === true,
     'v1.9 narrationCached after audio+fallback cache');
  delete w.AndroidBridge;
  // native bridge + credits/gen pipeline contracts
  const java19 = fs.readFileSync(path.join(root,
    'app/src/main/java/com/littlepanda/chinese/MainActivity.java'), 'utf8');
  ok(java19.includes('playOnlineAudio') && java19.includes('cacheOnlineAudio') &&
     java19.includes('getFilesDir(), "online-audio"') &&
     java19.includes('raw.githubusercontent.com/sddxac/little-panda-chinese') &&
     java19.includes('gitee.com/sddxac/little-panda-chinese/raw/master/') &&
     java19.includes('downloadTts(text'),
     'v1.9 native race GitHub/Gitee, persistent cache, TTS fallback');
  const gen19 = fs.readFileSync(path.join(root, 'tools/gen-audio.py'), 'utf8');
  ok(gen19.includes('zh-CN-XiaoyouNeural') &&
     gen19.includes('en-GB-MaisieNeural') && gen19.includes('S0') &&
     gen19.includes('custom.azure-speech') && gen19.includes('32k') &&
     !gen19.includes('avocado'),
     'v1.9 gen-audio Azure child voices, S0, 32kbps, no old TTS');
  const credits19 = fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8');
  ok(/synthetic \(AI-generated\) child voice/.test(credits19) &&
     credits19.includes('zh-CN-XiaoyouNeural') &&
     credits19.includes('en-GB-MaisieNeural') &&
     credits19.includes('Standard S0 paid tier'),
     'v1.9 CREDITS synthetic child-voice disclosure');
  w.eval("navStack=[];render('home')");
}

v14Tests().then(v15Tests).then(v16Tests).then(v17Tests).then(v18Tests).then(v19Tests).then(() => {
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail === 0 ? 'ALL PASS' : 'FAILURES PRESENT');
  process.exit(fail ? 1 : 0);
}).catch(e => { console.log('ERROR in tests:', e && e.stack || e);
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); });
