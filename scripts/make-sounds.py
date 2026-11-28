#!/usr/bin/env python3
"""
Synthesizes the app's sound effects into public/sounds/ (move, capture, notify).

Everything is generated from scratch — no third-party samples — so the sounds
are original work of the project, dedicated to the public domain (CC0 1.0):
- move: a dull wooden knock (dense cluster of damped modes around 450–900 Hz);
- capture: two quick knocks, brighter (800–2000 Hz), 35 ms apart;
- notify: a soft two-note chime (≈565 Hz, then ≈760 Hz, quieter).

Requires numpy and ffmpeg (MP3 encoding).
Usage: python3 scripts/make-sounds.py
"""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'sounds'
rng = np.random.default_rng(1964)  # deterministic output


def t_axis(seconds):
    return np.arange(int(SR * seconds)) / SR


def knock(lo, hi, modes=28, length=0.16, tau=(0.004, 0.014), click=0.35, bright=(1200, 3200), bright_gain=0.12):
    """Wooden knock: many damped sine modes in [lo, hi] (the body) plus a few weak
    high modes and a short noise click (the contact)."""
    t = t_axis(length)
    sig = np.zeros_like(t)
    for _ in range(modes):
        f = rng.uniform(lo, hi)
        d = rng.uniform(*tau)
        sig += rng.uniform(0.5, 1.0) * np.sin(2 * np.pi * f * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / d)
    for _ in range(6):
        f = rng.uniform(*bright)
        sig += bright_gain * modes / 6 * rng.uniform(0.3, 1.0) * np.sin(2 * np.pi * f * t) * np.exp(-t / rng.uniform(0.002, 0.005))
    n = int(SR * 0.0025)
    burst = rng.standard_normal(n) * np.linspace(1, 0, n) ** 2
    sig[:n] += click * modes * 0.25 * burst
    attack = int(SR * 0.0006)
    sig[:attack] *= np.linspace(0, 1, attack)
    return sig / np.max(np.abs(sig))


def tone(freq, length, hold, release, level=1.0):
    """Near-sine note: 5 ms attack, slow fall during `hold`, then exponential release."""
    t = t_axis(length)
    env = np.minimum(1, t / 0.005) * np.where(t < hold, 1 - 0.5 * t / hold - 0.2 * (t < 0.02) * (1 - t / 0.02), 0.5 * np.exp(-(t - hold) / release))
    wave_ = np.sin(2 * np.pi * freq * t) + 0.03 * np.sin(2 * np.pi * 2 * freq * t) + 0.02 * np.sin(2 * np.pi * 3 * freq * t)
    return level * wave_ * env


def lowpass(sig, cutoff):
    """One-pole low-pass filter."""
    a = np.exp(-2 * np.pi * cutoff / SR)
    out = np.empty_like(sig)
    acc = 0.0
    for i, v in enumerate(sig):
        acc = (1 - a) * v + a * acc
        out[i] = acc
    return out


def place(total, parts):
    out = np.zeros(int(SR * total))
    for start, sig in parts:
        i = int(SR * start)
        n = min(len(sig), len(out) - i)
        out[i:i + n] += sig[:n]
    return out


def finish(sig, mean_db):
    """Fade out the tail and scale to a target RMS level (dBFS), clipped to -0.5 dBFS peak."""
    sig = sig - np.mean(sig)
    tail = int(SR * 0.008)
    sig[-tail:] *= np.linspace(1, 0, tail)
    sig = sig / np.sqrt(np.mean(sig ** 2)) * 10 ** (mean_db / 20)
    peak = np.max(np.abs(sig))
    return sig * min(1, 10 ** (-0.5 / 20) / peak)


def write_mp3(name, sig):
    pcm = (np.clip(sig, -1, 1) * 32767).astype('<i2')
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / f'{name}.wav'
        with wave.open(str(wav_path), 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(
            ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav_path),
             '-codec:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1',
             '-metadata', f'title=Neurook {name}', '-metadata', 'copyright=CC0 1.0',
             str(OUT / f'{name}.mp3')],
            check=True,
        )
    print(f'{name}.mp3')


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    hit = knock(450, 880, tau=(0.002, 0.006), length=0.15, click=0.2, bright=(1000, 2200), bright_gain=0.05)
    body = knock(480, 700, modes=10, tau=(0.012, 0.022), length=0.15, click=0, bright_gain=0)
    move = lowpass(hit + 0.06 * body, 2500)
    write_mp3('move', finish(place(0.17, [(0.005, move)]), mean_db=-24.0))

    hit1 = knock(750, 1700, tau=(0.003, 0.012), length=0.14, click=0.25, bright=(1800, 2600), bright_gain=0.06)
    hit2 = knock(700, 1600, tau=(0.008, 0.025), length=0.22, click=0.1, bright=(1800, 2600), bright_gain=0.04)
    write_mp3('capture', finish(place(0.30, [(0.005, hit1), (0.040, 0.07 * hit2)]), mean_db=-26.0))

    note1 = tone(565, 0.30, hold=0.15, release=0.03)
    note2 = tone(760, 0.28, hold=0.12, release=0.05, level=0.16)
    write_mp3('notify', finish(place(0.62, [(0.005, note1), (0.29, note2)]), mean_db=-16.0))


if __name__ == '__main__':
    main()
