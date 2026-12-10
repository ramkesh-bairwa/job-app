#!/bin/zsh
# Keeps the reverse SSH tunnel to the VPS up: job-app.glamofashion.com -> VPS nginx -> 127.0.0.1:3901 -> this Mac :3001.
# ssh exits when the network drops or the Mac sleeps; this loop reconnects within ~10 seconds.
KEY=/Users/mac/.ssh/id_ed25519_mytrack_vps
HOST=root@187.126.117.103
while true; do
  echo "[$(date '+%F %T')] connecting"
  /usr/bin/ssh -N -i $KEY -o BatchMode=yes -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -o ConnectTimeout=15 \
    -R 127.0.0.1:3901:127.0.0.1:3001 $HOST
  echo "[$(date '+%F %T')] tunnel closed (exit $?), reconnecting in 10s"
  sleep 10
done
