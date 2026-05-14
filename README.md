# ContextIQ — AI Product Quality Dashboard

LLM-as-judge eval + context engineering experiments for AI product teams.

Built by [Shivangi Saxena](https://shivangi-saxena.vercel.app)

## Features

- **Eval Lab** — Score any AI output across Task Completion, Factuality, Relevance, Tone using LLM-as-judge. Get SHIP / ITERATE / REDESIGN verdict.
- **Context Experiment** — Run the same query across No Context, Smart RAG, and Full Stuffing. See why context quality beats context size.
- **History** — Session log of all runs.

## Deploy in 3 steps

### 1. Clone and push to GitHub
```bash
git init
git add .
git commit -m "initial commit"
gh repo create contextiq --public --push
```

### 2. Deploy to Vercel
Go to [vercel.com/new](https://vercel.com/new) → Import your GitHub repo → Deploy.

### 3. Add your Anthropic API key
In Vercel dashboard → Project → Settings → Environment Variables:
```
ANTHROPIC_API_KEY = your_key_here
```
Redeploy after adding the key.

## Local development
```bash
cp .env.local.example .env.local
# Add your ANTHROPIC_API_KEY to .env.local
npm install
npm run dev
```
