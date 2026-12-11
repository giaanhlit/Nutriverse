#!/usr/bin/env python3
"""
Generate original, gentle, kid-friendly, mathematically seamless looping
instrumental adventure background music tracks for NutriVerse:
  - bgm_menu.wav   (G Major, 104 BPM, 16 bars)
  - bgm_school.wav (D Major, 112 BPM, 16 bars)
"""

import math
import os
import random
import struct
import wave

SR = 44100


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo_note(
    buf_l: list[float],
    buf_r: list[float],
    start_sec: float,
    dur_sec: float,
    amp: float,
    pan: float,
    sample_fn,
    total_samples: int,
):
    """Mix a synthesized note into L/R buffers wrapping modulo total_samples for seamless loops."""
    start_idx = int(round(start_sec * SR))
    n_samples = int(round(dur_sec * SR))
    # pan in [-1, 1] -> equal-power panning
    angle = (pan + 1.0) * 0.25 * math.pi
    gl = amp * math.cos(angle)
    gr = amp * math.sin(angle)
    for i in range(n_samples):
        t = i / SR
        v = sample_fn(t, dur_sec)
        if v == 0.0:
            continue
        idx = (start_idx + i) % total_samples
        buf_l[idx] += v * gl
        buf_r[idx] += v * gr


def synth_marimba(freq: float):
    """Warm wooden marimba with soft mallet strike and fast overtone decay."""
    w1 = 2.0 * math.pi * freq
    w2 = 2.0 * math.pi * freq * 2.0
    w4 = 2.0 * math.pi * freq * 3.98

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.008)
        env = math.exp(-t * 6.2)
        env_hi = math.exp(-t * 24.0)
        rel = 1.0 if t < dur - 0.03 else max(0.0, (dur - t) / 0.03)
        body = math.sin(w1 * t) + 0.14 * math.sin(w2 * t)
        wood = 0.22 * math.sin(w4 * t) * env_hi
        return atk * rel * (body * env + wood)

    return fn


def synth_kalimba(freq: float):
    """Gentle music-box / kalimba tine pluck for playful highlights."""
    w1 = 2.0 * math.pi * freq
    w2 = 2.0 * math.pi * freq * 2.0
    w3 = 2.0 * math.pi * freq * 2.95

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.005)
        env = math.exp(-t * 7.8)
        env3 = math.exp(-t * 19.0)
        rel = 1.0 if t < dur - 0.025 else max(0.0, (dur - t) / 0.025)
        s = math.sin(w1 * t) + 0.28 * math.sin(w2 * t) * env + 0.12 * math.sin(w3 * t) * env3
        return atk * env * rel * s

    return fn


def synth_ukulele(freq: float):
    """Soft nylon-string pluck with warm rounded harmonics."""
    w1 = 2.0 * math.pi * freq
    w2 = 2.0 * math.pi * freq * 2.0
    w3 = 2.0 * math.pi * freq * 3.0

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.010)
        env = math.exp(-t * 4.5)
        env2 = math.exp(-t * 9.0)
        env3 = math.exp(-t * 15.0)
        rel = 1.0 if t < dur - 0.035 else max(0.0, (dur - t) / 0.035)
        s = (
            0.78 * math.sin(w1 * t) * env
            + 0.26 * math.sin(w2 * t) * env2
            + 0.08 * math.sin(w3 * t) * env3
        )
        return atk * rel * s

    return fn


def synth_bass(freq: float):
    """Warm upright acoustic bass pluck."""
    w1 = 2.0 * math.pi * freq
    w2 = 2.0 * math.pi * freq * 2.0

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.016)
        env = math.exp(-t * 3.1)
        env2 = math.exp(-t * 7.5)
        rel = 1.0 if t < dur - 0.04 else max(0.0, (dur - t) / 0.04)
        s = 0.88 * math.sin(w1 * t) * env + 0.22 * math.sin(w2 * t) * env2
        return atk * rel * s

    return fn


def synth_pad(freq: float):
    """Airy gentle flute/pad swell underneath chords."""
    w1 = 2.0 * math.pi * freq
    w2 = 2.0 * math.pi * freq * 2.0

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.18)
        rel = 1.0 if t < dur - 0.22 else max(0.0, (dur - t) / 0.22)
        vib = 1.0 + 0.002 * math.sin(2.0 * math.pi * 4.2 * t)
        s = math.sin(w1 * t * vib) + 0.10 * math.sin(w2 * t)
        return atk * rel * s * 0.55

    return fn


