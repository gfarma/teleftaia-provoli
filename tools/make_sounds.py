# Κόβει και χρωματίζει τα χτυπήματα. python tools/make_sounds.py <φάκελος hits του independent.nu> <ffmpeg>
import sys, subprocess, wave, os
import numpy as np
src, ff = sys.argv[1:3]; SR = 32000; out = os.path.join(os.path.dirname(__file__), '..', 'public', 'snd')
def read(n): return np.frombuffer(subprocess.run([ff, '-v', 'error', '-nostdin', '-i', f'{src}/hit{n:02d}.mp3.flac', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').copy()
def shape(x, cut, boost):  # χαμηλοπερατό για δέρμα πάνω σε δέρμα, και λίγο βάρος κάτω από τα 160 Hz
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * (1 / np.sqrt(1 + (f / cut) ** 4)) * (1 + boost / (1 + (f / 160) ** 4)), len(x))
def save(name, n, cut, boost, length, gain):
    x = shape(read(n), cut, boost); p = int(np.abs(x).argmax()); lo = np.abs(x[:p]) < np.abs(x).max() * .12
    s = max(0, p - int(.012 * SR)); s += int(np.argmax(np.abs(x[s:p + 1]) > np.abs(x).max() * .05)); x = x[s:s + int(length * SR)]
    e = np.ones(len(x)); k = int(len(x) * .55); e[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 2; x = np.tanh(x * e / np.abs(x).max() * 1.3) * gain
    with wave.open(f'{out}/{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32000).astype('<i2').tobytes())
    print(name, f'{len(x) / SR:.2f}s, κορυφή στα {np.abs(x).argmax() / SR * 1000:.0f} ms')
for i, n in enumerate((34, 20, 33, 7)): save(f'head{i + 1}', n, 3800, 1.6, .42, .95)
for i, n in enumerate((2, 26, 8)): save(f'body{i + 1}', n, 1500, 2.6, .45, .95)
for i, n in enumerate((10, 14, 30)): save(f'block{i + 1}', n, 2400, .7, .26, .7)
