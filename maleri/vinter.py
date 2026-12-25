# Verse 19: from autumn on, the snow comes from our own flight (the painter puts ice on the sky). Run in the folder that holds tur/v19 and ../depth/g/v19
import cv2,numpy as np
n=81
for k in range(n):
    u=k/(n-1); w=np.clip((u-.60)/.09,0,1); w=w*w*(3-2*w)
    if w==0: continue
    g=cv2.imread(f'tur/v19/{k:04d}.png').astype(np.float32); q=cv2.imread(f'../depth/g/v19/{k:04d}.jpg').astype(np.float32); cv2.imwrite(f'tur/v19/{k:04d}.png',(g*(1-w)+q*w).clip(0,255).astype(np.uint8))