def synth_woodblock(freq: float):
    """Very light hollow wooden tap."""
    w = 2.0 * math.pi * freq

    def fn(t: float, dur: float) -> float:
        atk = min(1.0, t / 0.002)
        env = math.exp(-t * 58.0)
        return atk * env * math.sin(w * t)

    return fn


def make_shaker_noise(seed: int):
    rng = random.Random(seed)
    prev = 0.0

    def fn(t: float, dur: float) -> float:
        nonlocal prev
        atk = min(1.0, t / 0.006)
        env = math.exp(-t * 38.0)
        n = rng.uniform(-1.0, 1.0)
        # simple high-pass feel by subtracting smoothed signal
        hp = n - prev
        prev = 0.65 * prev + 0.35 * n
        return atk * env * hp * 0.45

    return fn


def finalize_and_write_wav(path: str, buf_l: list[float], buf_r: list[float], target_rms_db: float = -20.5):
    n = len(buf_l)
    # Remove any tiny DC offset
    mean_l = sum(buf_l) / n
    mean_r = sum(buf_r) / n
    for i in range(n):
        buf_l[i] -= mean_l
        buf_r[i] -= mean_r

    # Gentle stereo room delay tap wrapped around loop boundary for cohesive warmth
    d1 = int(0.043 * SR)
    d2 = int(0.071 * SR)
    out_l = [0.0] * n
    out_r = [0.0] * n
    for i in range(n):
        out_l[i] = buf_l[i] + 0.14 * buf_r[(i - d1) % n] + 0.07 * buf_l[(i - d2) % n]
        out_r[i] = buf_r[i] + 0.14 * buf_l[(i - d1) % n] + 0.07 * buf_r[(i - d2) % n]

    # Measure RMS and peak
    sq_sum = 0.0
    peak = 1e-9
    for i in range(n):
        l = out_l[i]
        r = out_r[i]
        sq_sum += l * l + r * r
        al = abs(l)
        ar = abs(r)
        if al > peak:
            peak = al
        if ar > peak:
            peak = ar

    rms = math.sqrt(sq_sum / (2.0 * n))
    target_rms = 10.0 ** (target_rms_db / 20.0)
    gain = target_rms / max(rms, 1e-9)
    # Guarantee ceiling at -4.5 dBFS
    max_gain = (10.0 ** (-4.5 / 20.0)) / peak
    gain = min(gain, max_gain)

    pcm = bytearray(n * 4)
    for i in range(n):
        sl = max(-32767, min(32767, int(round(out_l[i] * gain * 32767.0))))
        sr = max(-32767, min(32767, int(round(out_r[i] * gain * 32767.0))))
        struct.pack_into("<hh", pcm, i * 4, sl, sr)

    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm)

    final_rms_db = 20.0 * math.log10(rms * gain)
    final_peak_db = 20.0 * math.log10(peak * gain)
    seam_diff = max(abs(out_l[0] - out_l[-1]), abs(out_r[0] - out_r[-1])) * gain
    print(
        f"Wrote {os.path.basename(path)}: {n/SR:.2f}s | RMS={final_rms_db:.1f} dBFS | "
        f"Peak={final_peak_db:.1f} dBFS | SeamDiff={seam_diff:.5f}"
    )


