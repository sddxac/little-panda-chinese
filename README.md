# Little Panda Chinese · 小熊猫学中文

Chinese learning for overseas Chinese children who speak English better
than Chinese. English-guided, TV-remote friendly (Android TV / box /
phone landscape) plus a web version from the same code.

为英文较好的海外华人孩子学中文设计：英文引导，电视遥控器适配，
另有同代码网页版。

## Sections 板块
- 🔤 Pinyin 拼音 — initials, finals, tones, blending, listening games
- 🀄 Characters 汉字 — 213 graded characters (6 levels), stroke-order animation
- 💬 Speaking 口语 — 12 daily scenes, record & compare your voice
- 📖 Stories 绘本 — 8 original bilingual books, pinyin toggle, auto-turn;
  import your own PDF/photos with on-device OCR (TV app)
- 🎵 Songs 儿歌 — 8 original rhymes with pinyin lyrics
- 📜 Tang Poems 唐诗朗读 — 40 famous Tang-dynasty poems (public domain)
  with pinyin per line, English meaning, bundled recitation audio
  (title + line by line, tap a line to hear it), follow-read recording,
  search by title/poet/pinyin; poems also join the listening playlist
- 📋 Today's Plan 今日计划 · 🎧 Listening 熏听 · 🎯 Weak Words 错词本
- Parents area (maths gate): import, eye-rest, backup, sound test, update check
- 🌐 Online content: 60 original stories + 24 rhymes + 8 Tang poems in repo `content/`
  (catalog.json), downloaded on demand and cached on device; built-in
  content works offline. Add items to catalog without an APK update.
  Home has a prominent 🌐 Online Stories, Rhymes & Poems banner; bookshelf,
  songs and poems label Built-in (in the app, offline) vs Online (blue dashed
  cards, tap to download once, then offline) vs My Books (imported).
- 🎋 v1.2 visual upgrade: bamboo-forest backdrop, animated panda mascot
  (blink/bob/wave), dimensional gradient tiles, jelly buttons, distinct
  background theme per section. CSS/SVG only, no logic changes.
- 📜 v1.5: Tang poetry recitation section (above)
- 🎮 v1.6: deterministic D-pad navigation — Left/Right stay in the same
  row, Up/Down move to the nearest row/column (fixes Stories → Right
  not reaching Songs on TV)
- ⏭️ v1.4: finishing a picture book (built-in / online / imported) shows
  Read again / Choose another plus a ~5s countdown to auto-read the next
  book on the same shelf (stops at the end; any key/tap cancels;
  Parents-area toggle, default on)
- 🔄 Silent once-a-day update check with home banner + in-app download
  (TV app); web version has a Download TV APK button
- 🧒 v1.9: Azure child voice — all 671 bundled clips re-recorded with
  synthetic (AI-generated) child voices (zh-CN-XiaoyouNeural /
  en-GB-MaisieNeural, Azure S0 paid tier, disclosed in CREDITS.md);
  496 online narration clips in `content/audio/` (60 stories + 24
  rhymes + 8 poems incl. titles, deterministic `<id>-<n>.mp3` paths in
  catalog/item JSON + `content/audio/manifest.json`). Downloading or
  reading an online item races GitHub raw vs Gitee raw for its clips
  and caches them offline (TV app persistent storage, web Cache
  Storage); online TTS is only a fallback for missing clips/imports.
- 🐼 v1.8: review fixes — quiz press-lock (no double scoring), character
  games only use unlocked levels with no same-sound/same-picture
  dual-correct options, progress counts quiz answers only (tapping a
  card to hear it no longer marks it correct), recording stops on every
  screen change, and downloading an online story/rhyme/poem also
  downloads its narration for offline listening in the TV app (web
  narration may still need the internet). CI runs the DOM tests +
  version-consistency check on every push.
- 🇨🇳 v1.7: Gitee China mirror — update check and online catalog race
  GitHub vs Gitee and use the fastest; APK download falls back to the
  other mirror. 国内镜像：检查更新与在线书库自动竞速 GitHub / Gitee，
  用最快的，下载失败自动换另一个。
  - GitHub APK: https://github.com/sddxac/little-panda-chinese/releases/latest/download/little-panda-chinese.apk
  - Gitee APK: https://gitee.com/sddxac/little-panda-chinese/releases/download/v1.9/little-panda-chinese.apk
  - Gitee repo: https://gitee.com/sddxac/little-panda-chinese

No ads, no account. Progress and imported books stay on the device and
survive app updates. 无广告、无账号，进度与导入绘本只存本机，更新不丢。

## Build
Hand-rolled build (aapt2 + javac + d8 + zipalign + apksigner, no Gradle):
`./build.sh` (needs JDK 17 + Android SDK 34 in `toolchain/`, or a sibling
`../kids-tv-learning/toolchain`). Web version: `./web-build.sh` → `docs/`.
Tests: `npm test` (or `node tests/dom-test.js`); version check: `node tools/check-version.js`. Audio: `python3 tools/gen-audio.py` (Azure S0 child voices, hash-cached/incremental; `--probe`/`--dry-run` first).

Package `com.littlepanda.chinese`, minSdk 24, targetSdk 34.
See CREDITS.md for content/licence attribution.
