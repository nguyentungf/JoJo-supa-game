"""Audio Forge & QA Pipeline for JOJO: PHANTOM ORIGIN.

Implements Direction A (Hybrid Foley + Exclusive JoJo Layering & Mastering):
- `init-sources`: Creates `sounds/_raw_sources/*` drop-in folders for CC0/GDC assets.
- `forge`: Decodes raw audio via ffmpeg -> trims head silence to 0.0ms at zero-crossing
  -> applies exclusive JoJo procedural layers (sub punch, Hamon crackle, ice shimmer,
  metallic clang, arcade saturation, short room) -> exports 48kHz 16-bit WAV / -14 LUFS OGG.
- `audit`: Audits all files in `sounds/` for sample rate, bit depth, head silence, and coverage.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy import signal

ROOT_DIR = Path(__file__).resolve().parent.parent
RECIPES_PATH = Path(__file__).resolve().parent / "audio_recipes.json"

RAW_SUBFOLDERS = [
    "whoosh",
    "hits",
    "block",
    "glass",
    "ice",
    "fire",
    "knives",
    "blood",
    "energy",
    "ui",
    "system",
    "bgm",
    "voice_jonathan",
    "voice_dio",
    "announcer",
]


def load_recipes() -> dict[str, Any]:
    """Load the SSOT audio recipes configuration."""
    with RECIPES_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def db_to_linear(db: float) -> float:
    return float(10.0 ** (db / 20.0))


def linear_to_db(val: float) -> float:
    return float(20.0 * np.log10(max(val, 1e-9)))


def decode_to_float_stereo(src_path: Path, sample_rate: int) -> np.ndarray:
    """Decode any audio format (wav/mp3/ogg/flac) to float32 stereo (N, 2) via ffmpeg."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src_path),
            "-ar",
            str(sample_rate),
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(tmp_path),
        ]
        subprocess.run(cmd, check=True)
        with wave.open(str(tmp_path), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
            data = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
            return data.reshape(-1, 2)
    finally:
        if tmp_path.exists():
            tmp_path.unlink()


def trim_silence_zero_crossing(
    audio: np.ndarray,
    sample_rate: int,
    threshold_db: float,
    max_duration_ms: float | None = None,
) -> np.ndarray:
    """Trim leading silence to 0.0ms at the nearest preceding zero-crossing and apply micro-fade-out."""
    mono = np.max(np.abs(audio), axis=1)
    thresh = db_to_linear(threshold_db)
    active = np.where(mono >= thresh)[0]
    if len(active) == 0:
        return audio

    start_idx = int(active[0])
    # Walk backward up to 2ms to hit a clean zero-crossing
    search_back = max(0, start_idx - int(sample_rate * 0.002))
    while start_idx > search_back and (mono[start_idx - 1] * mono[start_idx] > 0):
        start_idx -= 1

    # Trim trailing silence below -60 dB
    tail_active = np.where(mono >= db_to_linear(-60.0))[0]
    end_idx = int(tail_active[-1]) + 1 if len(tail_active) else len(audio)
    trimmed = audio[start_idx:end_idx].copy()

    if max_duration_ms is not None:
        max_samples = int(sample_rate * max_duration_ms / 1000.0)
        if len(trimmed) > max_samples:
            trimmed = trimmed[:max_samples]
            fade_len = min(int(sample_rate * 0.012), len(trimmed))
            fade = np.linspace(1.0, 0.0, fade_len, dtype=np.float32)[:, None]
            trimmed[-fade_len:] *= fade

    return trimmed


def generate_layer_signal(
    layer: dict[str, Any],
    length: int,
    sample_rate: int,
) -> tuple[np.ndarray | None, str]:
    """Generate an additive DSP signature layer or return an in-place filter instruction."""
    ltype = layer["type"]
    if ltype in ("arcade_saturate", "lowpass", "short_room"):
        return None, ltype

    dur_samples = min(length, int(sample_rate * layer.get("durationMs", 200) / 1000.0))
    if dur_samples <= 0:
        return None, "noop"

    t = np.arange(dur_samples, dtype=np.float32) / sample_rate
    gain = float(layer.get("gain", 0.35))
    out = np.zeros((length, 2), dtype=np.float32)

    if ltype == "sub_punch":
        f0 = float(layer.get("startHz", 120.0))
        f1 = float(layer.get("endHz", 40.0))
        freq = f1 + (f0 - f1) * np.exp(-t / (dur_samples / sample_rate * 0.32))
        phase = 2.0 * np.pi * np.cumsum(freq) / sample_rate
        env = np.exp(-t / (dur_samples / sample_rate * 0.45))
        sig = (np.sin(phase) * env * gain).astype(np.float32)
        out[:dur_samples, 0] = sig
        out[:dur_samples, 1] = sig
        return out, "add"

    if ltype == "metallic_clang":
        fc = float(layer.get("carrierHz", 1800.0))
        fm = float(layer.get("modHz", 530.0))
        env = np.exp(-t / (dur_samples / sample_rate * 0.35))
        mod = 2.8 * np.exp(-t / 0.05) * np.sin(2.0 * np.pi * fm * t)
        sig = (np.sin(2.0 * np.pi * fc * t + mod) * env * gain).astype(np.float32)
        out[:dur_samples, 0] = sig
        out[:dur_samples, 1] = sig * 0.96
        return out, "add"

    if ltype == "hamon_crackle":
        rng = np.random.default_rng(1888)
        density = float(layer.get("density", 0.45))
        spikes = (rng.random(dur_samples) < (density * 0.045)).astype(np.float32)
        bursts = spikes * rng.choice([-1.0, 1.0], size=dur_samples).astype(np.float32)
        sos = signal.butter(2, [1100.0, 5200.0], btype="bandpass", fs=sample_rate, output="sos")
        crackle = signal.sosfilt(sos, bursts) * 6.5
        env = np.exp(-t / (dur_samples / sample_rate * 0.5))
        sig = np.tanh(crackle * env) * gain
        out[:dur_samples, 0] = sig
        out[:dur_samples, 1] = np.roll(sig, 11)
        return out, "add"

    if ltype == "ice_shimmer":
        base_hz = float(layer.get("baseHz", 3600.0))
        env = np.exp(-t / (dur_samples / sample_rate * 0.4))
        s1 = np.sin(2.0 * np.pi * base_hz * t)
        s2 = np.sin(2.0 * np.pi * (base_hz * 1.414) * t)
        s3 = np.sin(2.0 * np.pi * (base_hz * 1.732) * t)
        sig = ((s1 + 0.7 * s2 + 0.5 * s3) / 2.2 * env * gain).astype(np.float32)
        out[:dur_samples, 0] = sig
        out[:dur_samples, 1] = sig * 0.92
        return out, "add"

    return None, "noop"


def apply_layers_and_master(
    audio: np.ndarray,
    recipe: dict[str, Any],
    sample_rate: int,
) -> np.ndarray:
    """Apply additive JoJo layers, filters, saturation, short room, and peak normalization."""
    work = audio.copy()
    for layer in recipe.get("layers", []):
        layer_sig, mode = generate_layer_signal(layer, len(work), sample_rate)
        if mode == "add" and layer_sig is not None:
            work += layer_sig
        elif mode == "arcade_saturate":
            drive = float(layer.get("drive", 1.5))
            work = np.tanh(work * drive) / np.tanh(drive)
        elif mode == "lowpass":
            cutoff = float(layer.get("cutoffHz", 4800.0))
            sos = signal.butter(2, cutoff, btype="lowpass", fs=sample_rate, output="sos")
            work = signal.sosfilt(sos, work, axis=0).astype(np.float32)
        elif mode == "short_room":
            wet = float(layer.get("wet", 0.2))
            decay_ms = float(layer.get("decayMs", 160.0))
            tap_ms = [17, 31, 47, 73]
            room = np.zeros_like(work)
            for idx, d_ms in enumerate(tap_ms):
                d_samp = int(sample_rate * d_ms / 1000.0)
                if d_samp < len(work):
                    tap_gain = np.exp(-d_ms / max(40.0, decay_ms)) * (0.45 / (idx + 1) + 0.25)
                    shifted = np.zeros_like(work)
                    shifted[d_samp:] = work[:-d_samp]
                    if idx % 2 == 1:
                        shifted = shifted[:, ::-1]
                    room += shifted * tap_gain
            work = work * (1.0 - wet * 0.35) + room * wet

    # Peak normalize cleanly
    peak = float(np.max(np.abs(work)))
    if peak > 1e-6:
        target = db_to_linear(float(recipe["peakDb"]))
        work = work * (target / peak)

    if int(recipe["channels"]) == 1:
        mono = np.mean(work, axis=1, keepdims=True)
        return mono
    return work


def write_wav_16bit(path: Path, audio: np.ndarray, sample_rate: int) -> None:
    """Write float32 [-1, 1] array to 16-bit PCM WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(audio, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(pcm.shape[1])
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())


def find_first_matching_source(pattern: str, fallback: str | None = None) -> Path | None:
    matches = sorted(glob.glob(str(ROOT_DIR / pattern)))
    if matches:
        return Path(matches[0])
    if fallback:
        fb = sorted(glob.glob(str(ROOT_DIR / fallback)))
        if fb:
            return Path(fb[0])
    return None


def cmd_init_sources(recipes: dict[str, Any]) -> None:
    raw_root = ROOT_DIR / "sounds" / "_raw_sources"
    for sub in RAW_SUBFOLDERS:
        (raw_root / sub).mkdir(parents=True, exist_ok=True)

    guide_lines = [
        "JOJO: PHANTOM ORIGIN — RAW CC0 AUDIO DROP-IN GUIDE",
        "====================================================",
        "1. Tai SFX CC0 (Freesound.org / Sonniss GDC / Kenney.nl) hoac BGM (DOVA-SYNDROME / PeriTune).",
        "2. Dat file tho vao dung thu muc va ten goi y duoi day (ho tro .wav, .mp3, .ogg, .flac):",
        "",
    ]
    for r in recipes["sfxRecipes"]:
        guide_lines.append(f"  - {r['sourceGlob']:48s} -> {r['output']}")
    guide_lines.append("")
    for b in recipes["bgmTracks"]:
        guide_lines.append(f"  - {b['sourceGlob']:48s} -> {b['output']} (-14 LUFS OGG)")
    guide_lines.extend([
        "",
        "3. Chay lenh: python tools/audio_forge.py forge",
        "   Tool se tu cat khoang lang dau ve 0.0ms, tron lop Sub/Hamon/Ice/Room va xuat file chuan!",
    ])
    (raw_root / "README.txt").write_text("\n".join(guide_lines), encoding="utf-8")
    print(f"[init-sources] Created drop-in folders under {raw_root}")


def cmd_forge(recipes: dict[str, Any]) -> None:
    sr = int(recipes["sampleRate"])
    thresh_db = float(recipes["headSilenceThresholdDb"])
    forged_sfx = 0
    forged_bgm = 0

    for r in recipes["sfxRecipes"]:
        src = find_first_matching_source(r["sourceGlob"], r.get("fallbackSourceGlob"))
        if not src:
            continue
        raw = decode_to_float_stereo(src, sr)
        trimmed = trim_silence_zero_crossing(
            raw, sr, thresh_db, float(r["maxDurationMs"])
        )
        mastered = apply_layers_and_master(trimmed, r, sr)
        out_path = ROOT_DIR / r["output"]
        write_wav_16bit(out_path, mastered, sr)
        forged_sfx += 1
        print(f"[forge:sfx] {src.name} -> {r['output']} ({len(mastered)/sr*1000:.1f}ms)")

    for b in recipes["bgmTracks"]:
        src = find_first_matching_source(b["sourceGlob"])
        if not src:
            continue
        out_path = ROOT_DIR / b["output"]
        out_path.parent.mkdir(parents=True, exist_ok=True)
        lufs = recipes["bgmTargetLufs"]
        tp = recipes["bgmTruePeakDb"]
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src),
            "-af",
            f"silenceremove=start_periods=1:start_threshold=-55dB,loudnorm=I={lufs}:TP={tp}:LRA=11",
            "-ar",
            str(sr),
            "-c:a",
            "libvorbis",
            "-q:a",
            "6",
            str(out_path),
        ]
        subprocess.run(cmd, check=True)
        forged_bgm += 1
        print(f"[forge:bgm] {src.name} -> {b['output']} ({lufs} LUFS)")

    print(f"[forge] Completed: {forged_sfx} SFX forged, {forged_bgm} BGM normalized.")


def cmd_audit(recipes: dict[str, Any]) -> None:
    sr_target = int(recipes["sampleRate"])
    thresh_db = float(recipes["headSilenceThresholdDb"])
    max_head = float(recipes["maxHeadSilenceMs"])

    present = 0
    missing: list[str] = []
    warnings: list[str] = []

    print("=== SFX AUDIT ===")
    for r in recipes["sfxRecipes"]:
        out_path = ROOT_DIR / r["output"]
        if not out_path.exists():
            missing.append(r["output"])
            continue
        present += 1
        with wave.open(str(out_path), "rb") as wf:
            sr = wf.getframerate()
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            nf = wf.getnframes()
            raw = np.frombuffer(wf.readframes(nf), dtype=np.int16).astype(np.float32) / 32768.0
            if ch > 1:
                raw = raw.reshape(-1, ch).mean(axis=1)
            nz = np.where(np.abs(raw) >= db_to_linear(thresh_db))[0]
            head_ms = (nz[0] / sr * 1000.0) if len(nz) else (nf / sr * 1000.0)
            dur_ms = nf / sr * 1000.0
            peak_db = linear_to_db(float(np.max(np.abs(raw))))
            status = "OK"
            if sr != sr_target or sw != 2 or head_ms > max_head:
                status = "WARN"
                warnings.append(f"{r['output']} (sr={sr}, bits={sw*8}, head={head_ms:.2f}ms)")
            print(
                f"  [{status}] {r['id']:22s} | {sr}Hz {ch}ch | {dur_ms:6.1f}ms | head={head_ms:4.2f}ms | peak={peak_db:5.1f}dBFS"
            )

    print(f"\nSFX Summary: {present}/{len(recipes['sfxRecipes'])} present, {len(missing)} missing.")
    if missing:
        print("Missing SFX:")
        for m in missing:
            print(f"  - {m}")
    if warnings:
        print("Warnings:")
        for w in warnings:
            print(f"  ! {w}")


def main() -> None:
    parser = argparse.ArgumentParser(description="JOJO: PHANTOM ORIGIN Audio Forge & QA")
    parser.add_argument("command", choices=["init-sources", "forge", "audit"])
    args = parser.parse_args()

    recipes = load_recipes()
    if args.command == "init-sources":
        cmd_init_sources(recipes)
    elif args.command == "forge":
        cmd_forge(recipes)
    elif args.command == "audit":
        cmd_audit(recipes)


if __name__ == "__main__":
    main()
