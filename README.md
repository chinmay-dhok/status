# chinmaydhok.com Ecosystem Status

Zero-cost (₹0.00/mo), strict-CSP public status dashboard monitoring all **8 production endpoints** across Cloudflare Pages, Workers, and GCP Cloud Run.

## Monitored Endpoints
- `https://chinmaydhok.com/`
- `https://hub.chinmaydhok.com/api/health`
- `https://learning.chinmaydhok.com/`
- `https://analytics.chinmaydhok.com/health`
- `https://mcp.chinmaydhok.com/health`
- `https://bootcamp.chinmaydhok.com/`
- `https://cost-monitor-collector-saijouud3q-uc.a.run.app/health`
- `https://ambient-macro-engine-x7zw5hxsga-el.a.run.app/health`

## Custom Domain (`status.chinmaydhok.com`)
To serve on `https://status.chinmaydhok.com`:
1. Add a Cloudflare DNS `CNAME` record: `status` → `chinmay-dhok.github.io` (DNS only / grey cloud until GitHub Pages TLS issues).
2. Add `status.chinmaydhok.com` under **Settings → Pages → Custom domain** and enable **Enforce HTTPS**.

## License
MIT — see [LICENSE](./LICENSE).
