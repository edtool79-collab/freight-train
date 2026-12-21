# Freight Train · BTC 5m
[עברית](README.he.md)

[Open the mobile terminal](https://edtool79-collab.github.io/freight-train/terminal/) · [Download](https://github.com/edtool79-collab/freight-train/releases/latest)

Select **Check location & Builder fees** to compare the current Taker rate with the 0.1% simulation for one minute. Rotate the 3D depth chart to inspect visible shares at each ask. Heights use a square-root scale. This check contacts Polymarket and detects a browser wallet without asking for an address. Share quotes includes the public asks, timestamp and link. Export the browser journal before closing the tab.

The execution rehearsal uses simulated signatures and responses. Live submission is disabled. The rehearsal can retain pending IDs with an injected store. It has not been verified against real settlements. The optional browser wallet button reads the connected account and Polygon network only. The hosted terminal has no order transport.

Local 5-minute market analysis bot and paper terminal for Polymarket Bitcoin Up or Down. Check both order books, compare fee-adjusted break-even prices and replay simulated fills. No wallet signing, automated orders or real Builder revenue.

![Freight Train](docs/terminal.png)

## Run
Use Node 24.18 or later. Run `npm test` then `npm start`. Open http://127.0.0.1:48731 and select English or Hebrew. No packages required. The CLI stores its local state in .freight-train under the launch directory. Clone the repository to generate historical reports. The ledger stays in .local and is shared by local tabs.

The blue comparison shows lower fees plus depth cost. Green in scenario mode depends on your own probability. The optional DeepSeek V4.1 Flash commentary uses the local signed-in Ollama gateway. When enabled (off by default), public top-of-book values and time remaining go to Ollama Cloud about every 20 seconds while the desk is visible. Click the model to pause. No prediction or trade control. Public address lookup sends the supplied address to Polymarket.

Coinbase is indicative. Wait for Polymarket resolution. Simulated purchases require a fresh full fill after at least 850 ms, within the approved total. Venue fee per level is shares × rate × price × (1 − price), plus a hypothetical 0.1% Builder charge on notional. Limits are 200 shares, 100 pUSD per order and a 100 pUSD daily risk budget. A position can lose its entire cost.

## Agent skill
Hosted MCP over Streamable HTTP is available at `https://freight-train-btc.hirepulse-commerce-sandbox.workers.dev/mcp`. This read-only endpoint records aggregate counts by day and tool outcome. Browser analytics are optional. No account is needed.
[Agent guide](https://edtool79-collab.github.io/freight-train/agents.html) · Run `node agent-cli.mjs --mcp` for local stdio or `node agent-cli.mjs 10` for a JSON estimate. The browser shows recent official outcomes and Coinbase reference prices. Displayed depth is not trading volume.
[Freight Train](skills/freight-train/SKILL.md) reads the public book without a wallet or local server. From a clone, run `node skills/freight-train/scripts/book.mjs` for JSON.

## Backtest
Run `node download.mjs`, `node resolve.mjs`, then `node backtest.mjs`. Allow 1.5 GB of disk space. Reload Backtest. [Public snapshots](https://github.com/gensx-x1/polymarket-btc-eth-updown-data) stay local. Gamma supplies outcomes and historical fees.

![Historical simulation](docs/lab.png)

6–18 Aug 2026 UTC. At second 240 compare execution cost or select the higher ask. Require both books for 10 shares. Accept only the first snapshot after the delay, within 2.2 seconds of the target, at no higher total. Hold until resolution. No queue, full depth or true settlement delays. Default ignores the daily cap. Limited mode assumes instant settlement. Last 30% is chronological, not independent validation. Neither DeepSeek forecasts nor a private strategy were tested. No live execution, eligibility or wallet integration has been verified.

## Manual order rehearsal / בדיקת מסלול הזמנה ידני

Live execution is disabled. The signature test cannot submit a trade. The manual adapter supports existing Polygon wallets with a previously established API session. It refuses key creation and wallet deployment. The local lock covers one browser profile only. A submitted or uncertain order blocks further orders pending reconciliation. This is unsuitable for production until settlement, cross-device limits and actual attribution are verified.

הביצוע הכספי כבוי. בדיקת החתימה אינה שולחת פקודה. המסלול מיועד לארנק קיים בלבד. נעילה בדפדפן יחיד אינה מגבלה חוצת מכשירים. הזמנה שנשלחה או שמצבה לא ברור חוסמת הזמנות נוספות. נדרש עדיין אימות סליקה, מגבלות בין מכשירים ושיוך בפועל.

Run from the repository root with Chrome installed. The rehearsal reads public market metadata and intercepts all browser traffic. It uses a temporary signer and a simulated exchange.

הפעלה משורש המאגר עם Chrome מותקן. הבדיקה קוראת מידע שוק פומבי, מבודדת את הדפדפן ומשתמשת בארנק זמני ובבורסה מדומה.

~~~sh
npm install --prefix .local/latest --ignore-scripts @polymarket/client@0.24.0 viem@2.58.14 esbuild@0.28.2 playwright-core@1.66.1
node sdk-rehearsal.mjs
node bundle-manual.mjs
node build-web.mjs
~~~
