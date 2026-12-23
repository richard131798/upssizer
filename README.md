# UPSSizer

Calculate exact UPS VA capacity, real Watts headroom, Peukert battery runtime minutes, and Active-PFC Pure Sine Wave requirements locally in your browser.

**Live Web App:** [https://upssizer.com/](https://upssizer.com/)

## Key Highlights
- **Free & Browser-First**: Runs directly in the browser with zero signup required.
- **Fast Edge Delivery**: Built with Astro static generation and Cloudflare Workers.
- **Read-Only MCP Server**: Exposes a public Streamable HTTP Model Context Protocol endpoint at `https://upssizer.com/mcp` (server card: `https://upssizer.com/mcp/server-card`).
- **Multilingual Coverage**: Includes localized routes (`/ja/`, `/de/`, `/fr/`).

## Local Development
```bash
npm install
npm run dev
npm run build
```

## Configuration
Copy `wrangler.toml` / `wrangler.jsonc` placeholders (`YOUR_CLOUDFLARE_ACCOUNT_ID`, `YOUR_D1_DATABASE_ID`) to your own Cloudflare account before deploying.

---
Website: https://upssizer.com/
