#!/usr/bin/env python3
"""Generate bundled narration clips with /opt/hatch/bin/tts.
ZH warm female voice (same as Kids Learning Park), EN British female,
speed 90, ffmpeg mono 32kbps silence-trimmed loudness-normalised."""
import json, os, subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app/src/main/assets/www/audio")
RAW = "/tmp/panda-audio-raw"
os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
ZH = "avocado_v2:MAI_01_zh_cn_2dcea7d1"
EN = "avocado_v2:paloma"

data = json.loads(subprocess.check_output(
    ["node", "-e",
     "const fs=require('fs');eval(fs.readFileSync(process.argv[1],'utf8')"
     ".replace('const DATA','global.DATA'));console.log(JSON.stringify(global.DATA))",
     os.path.join(ROOT, "app/src/main/assets/www/data.js")], text=True))

jobs = {}  # name -> (text, voice, lang)
for i, x in enumerate(data["pinyin"]["initials"]):
    jobs[f"py-init-{i}.mp3"] = (f"{x['say']}。{x.get('ex','')}。", ZH, "zh")
for i, x in enumerate(data["pinyin"]["finals"]):
    jobs[f"py-fin-{i}.mp3"] = (f"{x['say']}。{x.get('ex','')}。", ZH, "zh")
for i, x in enumerate(data["pinyin"]["tones"]):
    jobs[f"tone-{i}.mp3"] = (f"{x['say']}。{x['say']}。", ZH, "zh")
for i, x in enumerate(data["pinyin"]["blends"]):
    jobs[f"blend-{i}.mp3"] = (f"{x['say']}。{x['say']}。", ZH, "zh")
for i, x in enumerate(data["chars"]):
    jobs[f"char-{i}.mp3"] = (f"{x['c']}。{x['word']}。", ZH, "zh")
for si, s in enumerate(data["scenes"]):
    for li, l in enumerate(s["lines"]):
        jobs[f"scene-{si}-{li}.mp3"] = (l["zh"], ZH, "zh")
for bi, b in enumerate(data["books"]):
    for pi, p in enumerate(b["pages"]):
        jobs[f"book-{bi}-{pi}.mp3"] = (p["zh"], ZH, "zh")
for si, s in enumerate(data["songs"]):
    for li, l in enumerate(s["lines"]):
        jobs[f"song-{si}-{li}.mp3"] = (l["zh"], ZH, "zh")
for pi, pm in enumerate(data["poems"]):
    title = pm["titleZh"].split("·")[0]
    poet = pm["poet"].split("（")[0]
    jobs[f"poem-{pi}-title.mp3"] = (f"{title}，唐，{poet}。", ZH, "zh")
    for li, l in enumerate(pm["lines"]):
        jobs[f"poem-{pi}-{li}.mp3"] = (l["zh"], ZH, "zh")
for name, text, voice, lang in [
    ("ui-yes.mp3", "Yes! Well done!", EN, "en_GB"),
    ("ui-tryagain.mp3", "Try again!", EN, "en_GB"),
    ("ui-welldone.mp3", "Well done! Great job!", EN, "en_GB"),
    ("ui-look.mp3", "Look at the picture!", EN, "en_GB"),
    ("ui-rest.mp3", "Time to rest your eyes.", EN, "en_GB"),
    ("ui-hello-en.mp3", "Hello! Let's learn Chinese!", EN, "en_GB"),
    ("ui-hello-zh.mp3", "你好！我们一起学中文！", ZH, "zh"),
]:
    jobs[name] = (text, voice, lang)

print(f"{len(jobs)} clips")

def gen(item):
    name, (text, voice, lang) = item
    raw = os.path.join(RAW, name); final = os.path.join(OUT, name)
    if os.path.exists(final) and os.path.getsize(final) > 1500:
        return name, "skip"
    for _ in range(3):
        r = subprocess.run(["/opt/hatch/bin/tts", "speak", "--voice", voice,
                            "--language", lang, "--speed", "90",
                            "--output", raw, "--text", text],
                           capture_output=True, text=True, timeout=180)
        if r.returncode == 0 and os.path.exists(raw) and os.path.getsize(raw) > 3000:
            break
    else:
        return name, "TTS FAILED " + (r.stdout + r.stderr)[-200:]
    af = ("silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
          "areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
          "areverse,loudnorm=I=-16:TP=-1.5:LRA=11")
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", af,
                        "-ac", "1", "-ar", "22050", "-b:a", "32k", final],
                       capture_output=True, text=True, timeout=120)
    if r.returncode != 0 or not os.path.exists(final) or os.path.getsize(final) < 800:
        return name, "FFMPEG FAILED " + r.stderr[-200:]
    return name, "ok"

fails = []
with ThreadPoolExecutor(max_workers=8) as ex:
    for name, status in ex.map(gen, sorted(jobs.items())):
        if status not in ("ok", "skip"):
            fails.append((name, status)); print("FAIL", name, status, flush=True)
print(f"done {len(jobs)-len(fails)}/{len(jobs)} fails={len(fails)}")
