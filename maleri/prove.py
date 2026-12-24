import sys,subprocess,cv2; sys.path.insert(0,'/home/user/madeira/maleri'); import film as F, shots as SH
for q in SH.SHOTS:
    if q['id'] in('v9','v12','v19a'): q['fart']=1
o,a,b=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); cv2.setNumThreads(1)
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','24','-i','-','-ss',str(a),'-t',str(b-a),'-i','/home/user/madeira/audio/noor.wav','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest',o],stdin=subprocess.PIPE)
for f in range(round(a*24),round(b*24)): p.stdin.write(F.compose(f/24).tobytes())
p.stdin.close(); p.wait()
