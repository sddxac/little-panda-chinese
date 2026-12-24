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
- 📋 Today's Plan 今日计划 · 🎧 Listening 熏听 · 🎯 Weak Words 错词本
- Parents area (maths gate): import, eye-rest, backup, sound test, update check
- 🌐 Online content: new original stories/rhymes in repo `content/`
  (catalog.json), downloaded on demand and cached on device; built-in
  content works offline. Add items to catalog without an APK update.
- 🔄 Silent once-a-day update check with home banner + in-app download
  (TV app); web version has a Download TV APK button

No ads, no account. Progress and imported books stay on the device and
survive app updates. 无广告、无账号，进度与导入绘本只存本机，更新不丢。

## Build
Hand-rolled build (aapt2 + javac + d8 + zipalign + apksigner, no Gradle):
`./build.sh` (needs JDK 17 + Android SDK 34 in `toolchain/`, or a sibling
`../kids-tv-learning/toolchain`). Web version: `./web-build.sh` → `docs/`.
Tests: `node tests/dom-test.js`. Audio: `python3 tools/gen-audio.py`.

Package `com.littlepanda.chinese`, minSdk 24, targetSdk 34.
See CREDITS.md for content/licence attribution.
