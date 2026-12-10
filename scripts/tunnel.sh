#!/bin/zsh
# Keeps the reverse SSH tunnel to the VPS up: job-app.glamofashion.com -> VPS nginx -> 127.0.0.1:3901 -> this Mac :3001.
# ssh can look alive while the server side has dropped the forward (sleep, Wi-Fi change), so every minute we
# also check the public site; a 502 there means the tunnel is dead and gets rebuilt.
KEY=/Users/mac/.ssh/id_ed25519_mytrack_vps
HOST=root@187.126.117.103
SITE=job-app.glamofashion.com
IP=187.126.117.103
while true; do
  echo "[$(date '+%F %T')] connecting"
  /usr/bin/ssh -N -i $KEY -o BatchMode=yes -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -o ConnectTimeout=15 \
    -R 127.0.0.1:3901:127.0.0.1:3001 $HOST &
  pid=$!
  sleep 15
  while kill -0 $pid 2>/dev/null; do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 --resolve $SITE:443:$IP https://$SITE/login)
    # only a 502/504 from nginx means the tunnel is down (000 = our own internet is down: ssh will notice itself)
    if [[ $code == 502 || $code == 504 ]]; then
      echo "[$(date '+%F %T')] site answered $code, rebuilding tunnel"
      kill $pid 2>/dev/null
      # free the old forward on the server in case its session is still hanging there
      /usr/bin/ssh -i $KEY -o BatchMode=yes -o ConnectTimeout=15 $HOST \
        "fuser -k -n tcp 3901 2>/dev/null; true" >/dev/null 2>&1
      break
    fi
    sleep 60
  done
  wait $pid 2>/dev/null
  echo "[$(date '+%F %T')] tunnel closed, reconnecting in 5s"
  sleep 5
done
