set -e
pip install -q piper-tts 2>&1 | tail -1
mkdir -p v w; cd v
for s in dfki fahrettin fettah; do python -m piper.download_voices tr_TR-$s-medium || echo "yok $s"; done; cd ..
i=0
while read -r l; do i=$((i+1)); for m in v/*.onnx; do s=$(basename $m | cut -d- -f2); n=$(printf %02d $i)-$s; echo "$l" | python -m piper -m $m -f w/$n.x.wav >/dev/null 2>&1; ffmpeg -loglevel error -y -i w/$n.x.wav -af "adelay=600,apad=pad_dur=0.6" -ar 16000 -ac 1 -f f32le w/$n.f32; echo "$l" > w/$n.txt; rm w/$n.x.wav; done; done < cumleler.txt
