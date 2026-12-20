---
name: freight-train
description: Read current public Polymarket Bitcoin five-minute Up and Down quotes and compare top-of-book execution costs. Use for price, spread and liquidity checks. Never use for trading or wallet operations.
---

Run `node scripts/book.mjs` from this skill directory with Node 24 or newer and internet access. No installation, account or API credentials are needed.

Report the UTC window and observation time, best bid and ask, visible shares at the ask, spread and estimated single-share break-even per side. The estimate assumes one share at best ask and a hypothetical 0.1% Builder fee. Minimum order size and available depth can prevent a fill. A cheaper quote does not predict the outcome.

If status is unavailable, report the missing snapshot. Never infer a price from another market. Do not submit orders or request wallet access.
