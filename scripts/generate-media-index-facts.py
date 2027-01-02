#!/usr/bin/env python3
"""Regenerate/check LOAD OUT Operations Manual media facts.

From a full repo checkout: python3 scripts/generate-media-index-facts.py
Check without writing: python3 scripts/generate-media-index-facts.py --check
Optional --refresh-probe rechecks local non-music file duration/stream metadata.
No media playback, network, third-party services, or synthesis. Only public
runtime media paths are indexed; handover/reference recordings outside public/
are intentionally not app inventory. File hashes are Git-compatible SHA-1.
"""
from __future__ import annotations
import argparse
from collections import defaultdict
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src/ops-index/media-facts.generated.json"
AUDIO_DATA = ROOT / "src/game/audio-data"
MEDIA_SUFFIXES = {".mp3", ".m4a", ".wav", ".ogg", ".mp4", ".webm"}
VOICE_PACKS = ("cues.json", "crew-voice-cues.json", "shift-voice-cues.json",
               "priority-voice-cues.json", "operations-voice-cues.json", "reaction-voice-cues.json", "pyro-voice-cues.json")
# Exclude registries/diagnostic references and operational-manual text: those
# do not constitute a real gameplay caller. Known prefix-generated events
# below are traced to their actual consuming source.
EXCLUDED = {
    "src/game/audio-fallbacks.ts", "src/game/audio-director.ts",
    "src/game/audio-yard.ts", "src/game/audio-music.ts",
    "src/game/voice-clips.ts", "src/game/dialogue.ts",
    "src/game/creative-voice.ts", "src/ui/cue-audit.ts",
    "src/game/written-banter.ts",
}

def git_base() -> str:
    result = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT,
                            capture_output=True, text=True)
    if result.returncode != 0:
        return "working-tree"
    sha = result.stdout.strip()
    dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT,
                           capture_output=True, text=True)
    return f"working-tree based on {sha}" if dirty.stdout.strip() else sha

def app_path(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()

def git_blob_hash(p: Path) -> str:
    digest = hashlib.sha1()
    digest.update(f"blob {p.stat().st_size}\0".encode())
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def read_json(name: str):
    return json.loads((AUDIO_DATA / name).read_text(encoding="utf-8"))

def scan_source():
    rows = {}
    for p in sorted(q for q in (ROOT / "src").rglob("*.ts") if not q.name.startswith("._")):
        name = app_path(p)
        if (name in EXCLUDED or "/dev/" in name or "/ops-index/" in name
                or ".generated." in name):
            continue
        text = p.read_text(encoding="utf-8", errors="replace")
        text = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group().count("\n"), text,
                      flags=re.S)
        rows[name] = [(i + 1, line) for i, line in enumerate(text.splitlines())
                      if not line.lstrip().startswith("//")]
    return rows

def evidence_map(events: set[str], sources: dict[str, list[tuple[int, str]]]) -> dict[str, list[str]]:
    """Find the first two reference lines per file in a single source pass."""
    pattern = re.compile(r"(?<![\w.])(?:" + "|".join(
        re.escape(event) for event in sorted(events, key=lambda e: (-len(e), e))
    ) + r")(?![\w.])")
    out = {event: [] for event in events}
    for file, lines in sources.items():
        hits = defaultdict(int)
        for i, line in lines:
            for event in set(m.group() for m in pattern.finditer(line)):
                if hits[event] < 2:
                    out[event].append(f"{file}:{i}")
                    hits[event] += 1
    return out

def contains(sources, file, token):
    return any(token in line for _, line in sources.get(file, []))

