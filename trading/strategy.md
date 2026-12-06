# Strategy v1: core + satellite (test run)

The goal of this version is to exercise the pipeline, not to maximise returns.

## Universe
VOO, QQQ, AAPL, MSFT, NVDA, AMZN, GOOGL, META, BRK.B, JPM.
Only trade a symbol whose `get_equity_tradability` result allows fractional trading this run.

## Data to gather each run
Call `get_equity_technical_indicators` three times, each with all 10 symbols, `interval: "day"`, `output: "latest"` and a `start_time` about 120 calendar days ago:
- `type: "sma"`, `period: 50` for the 50-day simple moving average;
- `type: "rsi"`, `period: 14` for the 14-day RSI;
- `type: "roc"`, `period: 20` for the 20-day return, in percent.

Use these values as given. Do not recalculate them. Use the run's quote (last trade price) as the latest close.
If a symbol is missing from any of the three results, or a value is null, do not trade it.

## Order types
- Buys, including a VOO rebalance buy: dollar-based market orders, `type: "market"`, `dollar_amount`, `time_in_force: "gfd"`.
- Every sell is by share count: `type: "market"`, `quantity`, `time_in_force: "gfd"`. The guard denies dollar-based sells.
  - Satellite exits: `quantity` is the full quantity from `get_equity_positions`.
  - A VOO rebalance sell: `quantity` is the dollar gap divided by the last trade price, rounded down to 6 decimal places.
- Never place more than one order per symbol per run.

## Priority within a run
Exits first, then the core rebalance, then at most one entry.

## Satellite exit
Sell a satellite position in full when any is true:
- the latest close is below its 50-day simple moving average;
- it is down 8% or more from its average cost (`average_buy_price` against the latest close);
- its filled buy in `get_equity_orders` is more than 20 trading days old.

## Core: VOO at 60% of equity
If VOO is below 50% or above 70% of total equity, place one order toward 60%, sized at the smaller of the gap and $3.00. The guard denies any buy over $3.00, so close a larger gap over later runs.

## Satellite entry (at most one per run)
A symbol other than VOO qualifies only if all are true:
- the latest close is above its 50-day simple moving average;
- its 20-day return is in the top 3 of the universe, excluding VOO;
- its 14-day RSI is below 70;
- you do not already hold it.

Hold at most 2 satellite positions. Buy $2.00 to $3.00 of the best-ranked qualifying symbol. If none qualify, or any value is missing or uncertain, do not buy.

## Sizing and cash
- Keep at least $1.00 in cash after all orders in a run.
- No satellite position above 25% of equity.

## When to do nothing
- Any required data is missing or a value is uncertain.
- The only possible order would be under $1.00.

## Rationale
The rationale has a 500-character limit. For each order, give the symbol, the rule that triggered it and its values in short form, for example `BUY NVDA $2.50: close 182.4 > SMA50 175.1, ROC20 +6.2% (rank 1), RSI14 58`. With no order, name the closest candidate and the rule it failed.
