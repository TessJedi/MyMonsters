# My Monsters (MCP App)
\n> Reproduction of `MeetTheMonsters`, created as a learning exercise using the `create-mcp-app` skill.

A small MCP App that lets users browse monsters, view detailed stats, and render a collectible monster card UI.

## 🌍 Live deployment

This server is deployed publicly on [Render](https://render.com) as a Web Service.

- **MCP endpoint:** `https://mymonsters.onrender.com/mcp`

Connect to it from any MCP host - for example with Claude Code:

```bash
claude mcp add --transport http my-monsters https://mymonsters.onrender.com/mcp
```

> Hosted on Render's free tier: the service sleeps after ~15 min of inactivity, so the first request may take ~30–60 s to wake it up.

### Redeploying

Render auto-deploys on every push to `main`:

```bash
git add . && git commit -m "your message" && git push
```

## Provided tools

- `get-monsters` (App Tool + UI)
  - Returns monster names/IDs and loads the gallery view (`mcp-app.html`).
- `get-monster-stats` (App-only tool)
  - Returns detailed stats + image for one monster (used by the gallery UI).
- `show-monster-card` (App Tool + UI)
  - Returns one monster’s data and renders the card view (`monster-card.html`).
- `get-monster-bio` (standard MCP tool)
  - Returns only the biography text for one monster.

## Provided UI resources

- `ui://meet-the-monsters/mcp-app.html`
- `ui://meet-the-monsters/monster-card.html`

## Quick setup

```bash
npm install
npm run dev
```

## Server endpoint / port

- MCP HTTP endpoint: `http://localhost:3001/mcp`
- Default port: `3001` (override with `PORT`, e.g. `PORT=4000 npm run dev`)