def dynamic_voice_refs(event: str, sources) -> list[str]:
    """Only add these exact known dynamic families if their caller remains."""
    op = "src/game/operations-voice.ts"
    barrier = "src/barrier/logistics-shift.ts"
    tour = "src/touring/tour-day-job.ts"
    phase = "src/touring/tour-day-voice.ts"
    if (event.startswith(("gaffer.v3.ops.mojo.", "gaffer.v3.ops.shield."))
            and contains(sources, op, event.removeprefix("gaffer.v3.ops."))
            and contains(sources, barrier, "barrierOperationsCue(")):
        return [f"{op} · barrierOperationsCue", f"{barrier} · voice.enter"]
    if event.startswith("gaffer.v3.ops.festival.") and contains(sources, op, event.removeprefix("gaffer.v3.ops.")) and contains(sources, tour, "tourOperationsCue("):
        return [f"{op} · tourOperationsCue", f"{tour} · phase/fault transitions"]
    if event.startswith("gaffer.v3.shift.") and contains(sources, phase, "'gaffer.v3.shift.'+") and contains(sources, tour, "requestShiftForecast("):
        return [f"{phase} · requestShiftForecast", f"{tour} · shift forecast"]
    if event.startswith("gaffer.pyro.") and contains(sources, "src/nye/riverside-job.ts", "'gaffer.pyro.'+id"):
        stadium = "src/nye/stadium-pyro-job.ts"
        calls = event.startswith("gaffer.pyro.cue") and contains(sources, stadium, "'gaffer.pyro.cue'+")
        return (["src/nye/riverside-job.ts · Pyro Crew stage lines and desk calls"]
                + ([f"{stadium} · stadium desk calls"] if calls else []))
    if event == "gaffer.v3.ops.banter.phone" and contains(sources, "src/ui/app.ts", "requestCues([PHONE_BANTER_EVENT])"):
        return ["src/game/written-banter.ts · optional phone joke gate",
                "src/ui/app.ts · requestCues(PHONE_BANTER_EVENT)"]
    for prefix, directory, filename, suffixes, token, label in [
        ("gaffer.barrier.", "barrier", "barrier-shift", ("intro", "done"),
         "'gaffer.barrier.'+this.job.id+", "job.id intro/done (five original short shifts)"),
        ("gaffer.seating.", "seating", "seating-crew", ("start", "complete"),
         "'gaffer.seating.'+this.job+", "job start and finish"),
        ("gaffer.flooring.", "flooring", "flooring-crew", ("start", "complete"),
         "'gaffer.flooring.'+this.job+", "job start and openRoute"),
    ]:
        file = f"src/{directory}/{filename}.ts"
        if event.startswith(prefix) and event.rsplit("_", 1)[-1] in suffixes and contains(sources, file, token):
            return [f"{file} · {label}"]
    festival = "src/festival/field-to-festival.ts"
    group = event.split(".")[-1]
    if (event.startswith("gaffer.festival.") and group in {
            "ground", "unload", "stage", "lounge", "production", "backline",
            "festoon", "marquees", "welfare", "food", "power", "mojo"}
            and contains(sources, festival, f"id: '{group}'")
            and contains(sources, festival, "this.cueFor(next.group.id)")):
        return [f"{festival} · cueFor(group) at first department checkpoint"]
    return []

