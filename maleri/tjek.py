# Goes through a finished film and lists what may be wrong: tjek.py FILM.mp4   (size, colour tags, loudness, still or black pictures, jumps, beating sharpness)
import sys, json, subprocess, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
F = sys.argv[1]; I = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', F], capture_output=True, text=True).stdout); V, S = (next(s for s in I['streams'] if s['codec_type'] == k) for k in ('video', 'audio'))
N = int(V['nb_frames']); R = eval(V['r_frame_rate'].replace('/', '*1.0/')); D = N/R; w, h = 270, 480; P = 4
print({k: V.get(k) for k in ('codec_name', 'profile', 'level', 'width', 'height', 'r_frame_rate', 'nb_frames', 'pix_fmt', 'color_space', 'color_primaries', 'color_transfer', 'color_range')}, 'seconds', round(D, 3), 'sound', S['codec_name'], S['duration'], 'MB', int(I['format']['size'])//10**6)
def part(k):
    a, b = N*k//P, N*(k+1)//P; p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{max(0, a/R-.0005):.5f}', '-i', F, '-an', '-frames:v', str(b-a+1), '-threads', '1', '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE); q = None; o = []
    for _ in range(b-a+1):
        z = p.stdout.read(w*h)
        if len(z) < w*h: break
        f = np.frombuffer(z, np.uint8).reshape(h, w)[95:300].astype(np.float32); o.append((f.mean(), 0 if q is None else np.abs(f-q).mean(), np.abs(cv2.Laplacian(f, cv2.CV_32F)).mean())); q = f
    p.stdout.close(); p.wait(); return o
with ThreadPoolExecutor(P) as e: Q = list(e.map(part, range(P)))
A = [Q[0][0]] + [x for q in Q for x in q[1:]]; M, A, L = np.array(A).T; n = len(A); k = np.arange(n); mid = lambda v, r: np.array([np.median(np.r_[v[max(1, j-r):j], v[j+1:j+r+1]]) for j in k]); m = mid(A, 6); s = mid(L, 8); t = lambda j: round(j/R, 2)
print('pictures read', n, '| darkest', round(M[30:-35].min(), 1), 'at', t(M[30:-35].argmin()+30), '| still pictures', [t(j) for j in range(12, n-30) if A[j] < .04][:20])
print('jumps (time, change, usual)', [(t(j), round(A[j], 1), round(m[j], 1)) for j in range(8, n-8) if A[j] > 2.5 and A[j] > 2.2*m[j]]); b = np.abs(L/s-1); print('beat of sharpness, mean', round(b[20:-40].mean(), 4), 'worst', [(t(j), round(float(L[j]/s[j]), 2)) for j in np.argsort(-b[20:-40])[:8]+20])
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', F, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]; print('sound:', ' '.join(r.split()))
