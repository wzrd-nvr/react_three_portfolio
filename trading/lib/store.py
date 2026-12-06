import json
import os
import re
from collections.abc import Callable
from typing import Any

from lib import fields, session_state

PROJECT_ID = "angelnivar-portfolio"
FIRESTORE_TIMEOUT_SECONDS = 5
WRITE_TOOLS = frozenset({fields.TOOL_PLACE, fields.TOOL_CANCEL})
CONFIG_FIELDS = (
    "enabled",
    "dry_run",
    "max_order_usd",
    "max_orders_per_day",
    "allowed_symbols",
    "agentic_account",
    "starting_equity_usd",
    "daily_cost_cap_usd",
)
MAX_FIRESTORE_DEPTH = 20
RESERVED_FIELD = re.compile(r"^__.*__$")


def client():
    from google.cloud import firestore

    return firestore.Client(project=PROJECT_ID)


def run_id() -> str | None:
    return os.environ.get("RUN_ID") or None


def truncate(value: Any, max_bytes: int) -> tuple[Any, bool]:
    encoded = json.dumps(value, default=str, ensure_ascii=False).encode("utf-8", "replace")
    if len(encoded) <= max_bytes:
        return value, False
    return encoded[:max_bytes].decode("utf-8", "ignore"), True


def _storable(value: Any, depth: int = 0, in_list: bool = False) -> bool:
    if depth > MAX_FIRESTORE_DEPTH:
        return False
    if isinstance(value, dict):
        return all(
            isinstance(key, str) and key and not RESERVED_FIELD.match(key) and _storable(item, depth + 1)
            for key, item in value.items()
        )
    if isinstance(value, (list, tuple)):
        return not in_list and all(_storable(item, depth + 1, in_list=True) for item in value)
    return True


def firestore_safe(value: Any) -> Any:
    """Return value unchanged if Firestore can store it, otherwise its JSON text."""
    return value if _storable(value) else json.dumps(value, default=str, ensure_ascii=False)


def fetch_config(db: Any) -> dict:
    snapshot = db.collection("control").document("config").get(retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS)
    if not snapshot.exists:
        raise ValueError("control/config does not exist")
    stored = snapshot.to_dict()
    return {key: stored[key] for key in CONFIG_FIELDS if key in stored}


def current_config(tool: str, db: Callable[[], Any]) -> dict:
    """Reuse the config for read calls within a run, but never for a call that can trade."""
    run = run_id()
    cache_id = f"config-{run}" if run else None
    if cache_id and tool not in WRITE_TOOLS:
        cached = session_state.load(cache_id)
        if cached:
            return cached
    config = fetch_config(db())
    if cache_id:
        session_state.save(cache_id, config)
    return config