def media_facts(old: dict, refresh: bool) -> dict:
    public = ROOT / "public"
    if not public.is_dir():
        raise SystemExit("A full checkout with public/ is required to regenerate media facts.")
    files = sorted((p for p in public.rglob("*") if not p.name.startswith("._") and p.is_file() and p.suffix.lower() in MEDIA_SUFFIXES),
                   key=app_path)
    if not files:
        raise SystemExit("No app runtime media found; refusing to write an empty inventory.")
    records = {app_path(p): {"blob": git_blob_hash(p)} for p in files}
    by_blob = defaultdict(list)
    for path, row in records.items():
        by_blob[row["blob"]].append(path)
    for path, row in records.items():
        duplicates = [p for p in by_blob[row["blob"]] if p != path]
        if duplicates:
            row["duplicateOf"] = duplicates
    ffprobe = shutil.which("ffprobe")
    # Jim and Yard manifests hold durations; music is metadata only and not
    # probed. Exact local file bytes may be checked for legacy, cinema and spots.
    def probe(p: Path):
        name = app_path(p)
        row = records[name]
        if name.startswith(("public/audio/packs/gaffer/", "public/audio/packs/crew/", "public/audio/packs/yard/",
                            "public/audio/packs/music/", "public/audio/music/")):
            return
        prior = old.get(name, {})
        if not refresh and prior.get("blob") == row["blob"]:
            for key in ("seconds", "hasAudio"):
                if key in prior:
                    row[key] = prior[key]
            if "seconds" in row:
                return
        if not ffprobe:
            return
        proc = subprocess.run([ffprobe, "-v", "error", "-show_entries",
                               "format=duration:stream=codec_type", "-of", "json", str(p)],
                              capture_output=True, text=True, timeout=20)
        if proc.returncode:
            return
        try:
            x = json.loads(proc.stdout)
            seconds = float(x["format"]["duration"])
            if seconds > 0:
                row["seconds"] = round(seconds, 3)
            if p.suffix.lower() in {".mp4", ".webm"}:
                row["hasAudio"] = any(s["codec_type"] == "audio" for s in x["streams"])
        except (KeyError, ValueError, TypeError):
            pass
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(probe, files))
    return records

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if checked-in facts drift; do not write.")
    parser.add_argument("--base-commit", help="Explicit inspected source baseline SHA (e.g. a connector-backed checkout).")
    parser.add_argument("--refresh-probe", action="store_true", help="Refresh local non-music duration metadata.")
    args = parser.parse_args()
    old = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    sources = scan_source()
    records = media_facts(old.get("files", {}), args.refresh_probe)
    voices = [cue for p in VOICE_PACKS for cue in read_json(p)]
    sounds = read_json("sounds.json")
    all_ids = {cue["event"] for cue in voices} | {sound["id"] for sound in sounds}
    direct_refs = evidence_map(all_ids, sources)
    voice_refs = {}
    for cue in voices:
        event = cue["event"]
        voice_refs[event] = list(dict.fromkeys(direct_refs[event] + dynamic_voice_refs(event, sources)))
    yard_refs = {}
    for sound in sounds:
        event = sound["id"]
        refs = direct_refs[event].copy()
        if event.endswith(("_1", "_2")) and event.rsplit("_", 1)[0] in {
            "kit.flight_case", "kit.steeldeck", "kit.truss", "kit.barrier",
            "kit.pallet", "kit.rubber_ramp", "kit.speaker", "kit.cable_trunk"
        } and contains(sources, "src/ui/audio-mapping.ts", event.rsplit("_",1)[0]):
            refs.append("src/ui/audio-mapping.ts · impactSoundForEquipment / blueprintPlacementSound")
        # Engine's registered legacy sample routes are legitimate, but generic
        # audio.ts registry/fallback declarations alone are not a caller.
        yard_refs[event] = [r for r in dict.fromkeys(refs)
            if not r.startswith("src/game/audio.ts:") or event in {
                "kit.flight_case_1", "kit.flight_case_2", "kit.pallet_1", "kit.pallet_2",
                "kit.ratchet", "machine.van_horn", "kit.barn_doors",
                "machine.tail_lift", "kit.castors_smooth"
            }]
    if args.base_commit and not re.fullmatch(r"[0-9a-fA-F]{40}", args.base_commit):
        parser.error("--base-commit requires a full 40-character Git SHA")
    data = {"baseCommit": args.base_commit or git_base(), "files": records,
            "voiceHooks": voice_refs, "yardHooks": yard_refs}
    # Existing source manifests must not reference missing assets. Also check
    # by inventory test for legacy voice, additional spots and Help filenames.
    expected = [f"public/audio/packs/gaffer/{take['file']}"
                for cue in voices for take in cue["takes"]]
    expected += [f"public/audio/packs/crew/{line['file']}"
                 for line in read_json("crew-voices.json").values() if line["file"]]
    expected += [f"public/audio/packs/yard/{s['file']}" for s in sounds]
    expected += [f"public/audio/packs/music/{t['file']}" for t in read_json("tracks.json")]
    missing = sorted(set(expected) - records.keys())
    if missing:
        raise SystemExit("Missing registered runtime media:\n" + "\n".join(missing))
    if args.check:
        keys = ("files", "voiceHooks", "yardHooks")
        if any(old.get(k) != data[k] for k in keys):
            oldfiles = set(old.get("files", {}))
            changed = sorted(k for k in records.keys() & oldfiles if records[k] != old["files"][k])
            print("Media facts are stale. Regenerate and review changed statuses/coverage.", file=sys.stderr)
            print("New paths:", sorted(records.keys() - oldfiles), file=sys.stderr)
            print("Missing paths:", sorted(oldfiles - records.keys()), file=sys.stderr)
            print("Changed metadata/hash:", changed, file=sys.stderr)
            raise SystemExit(1)
        print(f"Media facts current ({len(records)} runtime files, {len(voices)} Jim events).")
        return
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Indexed {len(records)} runtime files, {len(voices)} Jim events, "
          f"{sum(len(c['takes']) for c in voices)} takes, {len(sounds)} Yard samples.")
    if not ffprobe_available():
        print("ffprobe unavailable; reused matching known durations where possible; new durations unknown.")

def ffprobe_available():
    return bool(shutil.which("ffprobe"))

if __name__ == "__main__":
    main()
