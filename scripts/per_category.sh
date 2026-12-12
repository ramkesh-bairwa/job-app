#!/bin/zsh
# Apply until EACH category has GOAL applications today: naukri, linkedin (India), remote abroad (LinkedIn intl),
# direct (company career sites, incl. "top"). Hidden Chrome only (--headless); one Chrome at a time for the Mac's RAM.
# Rounds repeat (20 min rest) until all four reach GOAL or 6 rounds in a row add nothing.
# LinkedIn without a saved login: round 1 waits 15 min for a login on the job-app Browser page; later rounds skip it.
# Usage: per_category.sh [GOAL]
cd "${0:A:h}/../.." || exit 1
GOAL=${1:-100}
CFG=Job_Documents/06_Bot_Data/config_jaipur.yaml
CSV=Job_Documents/06_Bot_Data/applications_log.csv
stopped=0
trap 'stopped=1; [ -n "$child" ] && kill -TERM $child 2>/dev/null' TERM INT

counts() {  # "naukri linkedin remote direct total" applied today
  .venv/bin/python - "$CSV" <<'PY'
import csv, sys, datetime
t = datetime.date.today().isoformat()
c = dict(naukri=0, linkedin=0, remote=0, direct=0, email=0)
for r in csv.DictReader(open(sys.argv[1])):
    if r["status"] != "applied" or not r["timestamp"].startswith(t):
        continue
    p, reg = r["platform"], r["region"]
    if p == "naukri": c["naukri"] += 1
    elif p in ("linkedin", "product") and not reg: c["linkedin"] += 1
    elif p == "linkedin": c["remote"] += 1
    elif p == "direct": c["direct"] += 1
    elif p == "email": c["email"] += 1
print(c["naukri"], c["linkedin"], c["remote"], c["direct"], c["email"], sum(c.values()))
PY
}

dry=0; round=0
while [ $stopped = 0 ]; do
  round=$((round+1))
  read n l r d e before <<< "$(counts)"
  echo "[$(date +%T)] ===== ROUND $round  today: naukri $n | linkedin $l | remote $r | direct $d | email $e  (goal $GOAL each) ====="
  steps=()
  [ $e -lt $GOAL ] && steps+=(email)          # 11-Dec: email to HR first (no browser at all), 100/day
  # 11-Dec: Naukri refuses headless Chrome and needs a real window, and Ramkesh does not want ANY Chrome window.
  # So Naukri runs only when asked for explicitly: WITH_NAUKRI=1.
  [ "$WITH_NAUKRI" = 1 ] && [ $n -lt $GOAL ] && steps+=(naukri)
  if [ -s chrome_profiles/linkedin_login_cookies.json ] || [ $round = 1 ]; then
    [ $l -lt $GOAL ] && steps+=(linkedin)
    [ $r -lt $GOAL ] && steps+=(intl)
  fi
  [ $d -lt $GOAL ] && steps+=(direct top)
  [ ${#steps} = 0 ] && break
  for p in $steps; do
    [ $stopped = 1 ] && break
    echo "[$(date +%T)] ===== STEP: $p ====="
    .venv/bin/python -u job_bot.py --config $CFG --platform $p --headless &
    child=$!; wait $child; child=""
    sleep 5
  done
  read n l r d e after <<< "$(counts)"
  echo "[$(date +%T)] round $round done: +$((after-before)) | naukri $n | linkedin $l | remote $r | direct $d | email $e"
  if [ $after -eq $before ]; then dry=$((dry+1)); else dry=0; fi
  [ $dry -ge 6 ] && { echo "[$(date +%T)] 6 rounds with nothing new - stopping."; break; }
  [ $stopped = 0 ] && sleep $(( dry > 0 ? 3600 : 1200 ))
done
read n l r d e t <<< "$(counts)"
echo "[$(date +%T)] ===== DONE: naukri $n | linkedin $l | remote $r | direct $d | email $e ====="
