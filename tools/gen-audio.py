#!/usr/bin/env python3
"""Little Panda Chinese narration pipeline (v1.9, Azure child voices).

Voices (verified by probe synthesis on uksouth, 2026-12-29):
  zh  zh-CN-XiaoyouNeural  (Azure child voice)
  en  en-GB-MaisieNeural   (Azure British child voice)

Provider/terms: Microsoft Azure AI Speech, Standard S0 *paid* tier,
region uksouth, prebuilt neural voices. Microsoft Product Terms grant
paid-tier customers use of prebuilt neural voice output, including
commercial/bundled distribution; free tier F0 does NOT carry that grant,
so shipping audio must only be generated on S0. The voices are synthetic
(AI-generated) and are disclosed as such in CREDITS.md / in-app credits.
The subscription key lives in the Muse Secure Vault (connection
custom.azure-speech) and is injected by the surrogate channel inside
~/workspace/custom-connectors/custom.azure-speech/bin/tts.py (SSML on
stdin). This script never sees, prints or stores the key.

Outputs (same filenames as before for bundled clips):
  bundled  app/src/main/assets/www/audio/*.mp3        (671 clips)
  online   content/audio/<item-id>-<n>.mp3 (+ -title) (496 clips:
           60 stories x6 pages, 24 rhymes x4 lines,
           8 poems x(4 lines + title))
  manifest content/audio/manifest.json (per-clip text/voice/hash/bytes)
  catalog  content/catalog.json items gain "audio": [paths...] and each
           content item JSON gains the same "audio" list, so the app can
           fetch narration from the GitHub/Gitee race sources and cache
           it offline (online-TTS fallback when a path is absent/fails).

Incremental: hash = sha256(provider|voice|rate|format|text); raw Azure
output cached in tools/.audio-cache/<hash>.mp3 (not shipped). Re-runs
only call the API for clips whose text/voice/params changed; identical
text+voice clips share one call. Post: silence-trim + loudnorm -16 LUFS,
mono 22050 Hz, 32 kbps MP3.

Usage:
  python3 tools/gen-audio.py --probe     # 1 short clip per voice, verify
  python3 tools/gen-audio.py --dry-run   # plan + chars, no API/writes
  python3 tools/gen-audio.py             # generate missing/stale
  python3 tools/gen-audio.py --only bundled|online
"""
from __future__ import annotations
import argparse, hashlib, json, os, re, subprocess, sys
import xml.sax.saxutils as sax
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUNDLED_OUT = ROOT / "app/src/main/assets/www/audio"
ONLINE_OUT = ROOT / "content/audio"
CACHE = ROOT / "tools/.audio-cache"
MANIFEST = ONLINE_OUT / "manifest.json"
TTS_HELPER = (Path.home() / "workspace/custom-connectors"
              / "custom.azure-speech/bin/tts.py")

PROVIDER = "azure-ai-speech"
REGION = "uksouth"
TIER = "Standard S0 (paid)"
VOICE_ZH = "zh-CN-XiaoyouNeural"
VOICE_EN = "en-GB-MaisieNeural"
RATE = "-5%"          # slightly slow, clear for young listeners
FORMAT = "mp3 mono 32kbps 22050Hz loudnorm-16LUFS silence-trimmed"
AZURE_FORMAT = "audio-24khz-48kbitrate-mono-mp3"  # pre-ffmpeg source
TERMS = ("Generated with Microsoft Azure AI Speech prebuilt neural "
         "voices on the Standard S0 paid tier (region uksouth). "
         "Microsoft Product Terms grant paid-tier customers use of "
         "prebuilt neural voice output including commercial/bundled "
         "distribution (free tier F0 excluded). Voices are synthetic "
         "(AI-generated): zh-CN-XiaoyouNeural (Chinese child voice), "
         "en-GB-MaisieNeural (British English child voice); disclosed "
         "in CREDITS.md.")