def render_menu_theme(out_wav: str):
    """
    Theme 1: 'Morning Sunburst' (G Major, 104 BPM, 16 bars of 4/4)
    Cozy, inviting, gentle storybook opening feel.
    """
    bpm = 104.0
    beat = 60.0 / bpm
    bars = 16
    total_beats = bars * 4
    total_samples = int(round(total_beats * beat * SR))
    buf_l = [0.0] * total_samples
    buf_r = [0.0] * total_samples

    # Progression per bar (16 bars = A + B sections)
    # G=55, D/F#=54, Em7=52, C=48, Am7=57, D7=50, G=55, Dsus4=50
    chords = [
        (43, [59, 62, 67, 71]),  # 1: Gmaj7
        (42, [57, 62, 66, 69]),  # 2: D/F#
        (40, [59, 64, 67, 71]),  # 3: Em7
        (36, [60, 64, 67, 72]),  # 4: C
        (45, [60, 64, 67, 72]),  # 5: Am7
        (38, [57, 62, 66, 72]),  # 6: D7
        (43, [59, 62, 67, 71]),  # 7: G
        (38, [57, 62, 67, 69]),  # 8: Dsus4
        (48, [60, 64, 67, 71]),  # 9: Cmaj7
        (43, [59, 62, 67, 71]),  # 10: G/B
        (45, [60, 64, 67, 72]),  # 11: Am7
        (38, [57, 62, 66, 72]),  # 12: D7
        (40, [59, 64, 67, 71]),  # 13: Em7
        (48, [60, 64, 67, 74]),  # 14: Cadd9
        (45, [57, 60, 64, 69]),  # 15: Am7
        (38, [57, 62, 66, 69]),  # 16: D -> resolves smoothly to G
    ]

    for bar_idx, (bass_midi, notes) in enumerate(chords):
        bar_beat = bar_idx * 4.0
        # Upright bass on beats 1 and 3
        add_stereo_note(buf_l, buf_r, bar_beat * beat, beat * 1.8, 0.34, -0.08, synth_bass(midi_to_hz(bass_midi)), total_samples)
        add_stereo_note(buf_l, buf_r, (bar_beat + 2.0) * beat, beat * 1.4, 0.25, -0.05, synth_bass(midi_to_hz(bass_midi + 7)), total_samples)

        # Soft pad on bar downbeat
        for j, m in enumerate(notes[:2]):
            add_stereo_note(buf_l, buf_r, bar_beat * beat, beat * 3.9, 0.075, -0.25 + j * 0.5, synth_pad(midi_to_hz(m)), total_samples)

        # Gentle ukulele strums (off-beat warm folk groove: beat 1, 2&, 3, 4&)
        strum_beats = [0.0, 1.5, 2.0, 3.5]
        strum_amps = [0.16, 0.11, 0.14, 0.10]
        for sb, sa in zip(strum_beats, strum_amps):
            for k, m in enumerate(notes):
                add_stereo_note(
                    buf_l, buf_r,
                    (bar_beat + sb) * beat + k * 0.012,
                    beat * 1.15,
                    sa * 0.52,
                    -0.32 + k * 0.12,
                    synth_ukulele(midi_to_hz(m)),
                    total_samples,
                )

        # Very gentle shaker pulse on 8ths
        for sub in range(8):
            s_amp = 0.045 if sub % 2 == 0 else 0.028
            add_stereo_note(buf_l, buf_r, (bar_beat + sub * 0.5) * beat, 0.12, s_amp, 0.38, make_shaker_noise(bar_idx * 10 + sub), total_samples)

    # Memorable warm Marimba + Kalimba melody (beat offset, dur_beats, midi, inst)
    # G major notes: G5=79, A5=81, B5=83, C6=84, D6=86, E6=88, F#5=78, D5=74
    melody = [
        # Bar 1-4 (A1)
        (0.0, 1.0, 79), (1.0, 0.5, 81), (1.5, 1.0, 83), (2.5, 0.5, 79), (3.0, 1.0, 74),
        (4.0, 1.5, 81), (5.5, 0.5, 83), (6.0, 1.0, 81), (7.0, 1.0, 78),
        (8.0, 1.0, 79), (9.0, 0.5, 83), (9.5, 1.0, 86), (10.5, 0.5, 83), (11.0, 1.0, 81),
        (12.0, 1.5, 79), (13.5, 0.5, 76), (14.0, 2.0, 79),
        # Bar 5-8 (A2)
        (16.0, 1.0, 84), (17.0, 0.5, 83), (17.5, 1.0, 81), (18.5, 0.5, 79), (19.0, 1.0, 76),
        (20.0, 1.0, 78), (21.0, 0.5, 79), (21.5, 1.0, 81), (22.5, 1.5, 86),
        (24.0, 1.0, 83), (25.0, 0.5, 81), (25.5, 1.0, 79), (26.5, 0.5, 76), (27.0, 1.0, 74),
        (28.0, 2.5, 81), (31.0, 0.5, 79), (31.5, 0.5, 81),
        # Bar 9-12 (B1 - uplifting chorus lift)
        (32.0, 1.0, 84), (33.0, 0.5, 86), (33.5, 1.0, 88), (34.5, 0.5, 84), (35.0, 1.0, 83),
        (36.0, 1.5, 86), (37.5, 0.5, 83), (38.0, 1.5, 79), (39.5, 0.5, 81),
        (40.0, 1.0, 84), (41.0, 0.5, 83), (41.5, 1.0, 81), (42.5, 0.5, 79), (43.0, 1.0, 76),
        (44.0, 1.5, 81), (45.5, 0.5, 83), (46.0, 2.0, 86),
        # Bar 13-16 (B2 - warm turnaround)
        (48.0, 1.0, 83), (49.0, 0.5, 81), (49.5, 1.0, 79), (50.5, 0.5, 83), (51.0, 1.0, 86),
        (52.0, 1.0, 88), (53.0, 0.5, 86), (53.5, 1.0, 84), (54.5, 1.5, 83),
        (56.0, 1.0, 81), (57.0, 0.5, 83), (57.5, 1.0, 84), (58.5, 0.5, 81), (59.0, 1.0, 79),
        (60.0, 2.0, 78), (62.0, 1.0, 74), (63.0, 1.0, 78),
    ]
    for b_pos, d_beats, m in melody:
        add_stereo_note(buf_l, buf_r, b_pos * beat, max(beat * d_beats, 0.55), 0.30, 0.14, synth_marimba(midi_to_hz(m)), total_samples)
        # Double softly an octave higher on kalimba during section B (bars 9-16) for sparkle
        if b_pos >= 32.0:
            add_stereo_note(buf_l, buf_r, b_pos * beat + 0.008, 0.45, 0.11, -0.22, synth_kalimba(midi_to_hz(m + 12)), total_samples)

    finalize_and_write_wav(out_wav, buf_l, buf_r, target_rms_db=-21.0)


