import os
import sys
import urllib.parse
import urllib.request
from collections.abc import Callable
from typing import Any

NTFY_URL = "https://ntfy.sh/"
TIMEOUT_SECONDS = 10


def send(title: str, message: str, opener: Callable[..., Any] = urllib.request.urlopen) -> bool:
    """Post an ntfy alert. Never raises, because a failed alert must not stop a run."""
    topic = os.environ.get("NTFY_TOPIC")
    if not topic:
        print(f"alert not sent, NTFY_TOPIC is unset: {title}", file=sys.stderr)
        return False
    request = urllib.request.Request(
        NTFY_URL + urllib.parse.quote(topic, safe=""),
        data=message.encode(),
        headers={"Title": title, "Priority": "high"},
        method="POST",
    )
    try:
        with opener(request, timeout=TIMEOUT_SECONDS):
            return True
    except Exception as error:  # noqa: BLE001
        print(f"alert failed: {type(error).__name__}", file=sys.stderr)
        return False
