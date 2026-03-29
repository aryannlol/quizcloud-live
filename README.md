# QuizCloud Live

Real-time quiz application with separate host and player experiences.

## Tech Stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Python + Flask
- Storage:
  - In-memory room/session state
  - Persistent quiz history in `data/results.json`

## Run Locally

1. Open terminal in project folder.
2. Start server:
   - `python app.py`
3. Open host page:
   - `http://127.0.0.1:5000`
4. Player page:
   - `http://127.0.0.1:5000/join`

## Production Run Command

- App supports `PORT` environment variable.
- For production servers (Linux):
  - `gunicorn app:app --bind 0.0.0.0:${PORT:-5000}`

## Main Features

- Host creates room with custom questions or quick subject packs
- Dedicated player join flow (`/join`) with room link support
- QR join support:
  - Host shows room QR
  - Player can scan QR directly from player page
- Independent player progression (no global lockstep)
- Live host dashboard:
  - waiting room
  - per-player progress
  - leaderboard
- Host-controlled quiz ending
- Final results screen with podium + leaderboard
- Excel export (`.xls`) of final results from host results screen

## Demo Flow

1. Host opens `/`, creates room, and shares join link/QR.
2. Players open `/join`, enter name, and join.
3. Host clicks **Start Quiz**.
4. Players answer at their own pace.
5. Host monitors progress and ends quiz when ready.
6. Host downloads Excel results.

## Project Structure

- `app.py`: Flask API + room/game logic
- `index.html`: host UI
- `host.js`: host-side behavior (create/start/end/share/results/export)
- `player.html`: player UI
- `player.js`: player-side join/quiz flow + QR scanning
- `styles.css`: shared styles for host/player
- `data/questions.json`: base question bank
- `data/results.json`: persisted finished room results

## Notes

- No SQL setup required.
- Works on laptop and phone on same network using laptop IP:
  - `http://<laptop-ip>:5000`

## CI/CD (GitHub Actions)

This repo now includes:

- CI workflow: `.github/workflows/ci.yml`
  - Runs on every push/PR
  - Installs dependencies
  - Compiles `app.py`
  - Runs API smoke tests (`/`, `/join`, `/api/health`)

- Deploy workflow: `.github/workflows/deploy-ec2.yml`
  - Runs on push to `main` (and manual trigger)
  - SSH into EC2
  - Pull latest code
  - Install Python dependencies
  - Restart `quizcloud` systemd service

- Container CI workflow: `.github/workflows/container-ci.yml`
  - Builds Docker image on every push/PR
  - Starts container in CI
  - Verifies `/api/health` endpoint from the running container

## DevOps Concept Demo (Quick)

If you need to present one DevOps concept quickly, show **containerization + automated validation**:

1. Build image:
   - `docker build -t quizcloud:local .`
2. Run container:
   - `docker run --rm -p 5000:5000 -e PORT=5000 quizcloud:local`
3. Verify health:
   - Open `http://127.0.0.1:5000/api/health`

This demonstrates:
- Immutable packaging with `Dockerfile`
- Environment-based runtime config (`PORT`)
- Automated container smoke tests in GitHub Actions

## Live Showcase (Show, Not Tell)

Run this one command in PowerShell:

- `powershell -ExecutionPolicy Bypass -File .\demo-devops.ps1`

What it shows live:
- CI-style compile check
- CI-style API smoke tests
- Docker image build
- Container startup + real health check (`/api/health`)
- Clear PASS/FAIL output for presentation

## GitHub + Netlify Deployment (Frontend)

This project has a Python backend, so Netlify is used for the frontend pages while API requests are proxied to your backend.

1. Update backend proxy in [netlify.toml](netlify.toml):
   - Replace `https://REPLACE_WITH_BACKEND_DOMAIN` with your live backend domain (EC2/public DNS).
2. Push code to GitHub.
3. In Netlify:
   - New site from Git
   - Select this repository
   - Build command: *(leave empty)*
   - Publish directory: `.`

Netlify config already includes:
- `/join` -> `/player.html`
- `/api/*` -> your backend `/api/*`

### Quick Git Commands (if repo is not initialized yet)

- `git init`
- `git add .`
- `git commit -m "Add DevOps CI, container CI, architecture updates, and Netlify config"`
- `git branch -M main`
- `git remote add origin <your-github-repo-url>`
- `git push -u origin main`

### Required GitHub Secrets for EC2 deploy

- `EC2_HOST`
- `EC2_USER`
- `EC2_SSH_KEY`
- `EC2_APP_DIR`

If these secrets are not set, deploy job is skipped safely.

### EC2 service setup (one-time)

Use the example service file at `deploy/quizcloud.service.example` and adjust paths/user.

Typical setup:

1. Copy service file to `/etc/systemd/system/quizcloud.service`
2. Run:
   - `sudo systemctl daemon-reload`
   - `sudo systemctl enable quizcloud`
   - `sudo systemctl start quizcloud`
