# Life XP

Turn your real life into an RPG. Log what you completed, earn XP, build category stats, maintain a streak, and level up.

## What is included

- Premium responsive dashboard
- Daily progress composer
- Fully functional local XP engine
- Optional OpenAI analysis through a secure serverless route
- XP levels, skill categories, streaks, seven-day chart, history, deletion, and reset
- LocalStorage persistence
- Vercel-ready deployment
- No API key exposed in browser code

## Run without OpenAI

Open `index.html` directly, or serve the folder with any static server. The local scoring engine works immediately.

For example:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Run with OpenAI locally

1. Install Node.js 20 or newer.
2. Install dependencies:

```bash
npm install
```

3. Copy `.env.example` to `.env.local` and add your OpenAI API key:

```bash
cp .env.example .env.local
```

4. Run:

```bash
npm run dev
```

5. Open the URL shown by Vercel CLI.
6. Open Life XP settings and enable **Use OpenAI analysis**.

## Push to GitHub

```bash
git init
git add .
git commit -m "Launch Life XP MVP"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/life-xp.git
git push -u origin main
```

Do not commit `.env` or `.env.local`.

## Deploy on Vercel

1. Import the GitHub repository into Vercel.
2. In **Project Settings → Environment Variables**, add:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL` (optional; defaults to `gpt-5`)
3. Deploy.
4. Open the app settings and enable OpenAI analysis.

## GitHub Pages limitation

GitHub Pages can host the frontend and the local XP engine, but it cannot safely store an OpenAI API key or execute `/api/analyze`. Use Vercel for the complete AI version, or host the API separately and update the fetch endpoint in `app.js`.

## Architecture

```text
Browser UI
  ├─ LocalStorage progress data
  ├─ Local scoring fallback
  └─ POST /api/analyze
         └─ OpenAI Responses API
```

## Security

The OpenAI key exists only as a server-side environment variable. Never paste it into `index.html`, `app.js`, a GitHub commit, or browser storage.

## License

Use and modify this project for your own products.
