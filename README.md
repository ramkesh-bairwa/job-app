# Job App

This is the web panel for job_bot. It runs on the Mac that has the bot and its Chrome logins.

## Pages

| Page | What it shows |
|---|---|
| Dashboard | Today's count, total applied, companies, failed, and jobs that must be applied on the company's own site. Also a chart of daily applications for the last 30 days and a table per platform. |
| ▶ Apply now | One button per platform to start or stop the bot, with the live log. |
| Applications | Every application, with filters for platform, status, date and search. Failed ones link to their screenshot. |
| Companies | Every company applied to: which platforms, which roles, and when. |
| Emails | Job-related mails from the Gmail inbox (interview, rejection, recruiter) and the resume emails the bot sent. |
| Resources | The resume, interview-prep PDFs and all Excel sheets. |

Data comes from `../Job_Documents/06_Bot_Data/applications_log.csv`, so nothing is copied.

## Start it

```bash
cd job-app
npm install        # first time only
npm run build      # after code changes
npm start          # http://localhost:3001
```

The password is `APP_PASSWORD` in `job-app/.env.local`. The inbox page uses the Gmail app password from `JOB_BOT_EMAIL_PASSWORD`, which is in `~/.zshrc`.

## Open it from anywhere (phone or another laptop)

The bot must run on this Mac, because the LinkedIn and Naukri logins and Chrome profiles live here, and Naukri blocks cloud servers. To open the panel from outside, run a tunnel on the Mac:

```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:3001
```

Live at **https://job-app.glamofashion.com**: nginx on the VPS (187.126.117.103) proxies to a reverse SSH tunnel (`ssh -N -R 127.0.0.1:3901:127.0.0.1:3001 root@187.126.117.103`) from this Mac. HTTPS comes from Let's Encrypt (certbot).

## Safety

- Every page and API needs the password. After 5 wrong tries, logins from that address are blocked for 5 minutes.
- Bots always run with `--headless`, so no Chrome window pops up.
- Two runs can never use the same Chrome profile at once. Naukri, LinkedIn and company sites each have their own profile.
- Naukri runs use `Job_Documents/06_Bot_Data/config_jaipur.yaml`, which searches Jaipur first. Other runs use `config.yaml`, where LinkedIn is capped at 25 a day.
