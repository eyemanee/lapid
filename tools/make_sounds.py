#!/usr/bin/env python3
"""
Génère les sons originaux de Lapid (WAV 16 bits mono, 44,1 kHz).
assets/sounds/lapid-ring.mp3 a été généré avec ces mêmes notes. Pour le refaire :
  python tools/make_sounds.py build/sounds && ffmpeg -i build/sounds/lapid-ring.wav -b:a 128k assets/sounds/lapid-ring.mp3

Sonnerie « lapid-ring » : deux petites phrases de cloches (mi majeur puis fa# majeur),
2 secondes, pensée pour boucler toutes les 2,2 s pendant un appel entrant.
Usage : python tools/make_sounds.py <dossier_de_sortie>
"""
import math
import os
import struct
import sys
import wave

SR = 44100


def add_note(buf, t0, freq, dur, amp=0.4, decay=5.0):
    start = int(t0 * SR)
    for i in range(int(dur * SR)):
        j = start + i
        if j >= len(buf):
            break
        t = i / SR
        env = min(1.0, t / 0.008) * math.exp(-decay * t)
        s = (math.sin(2 * math.pi * freq * t)
             + 0.35 * math.sin(2 * math.pi * 2 * freq * t) * math.exp(-8 * t)
             + 0.12 * math.sin(2 * math.pi * 3.01 * freq * t) * math.exp(-14 * t))
        buf[j] += amp * env * s


def render(path, length, notes):
    buf = [0.0] * int(length * SR)
    for t0, f, d, a in notes:
        add_note(buf, t0, f, d, a)
    peak = max(abs(x) for x in buf) or 1.0
    gain = 0.89 / peak
    fade = int(0.03 * SR)
    for k in range(fade):
        buf[-1 - k] *= k / fade
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1.0, min(1.0, x * gain)) * 32767)) for x in buf))
    print("écrit :", path)


SOUNDS = {
    # sonnerie d'appel (entrant et sortant)
    "lapid-ring": (2.0, [
        (0.00, 659.26, 1.00, 0.50),   # mi5
        (0.15, 987.77, 1.00, 0.45),   # si5
        (0.30, 830.61, 1.00, 0.45),   # sol#5
        (0.45, 1318.51, 1.20, 0.40),  # mi6
        (0.95, 739.99, 1.00, 0.45),   # fa#5
        (1.10, 1108.73, 0.90, 0.42),  # do#6
        (1.25, 987.77, 0.75, 0.40),   # si5
    ]),
    # fin d'appel
    "lapid-hangup": (0.8, [
        (0.00, 987.77, 0.60, 0.45),
        (0.14, 659.26, 0.60, 0.45),
    ]),
}


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "build/sounds"
    os.makedirs(out, exist_ok=True)
    for name, (length, notes) in SOUNDS.items():
        render(os.path.join(out, name + ".wav"), length, notes)


if __name__ == "__main__":
    main()