def bundled_jobs() -> dict:
    """name -> (text, voice, lang); identical naming/text to pre-v1.9."""
    data = json.loads(subprocess.check_output(
        ["node", "-e",
         "const fs=require('fs');eval(fs.readFileSync(process.argv[1],'utf8')"
         ".replace('const DATA','global.DATA'));"
         "console.log(JSON.stringify(global.DATA))",
         str(ROOT / "app/src/main/assets/www/data.js")], text=True))
    jobs = {}
    for i, x in enumerate(data["pinyin"]["initials"]):
        jobs[f"py-init-{i}.mp3"] = (f"{x['say']}。{x.get('ex','')}。", VOICE_ZH, "zh-CN")
    for i, x in enumerate(data["pinyin"]["finals"]):
        jobs[f"py-fin-{i}.mp3"] = (f"{x['say']}。{x.get('ex','')}。", VOICE_ZH, "zh-CN")
    for i, x in enumerate(data["pinyin"]["tones"]):
        jobs[f"tone-{i}.mp3"] = (f"{x['say']}。{x['say']}。", VOICE_ZH, "zh-CN")
    for i, x in enumerate(data["pinyin"]["blends"]):
        jobs[f"blend-{i}.mp3"] = (f"{x['say']}。{x['say']}。", VOICE_ZH, "zh-CN")
    for i, x in enumerate(data["chars"]):
        jobs[f"char-{i}.mp3"] = (f"{x['c']}。{x['word']}。", VOICE_ZH, "zh-CN")
    for si, s in enumerate(data["scenes"]):
        for li, l in enumerate(s["lines"]):
            jobs[f"scene-{si}-{li}.mp3"] = (l["zh"], VOICE_ZH, "zh-CN")
    for bi, b in enumerate(data["books"]):
        for pi, p in enumerate(b["pages"]):
            jobs[f"book-{bi}-{pi}.mp3"] = (p["zh"], VOICE_ZH, "zh-CN")
    for si, s in enumerate(data["songs"]):
        for li, l in enumerate(s["lines"]):
            jobs[f"song-{si}-{li}.mp3"] = (l["zh"], VOICE_ZH, "zh-CN")
    for pi, pm in enumerate(data["poems"]):
        title = pm["titleZh"].split("·")[0]
        poet = pm["poet"].split("（")[0]
        jobs[f"poem-{pi}-title.mp3"] = (f"{title}，唐，{poet}。", VOICE_ZH, "zh-CN")
        for li, l in enumerate(pm["lines"]):
            jobs[f"poem-{pi}-{li}.mp3"] = (l["zh"], VOICE_ZH, "zh-CN")
    for name, text, voice, lang in [
        ("ui-yes.mp3", "Yes! Well done!", VOICE_EN, "en-GB"),
        ("ui-tryagain.mp3", "Try again!", VOICE_EN, "en-GB"),
        ("ui-welldone.mp3", "Well done! Great job!", VOICE_EN, "en-GB"),
        ("ui-look.mp3", "Look at the picture!", VOICE_EN, "en-GB"),
        ("ui-rest.mp3", "Time to rest your eyes.", VOICE_EN, "en-GB"),
        ("ui-hello-en.mp3", "Hello! Let's learn Chinese!", VOICE_EN, "en-GB"),
        ("ui-hello-zh.mp3", "你好！我们一起学中文！", VOICE_ZH, "zh-CN"),
    ]:
        jobs[name] = (text, voice, lang)
    return jobs


def online_items():
    """[(doc, path, audio_paths)] for every content item, catalog order."""
    catalog = json.loads((ROOT / "content/catalog.json").read_text("utf-8"))
    out = []
    for item in catalog["items"]:
        path = ROOT / item["url"]
        doc = json.loads(path.read_text("utf-8"))
        assert doc["id"] == item["id"], (doc["id"], item["id"])
        parts = doc.get("pages") or doc.get("lines") or []
        names = []
        if doc["type"] == "poem":
            names.append(f"{doc['id']}-title.mp3")
        names += [f"{doc['id']}-{i}.mp3" for i in range(len(parts))]
        out.append((doc, path, [f"content/audio/{n}" for n in names]))
    return catalog, out


def online_jobs():
    """name -> (text, voice, lang); poem title first, then pages/lines."""
    _, items = online_items()
    jobs = {}
    for doc, _path, paths in items:
        texts = []
        if doc["type"] == "poem":
            title = doc["titleZh"].split("·")[0]
            poet = doc["poet"].split("（")[0]
            texts.append(f"{title}，唐，{poet}。")
        texts += [p["zh"] for p in (doc.get("pages") or doc.get("lines"))]
        assert len(texts) == len(paths)
        for rel, text in zip(paths, texts):
            jobs[Path(rel).name] = (text, VOICE_ZH, "zh-CN")
    return jobs


