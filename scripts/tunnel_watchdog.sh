#!/bin/zsh
# Fixes the "live site 502" case: the ssh process stays alive but its -R 3901 forward is gone.
# Every 60 s: if the Mac server answers but the public site does not, kill the stale ssh so the
# tunnel loop (scripts/tunnel.sh) reconnects. Logs to scripts/tunnel_watchdog.log.
URL=${PUBLIC_URL:-https://job-app.glamofashion.com/login}
LOG=${0:A:h}/tunnel_watchdog.log
bad=0
while true; do
  sleep 60
  loc=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:3001/login)
  [ "$loc" = 200 ] || { bad=0; continue; }          # local server down: keep_server.sh handles that
  pub=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL")
  if [ "$pub" = 200 ]; then bad=0; continue; fi
  bad=$((bad+1))
  [ $bad -lt 2 ] && continue                         # one slow check on a shaky line is not enough
  echo "$(date '+%F %T') public=$pub local=$loc -> restarting tunnel ssh" >> $LOG
  pkill -f 'ssh -N .*127.0.0.1:3901:127.0.0.1:3001'
  bad=0
done
