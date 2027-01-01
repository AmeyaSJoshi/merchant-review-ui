# Merchant review UI

Internal dashboard for investigating a merchant from its website or product address. It shows what the
[merchant-review-mcp](https://github.com/atharvj/merchant-review-mcp) backend found about the website, prices and
customer reviews, with a screenshot behind each finding.

![Report summary](docs/summary.png)

## Start it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
```

```sh
npm run dev
```

Open **http://127.0.0.1:5173**. Press Ctrl-C in the terminal to stop.

It opens in **demo** mode, which needs nothing else.

## Demo and live

Use the **Demo / Live** switch at the top right.

| | Demo | Live |
| --- | --- | --- |
| Data | Recorded reports about a fictional shop | Real investigations by the backend |
| Needs the backend | No | Yes |
| Address | `/demo/...` | `/live/...` |
| How to tell | Yellow bar across the top | No bar |

The two never mix. If a live request fails you see an error, never demo data.

### Turn on live

1. Install the backend once, following [its README](https://github.com/atharvj/merchant-review-mcp#run-locally).
2. In a second terminal, from the backend's folder, run:

   ```sh
   .venv/bin/python -m review_api --fixtures --master --public-web
   ```

3. Leave it running and click **Live** in the dashboard.

Web search is on by default and sends the merchant name, location and product names to an outside search service.
Turn it off under **Advanced settings**.

## Find your way around a report

- **Summary** opens with the main finding, then one tile per specialist. Click a tile for the detail.
- Press **/** or click **Find in report** to search every finding, quote, price, customer account and screenshot.
- Any label such as `web-03-1` opens the screenshot behind that fact.
- A merchant's name comes from its address, such as `gouletpens.com`. The dashboard restores the spaces only when the
  site's own text shows them. If the site could not be read, type the name under **Advanced settings**.
- The three characters show what each specialist is doing. Eyes moving: running. Open: finished. One shut: partial.
  Grey with both shut: waiting, or nothing came back. They never show an opinion of the merchant.

## Problems

| You see | Do this |
| --- | --- |
| "The investigation server is not running" | Start the backend with the command above |
| "URL investigations are turned off on the server" | Restart the backend with `--public-web` |
| "Port 5173 is already in use" | Close the other terminal running the dashboard |
| Page opens but every request is refused | Use `http://127.0.0.1:5173` exactly |

## For developers

React 19, TypeScript, Vite, Tailwind CSS 4, Radix primitives styled in the shadcn/ui manner, Lucide, TanStack Query.

| Command | Purpose |
| --- | --- |
| `npm test` | Unit tests |
| `npm run typecheck` | Types only |
| `npm run build` | Type check and production bundle |

- `src/api/client.ts` defines one `InvestigationApi`. `live.ts` and `demo.ts` implement it. The route picks which.
- `src/api/types.ts` follows the backend's v2 `run.schema.json`.
- `src/lib/labels.ts` turns backend codes into words. An unlisted code is still shown, in readable form.
- `src/report/` holds the report sections and evidence viewer.
- `vite.config.ts` has the same-origin proxy from the backend's `docs/frontend.md`. It forwards only
  `/v2/investigations` and refuses other origins. It is for development on one computer. A deployment needs its own
  authenticated server in front of the backend.

Rules the interface keeps:

- Unavailable values are labelled as unknown, never shown as zero. There are no scores or approvals.
- "Completed" is not green, because it means the check finished, not that the merchant is fine.
- Each screenshot's SHA-256 is checked against the report before it is displayed.
- Page text is rendered as plain text only, and only `https` links are clickable.

`public/demo-data` is copied unchanged from the backend's `examples/investigation` (commit `7a6f91c`). Starting a demo
replays a recorded run under a new ID with simulated timing. Never commit live reports or screenshots.
