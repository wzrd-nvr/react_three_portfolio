# Strategy

The owner writes this file. `run.sh` appends it after `procedure.md` in the system prompt on every run, and the procedure decides how orders are placed.

Until the owner replaces it, the strategy is: make no orders. Return `status: "ok"` with an empty `actions` list and set `no_trade_reason` to "No strategy configured yet."

<!--
Sections to fill in:

## Universe
Which symbols the agent may consider. Keep this in step with control/config.allowed_symbols.

## Entry rules
When to buy, and how much, in dollars. Stay under max_order_usd.

## Exit rules
When to sell a position.

## Sizing and cash
How much cash to keep, and how many positions to hold at most.

## When to do nothing
Conditions under which the run should make no orders.
-->
