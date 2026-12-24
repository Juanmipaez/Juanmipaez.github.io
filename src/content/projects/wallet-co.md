---
title: wallet_co
summary: A finance app that models your real bank products, so balances match without bank sync.
status: building
stack: [TypeScript, Next.js, PostgreSQL]
role: Personal project, from the product spec to the deployment.
repo: https://github.com/Juanmipaez/wallet_co
demo: https://wallet-co.vercel.app
demoKind: app
featured: true
order: 2
---

## What it is

Most budgeting apps treat every account as a plain number. wallet_co models what each product does: a savings pocket earns interest every night, a credit card purchase in 12 installments builds up interest before the statement closes, and a Colombian account pays the 4×1000 tax on its outflows.

From time to time you type in the real balance from your bank. The app shows the difference, and the math behind every automatic transaction.

It's a web app built mainly for the iPhone home screen, with accounts in several currencies, budgets, and a "safe to spend today" number.

<figure>
<div class="shots">
<img src="/projects/wallet-co/home.png" width="500" height="1083" loading="lazy" alt="Home: net worth, safe to spend today and this month's budget" />
<img src="/projects/wallet-co/quick-add.png" width="500" height="1083" loading="lazy" alt="Quick-add: an expense on the Visa card, with a number pad and categories" />
<img src="/projects/wallet-co/card.png" width="500" height="1083" loading="lazy" alt="Credit card: last statement, interest so far and a purchase in 12 installments" />
<img src="/projects/wallet-co/budget.png" width="500" height="1083" loading="lazy" alt="Budget: safe to spend, money left to assign and a card payment marked as covered" />
</div>
<figcaption>Home, quick-add, credit card and budget, with made-up data. The interface is in Spanish.</figcaption>
</figure>

## How it works

- **Balances are never stored.** They are always computed from the ledger of transactions, and amounts are integers in the smallest unit of each currency, so there are no rounding surprises.
- **Nightly jobs** load exchange rates and post interest. They can run twice without duplicating anything, and they catch up on missed days.
- **Each user only sees their own data.** PostgreSQL enforces it with row-level security, and the app never asks for bank credentials.
- **Tested and deployed automatically.** More than 700 unit tests, plus database and end-to-end tests. Database migrations reach production on merge.

The reasons behind each choice are written down as [architecture decision records](https://github.com/Juanmipaez/wallet_co/tree/main/docs/adr).

## Status

The ledger, the interest and card engines, and the budget are done. Now I'm working on the final polish: languages, bank presets, a privacy page and account deletion.

## How to run

You need Node.js 24, pnpm, Docker and the Supabase CLI.

```sh
git clone https://github.com/Juanmipaez/wallet_co
cd wallet_co
pnpm install
supabase start              # prints the local URL and keys
cp .env.example .env.local  # paste them here
pnpm dev                    # http://localhost:3000
```