def render_school_theme(out_wav: str):
    """
    Theme 2: 'Curious Canteen Stroll' (D Major, 112 BPM, 16 bars of 4/4)
    Lighthearted, cheerful, curious exploration rhythm — distinct melody, key, and groove.
    """
    bpm = 112.0
    beat = 60.0 / bpm
    bars = 16
    total_beats = bars * 4
    total_samples = int(round(total_beats * beat * SR))
    buf_l = [0.0] * total_samples
    buf_r = [0.0] * total_samples

    # D major progression: D - A/C# - Bm7 - G - Em7 - A7 - D - A7sus4
    chords = [
        (38, [62, 66, 69, 74]),  # 1: D
        (37, [61, 64, 69, 73]),  # 2: A/C#
        (35, [59, 62, 66, 69]),  # 3: Bm7
        (43, [59, 62, 67, 71]),  # 4: G
        (40, [59, 64, 67, 71]),  # 5: Em7
        (45, [61, 64, 67, 69]),  # 6: A7
        (38, [62, 66, 69, 74]),  # 7: D
        (45, [62, 64, 67, 69]),  # 8: A7sus4
        (43, [59, 62, 67, 74]),  # 9: Gadd9
        (38, [62, 66, 69, 74]),  # 10: D/F#
        (40, [59, 64, 67, 71]),  # 11: Em7
        (45, [61, 64, 67, 73]),  # 12: A7
        (35, [59, 62, 66, 74]),  # 13: Bm7
        (43, [59, 62, 67, 71]),  # 14: G
        (40, [59, 64, 67, 71]),  # 15: Em7
        (45, [61, 64, 67, 69]),  # 16: A7
    ]

    for bar_idx, (bass_midi, notes) in enumerate(chords):
        bar_beat = bar_idx * 4.0
        # Bouncy cheerful bass (1, 2&, 3, 4)
        add_stereo_note(buf_l, buf_r, bar_beat * beat, beat * 0.9, 0.31, -0.06, synth_bass(midi_to_hz(bass_midi)), total_samples)
        add_stereo_note(buf_l, buf_r, (bar_beat + 1.5) * beat, beat * 0.6, 0.18, -0.06, synth_bass(midi_to_hz(bass_midi + 7)), total_samples)
        add_stereo_note(buf_l, buf_r, (bar_beat + 2.0) * beat, beat * 0.9, 0.27, -0.06, synth_bass(midi_to_hz(bass_midi + 7)), total_samples)
        add_stereo_note(buf_l, buf_r, (bar_beat + 3.0) * beat, beat * 0.7, 0.19, -0.06, synth_bass(midi_to_hz(bass_midi + 12)), total_samples)

        # Warm background pad
        add_stereo_note(buf_l, buf_r, bar_beat * beat, beat * 3.9, 0.065, -0.28, synth_pad(midi_to_hz(notes[0])), total_samples)
        add_stereo_note(buf_l, buf_r, bar_beat * beat, beat * 3.9, 0.060, 0.28, synth_pad(midi_to_hz(notes[2])), total_samples)

        # Playful acoustic ukulele arpeggio across 8th notes
        arp_pattern = [0, 2, 1, 3, 0, 2, 3, 1]
        for sub, idx in enumerate(arp_pattern):
            m = notes[idx]
            pan = -0.35 + (sub % 4) * 0.18
            amp = 0.105 if sub % 2 == 0 else 0.080
            add_stereo_note(buf_l, buf_r, (bar_beat + sub * 0.5) * beat, beat * 0.85, amp, pan, synth_ukulele(midi_to_hz(m)), total_samples)

        # Light wooden tap on beat 2 and 4 + soft shaker on 8ths
        add_stereo_note(buf_l, buf_r, (bar_beat + 1.0) * beat, 0.09, 0.065, 0.35, synth_woodblock(1180.0), total_samples)
        add_stereo_note(buf_l, buf_r, (bar_beat + 3.0) * beat, 0.09, 0.075, 0.35, synth_woodblock(1320.0), total_samples)
        for sub in range(8):
            add_stereo_note(buf_l, buf_r, (bar_beat + sub * 0.5) * beat, 0.10, 0.036 if sub % 2 == 0 else 0.022, -0.36, make_shaker_noise(200 + bar_idx * 10 + sub), total_samples)

    # Cheerful, bouncy exploration melody in D Major (D5=74, E5=76, F#5=78, G5=79, A5=81, B5=83, C#6=85, D6=86)
    melody = [
        # Bar 1-4 (A1)
        (0.0, 0.5, 74), (0.5, 0.5, 78), (1.0, 1.0, 81), (2.0, 0.5, 79), (2.5, 0.5, 78), (3.0, 1.0, 76),
        (4.0, 1.0, 73), (5.0, 0.5, 76), (5.5, 0.5, 78), (6.0, 1.5, 81), (7.5, 0.5, 79),
        (8.0, 1.0, 78), (9.0, 0.5, 81), (9.5, 0.5, 83), (10.0, 1.0, 86), (11.0, 1.0, 83),
        (12.0, 1.5, 79), (13.5, 0.5, 78), (14.0, 2.0, 76),
        # Bar 5-8 (A2)
        (16.0, 0.5, 76), (16.5, 0.5, 79), (17.0, 1.0, 83), (18.0, 0.5, 81), (18.5, 0.5, 79), (19.0, 1.0, 78),
        (20.0, 1.0, 76), (21.0, 0.5, 78), (21.5, 0.5, 79), (22.0, 1.0, 81), (23.0, 1.0, 85),
        (24.0, 1.5, 86), (25.5, 0.5, 83), (26.0, 1.0, 81), (27.0, 1.0, 78),
        (28.0, 2.5, 76), (30.5, 0.5, 78), (31.0, 0.5, 79), (31.5, 0.5, 81),
        # Bar 9-12 (B1 - bright discovery chorus)
        (32.0, 1.0, 83), (33.0, 0.5, 86), (33.5, 0.5, 83), (34.0, 1.0, 79), (35.0, 1.0, 83),
        (36.0, 1.0, 81), (37.0, 0.5, 86), (37.5, 0.5, 85), (38.0, 1.5, 81), (39.5, 0.5, 78),
        (40.0, 0.5, 79), (40.5, 0.5, 81), (41.0, 1.0, 83), (42.0, 0.5, 81), (42.5, 0.5, 79), (43.0, 1.0, 76),
        (44.0, 1.0, 81), (45.0, 0.5, 83), (45.5, 0.5, 85), (46.0, 2.0, 86),
        # Bar 13-16 (B2 - joyful cadence home)
        (48.0, 1.0, 86), (49.0, 0.5, 85), (49.5, 0.5, 83), (50.0, 1.0, 81), (51.0, 1.0, 78),
        (52.0, 1.0, 79), (53.0, 0.5, 81), (53.5, 0.5, 83), (54.0, 1.5, 86), (55.5, 0.5, 83),
        (56.0, 1.0, 81), (57.0, 0.5, 79), (57.5, 0.5, 78), (58.0, 1.0, 79), (59.0, 1.0, 83),
        (60.0, 1.5, 81), (61.5, 0.5, 79), (62.0, 1.0, 78), (63.0, 1.0, 76),
    ]
    for b_pos, d_beats, m in melody:
        add_stereo_note(buf_l, buf_r, b_pos * beat, max(beat * d_beats, 0.50), 0.28, -0.10, synth_marimba(midi_to_hz(m)), total_samples)
        if b_pos >= 32.0 and (int(round(b_pos * 2)) % 2 == 0):
            add_stereo_note(buf_l, buf_r, b_pos * beat + 0.006, 0.42, 0.12, 0.24, synth_kalimba(midi_to_hz(m + 12)), total_samples)

    finalize_and_write_wav(out_wav, buf_l, buf_r, target_rms_db=-20.5)


if __name__ == "__main__":
    os.makedirs("/tmp/nutriverse_bgm", exist_ok=True)
    render_menu_theme("/tmp/nutriverse_bgm/bgm_menu.wav")
    render_school_theme("/tmp/nutriverse_bgm/bgm_school.wav")