def digest(text, voice):
    return hashlib.sha256(
        "|".join([PROVIDER, voice, RATE, FORMAT, text]).encode("utf-8")
    ).hexdigest()[:20]


def build_ssml(text, voice, lang):
    return (f'<speak version="1.0" '
            f'xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{lang}">'
            f'<voice name="{voice}"><prosody rate="{RATE}">'
            f'{sax.escape(text)}</prosody></voice></speak>')


def synthesize(text, voice, lang, raw: Path):
    """One Azure call via helper (SSML stdin). Raises on HTTP/network."""
    tmp = raw.with_suffix(".part.mp3")
    tmp.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run(
        [sys.executable, str(TTS_HELPER), "--out", str(tmp),
         "--output-format", AZURE_FORMAT],
        input=build_ssml(text, voice, lang).encode("utf-8"),
        capture_output=True, timeout=120)
    if r.returncode != 0 or not tmp.exists() or tmp.stat().st_size < 1000:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(
            f"tts helper exit {r.returncode}: "
            f"{r.stderr.decode('utf-8', 'replace').strip()[:300]}")
    tmp.replace(raw)


def post_process(raw: Path, out: Path):
    af = ("silenceremove=start_periods=1:start_silence=0.04:"
          "start_threshold=-45dB,areverse,"
          "silenceremove=start_periods=1:start_silence=0.04:"
          "start_threshold=-45dB,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=11")
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".part.mp3")
    r = subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", af,
         "-ac", "1", "-ar", "22050", "-codec:a", "libmp3lame",
         "-b:a", "32k", str(tmp)], capture_output=True, text=True,
        timeout=120)
    if r.returncode != 0 or not tmp.exists() or tmp.stat().st_size < 500:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg failed: {r.stderr[-300:]}")
    tmp.replace(out)


def plan(only=None):
    """[(group, name, text, voice, lang, hash, out_path)]"""
    rows = []
    if only in (None, "bundled"):
        for name, (text, voice, lang) in sorted(bundled_jobs().items()):
            rows.append(("bundled", name, text, voice, lang,
                         digest(text, voice), BUNDLED_OUT / name))
    if only in (None, "online"):
        for name, (text, voice, lang) in sorted(online_jobs().items()):
            rows.append(("online", name, text, voice, lang,
                         digest(text, voice), ONLINE_OUT / name))
    return rows


