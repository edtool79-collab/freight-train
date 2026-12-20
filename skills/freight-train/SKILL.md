---
name: freight-train
description: Read current public Polymarket Bitcoin five-minute Up and Down quotes and compare top-of-book execution costs. Use for price, spread and liquidity checks. Never use for trading or wallet operations.
---

Run `node scripts/agent-cli.mjs 10` from this skill directory with Node 24.18 or newer. Replace 10 with the requested whole share count (1–200). Only supply a second argument if the user gives an Up probability between 0 and 1. For recent outcomes use `node scripts/agent-cli.mjs --history 6`. No installation, account or API credentials are needed.

Report the UTC window, time, executable depth estimate, current Builder basis points, venue fees and break-even per side. Depth is displayed liquidity, not past trades. If status is wait, report the reason and skip links. If status is review, check expiresAt in Unix milliseconds. Only share reviewUrl for a human to recheck prices in the same window. Re-query expired data. Never infer a direction or user probability from the book.

If status is unavailable, report the missing snapshot. Never infer a price from another market. Do not submit orders or request wallet access.
