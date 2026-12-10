#!/bin/zsh
# Keep applying, round after round, until TARGET applications are logged today (counting from midnight
# of the day it started), or until nothing new turns up for 6 rounds in a row.
# One step at a time = one Chrome at a time (Mac RAM). Run under `caffeinate -i -s` so the Mac stays awake.
# Usage: until_target.sh [TARGET] [PID_TO_WAIT_FOR]
cd "${0:A:h}/../.." || exit 1
TARGET=${1:-200}
WAIT_PID=$2
CFG=Job_Documents/06_Bot_Data/config_jaipur.yaml
CSV=Job_Documents/06_Bot_Data/applications_log.csv
DAY=$(date +%F)
stopped=0
trap 'stopped=1; [ -n "$child" ] && kill -TERM $child 2>/dev/null' TERM INT

count() {  # applications logged since the start day began (keeps counting past midnight)
  .venv/bin/python -c "import csv,sys; print(sum(1 for r in csv.DictReader(open('$CSV')) if r['status']=='applied' and r['timestamp'][:10]>='$DAY'))"
}

if [ -n "$WAIT_PID" ]; then
  echo "[$(date +%T)] waiting for the current run (pid $WAIT_PID) to finish..."
  while kill -0 $WAIT_PID 2>/dev/null; do sleep 30; done
fi

dry=0; round=0
while [ $stopped = 0 ]; do
  round=$((round+1)); before=$(count)
  echo "[$(date +%T)] ===== ROUND $round: $before/$TARGET applied since $DAY ====="
  [ $before -ge $TARGET ] && break
  steps=(naukri naukri_site direct top email)
  # LinkedIn only once its login is saved (from the job-app Browser page); otherwise it just waits 15 min.
  [ -s chrome_profiles/linkedin_login_cookies.json ] && steps=(naukri linkedin intl product naukri_site direct top email)
  for p in $steps; do
    [ $stopped = 1 ] && break
    [ $(count) -ge $TARGET ] && break
    echo "[$(date +%T)] ===== STEP: $p ====="
    .venv/bin/python -u job_bot.py --config $CFG --platform $p --headless &
    child=$!; wait $child; child=""
    sleep 5
  done
  after=$(count)
  echo "[$(date +%T)] round $round done: +$((after-before)) (total $after/$TARGET)"
  [ $after -ge $TARGET ] && break
  if [ $after -eq $before ]; then dry=$((dry+1)); else dry=0; fi
  [ $dry -ge 6 ] && { echo "[$(date +%T)] 6 rounds with nothing new - stopping."; break; }
  # rest between rounds: new jobs get posted, and daily limits (Naukri) reset after midnight
  [ $stopped = 0 ] && sleep $(( dry > 0 ? 3600 : 1200 ))
done
echo "[$(date +%T)] ===== TARGET RUN DONE: $(count)/$TARGET ====="
