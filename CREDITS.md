# Credits / 版权与署名

- All lessons, stories, songs, dialogues and illustrations (emoji scenes,
  panda icon/banner drawn in code) are original to this project.
- Tang poems (40 built-in + online `content/poems/`): Tang-dynasty texts
  in the public domain; pinyin and English meanings written for this
  project. 《画》 is attributed to Wang Wei (王维（传）); excerpts are
  labelled 节选.
- Stroke-order data (`strokes.js`): from Make Me a Hanzi `graphics.txt`,
  derived from Arphic PL KaitiM GB and Arphic PL UKai fonts, redistributed
  under the Arphic Public License. Licence text ships in the app as
  `ARPHICPL.TXT` (also in `APL/`). Modification notice: subsetted to 67
  characters on 2026-12-24; paths/medians otherwise unaltered.
- OCR: Google ML Kit Text Recognition, bundled Chinese+Latin model,
  on-device, no Play services/network (Google ML Kit Terms; free to use,
  not open source).
- PDF text extraction: PdfBox-Android 2.0.27.0 (Apache-2.0).
- Narration clips (synthetic voice disclosure): all narration is a
  synthetic (AI-generated) child voice, not a real child recording —
  Microsoft Azure AI Speech prebuilt neural voices
  `zh-CN-XiaoyouNeural` (Chinese) and `en-GB-MaisieNeural` (British
  English), generated 2026-12-29 on the Standard S0 paid tier
  (region uksouth). Microsoft Product Terms grant paid-tier customers
  use of prebuilt neural voice output, including commercial/bundled
  distribution; the free tier F0 does not carry that grant, so no
  shipping audio is generated on F0. Pipeline, per-clip text/voice/
  hash and terms: `tools/gen-audio.py` + `content/audio/manifest.json`.
  671 clips are bundled in the app; 496 online clips (60 stories,
  24 rhymes, 8 poems incl. titles) live in `content/audio/` and are
  listed in `content/catalog.json`. When an online item is downloaded
  (or read), the app races GitHub raw vs Gitee raw for its clips and
  audio is cached in persistent app storage, so saved items keep
  their child-voice narration offline. Only a missing/failed clip (and
  imported-book text) falls back to an unofficial Google Translate
  TTS endpoint; it can break and is not a commercial route. On the
  web, narration caching is best-effort (Cache Storage; Gitee sends
  no CORS header and the TTS endpoint may refuse cross-origin
  caching), so web narration may
  still need an internet connection — the app labels this honestly.
- User-imported books: user's own responsibility (own creation or rights
  held), family use only, stored only on the device, never uploaded.