def write_manifest_and_catalog(rows):
    """content/audio/manifest.json + audio paths in catalog/item JSONs."""
    by_name = {r[1]: r for r in rows if r[0] == "online"}
    catalog, items = online_items()
    entries = {}
    for doc, path, paths in items:
        doc["audio"] = paths
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n",
                        encoding="utf-8")
        for rel in paths:
            _g, name, text, voice, lang, h, out = by_name[Path(rel).name]
            entries[rel] = {
                "item": doc["id"], "type": doc["type"], "text": text,
                "voice": voice, "lang": lang, "hash": h,
                "bytes": out.stat().st_size if out.exists() else None,
                "status": "generated" if out.exists() else "missing"}
    for item in catalog["items"]:
        doc = next(d for d, _p, _a in items if d["id"] == item["id"])
        item["audio"] = doc["audio"]
    catalog["version"] = max(int(catalog.get("version", 0)), 6)
    catalog["updated"] = "2026-12-29"
    catalog["note"] = (
        "Original bilingual stories and rhymes plus public-domain Tang "
        "poems (60 stories + 24 rhymes + 8 online poems; 40 more poems "
        "are built into the app). Each item lists deterministic "
        "content/audio/*.mp3 narration paths (Azure child voice, see "
        "content/audio/manifest.json); the app races GitHub vs Gitee "
        "for item + audio and caches both offline. Browse by category, "
        "search, or shuffle. New items can be added here without an "
        "APK update.")
    (ROOT / "content/catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8")
    bundled = [r for r in rows if r[0] == "bundled"]
    manifest = {
        "provider": PROVIDER, "region": REGION, "tier": TIER,
        "voices": {"zh": VOICE_ZH, "en": VOICE_EN},
        "rate": RATE, "format": FORMAT, "terms": TERMS,
        "generated": "2026-12-29",
        "counts": {
            "bundled": len(bundled),
            "online": len(entries),
            "onlineStories": sum(1 for e in entries.values()
                                 if e["type"] == "story"),
            "onlineRhymes": sum(1 for e in entries.values()
                                if e["type"] == "rhyme"),
            "onlinePoems": sum(1 for e in entries.values()
                               if e["type"] == "poem")},
        "chars": {
            "bundled": sum(len(r[2]) for r in bundled),
            "online": sum(len(e["text"]) for e in entries.values())},
        "bundled": {r[1]: {"text": r[2], "voice": r[3], "lang": r[4],
                           "hash": r[5],
                           "bytes": r[6].stat().st_size
                           if r[6].exists() else None}
                    for r in bundled},
        "online": entries,
    }
    ONLINE_OUT.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1)
                        + "\n", encoding="utf-8")
    return manifest


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--probe", action="store_true",
                    help="one short synthesis per voice; verify only")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only", choices=["bundled", "online"])
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()

    if args.probe:
        for voice, lang, text in [
                (VOICE_ZH, "zh-CN", "你好！我们一起学中文！"),
                (VOICE_EN, "en-GB", "Hello! Let's learn Chinese!")]:
            raw = Path(f"/tmp/lpc-probe-{voice}.mp3")
            synthesize(text, voice, lang, raw)
            dur = subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries",
                 "format=duration", "-of", "csv=p=0", str(raw)],
                text=True).strip()
            print(f"probe ok {voice} {raw.stat().st_size} bytes {dur}s")
        return 0

    rows = plan(args.only)
    # Unique API calls by hash (identical text+voice share one synthesis).
    uniq = {}
    for r in rows:
        uniq.setdefault(r[5], r)
    cached = {h for h in uniq if (CACHE / f"{h}.mp3").exists()
              and (CACHE / f"{h}.mp3").stat().st_size > 1000}
    chars = {g: sum(len(r[2]) for r in rows if r[0] == g)
             for g in ("bundled", "online")}
    print(f"clips bundled={sum(1 for r in rows if r[0]=='bundled')} "
          f"online={sum(1 for r in rows if r[0]=='online')} "
          f"chars={chars} uniqueCalls={len(uniq)} "
          f"cached={len(cached)} toSynthesize={len(uniq)-len(cached)} "
          f"apiChars={sum(len(uniq[h][2]) for h in uniq if h not in cached)}")
    if args.dry_run:
        return 0

    fails = []
    def synth(h):
        _g, _n, text, voice, lang, _h, _o = uniq[h]
        try:
            synthesize(text, voice, lang, CACHE / f"{h}.mp3")
            return h, None
        except Exception as e:  # noqa: BLE001 - reported, resumable
            return h, str(e)
    todo = [h for h in uniq if h not in cached]
    done = 0
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        for h, err in ex.map(synth, todo):
            done += 1
            if err:
                fails.append((h, err)); print("FAIL", h, err, flush=True)
                if "HTTP 429" in err:
                    print("rate limited (429): stopping; rerun to resume "
                          "from hash cache", flush=True)
                    ex.shutdown(wait=False, cancel_futures=True)
                    break
            elif done % 100 == 0:
                print(f"synthesized {done}/{len(todo)}", flush=True)
    if fails:
        print(f"synthesis fails={len(fails)}; rerun to resume")
        return 1

    def post(r):
        try:
            post_process(CACHE / f"{r[5]}.mp3", r[6]); return r[1], None
        except Exception as e:  # noqa: BLE001
            return r[1], str(e)
    with ThreadPoolExecutor(max_workers=8) as ex:
        for name, err in ex.map(post, rows):
            if err:
                fails.append((name, err)); print("FAIL", name, err)
    if fails:
        return 1
    if args.only is None:
        m = write_manifest_and_catalog(rows)
        print("manifest", m["counts"], "chars", m["chars"])
    for g, out in (("bundled", BUNDLED_OUT), ("online", ONLINE_OUT)):
        files = [r for r in rows if r[0] == g]
        if files:
            print(g, len(files), "clips",
                  sum(r[6].stat().st_size for r in files), "bytes")
    print("GEN_AUDIO_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
