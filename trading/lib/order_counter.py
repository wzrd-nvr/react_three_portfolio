from datetime import datetime
from zoneinfo import ZoneInfo

FIRESTORE_TIMEOUT_SECONDS = 5
MAX_TRANSACTION_ATTEMPTS = 3
EASTERN = ZoneInfo("America/New_York")


def et_date(now: datetime) -> str:
    return now.astimezone(EASTERN).date().isoformat()


def stored_count(snapshot) -> int:
    if not snapshot.exists:
        return 0
    count = snapshot.to_dict()["count"]
    if isinstance(count, bool) or not isinstance(count, int) or count < 0:
        raise ValueError("stored order count is invalid")
    return count


def reserve(db, et_date: str, max_orders: int) -> bool:
    """Take one of the day's order slots, returning False when none are left."""
    from google.cloud import firestore

    document = db.collection("order_counts").document(et_date)

    @firestore.transactional
    def take_slot(transaction) -> bool:
        snapshot = document.get(transaction=transaction, retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS)
        count = stored_count(snapshot)
        if count >= max_orders:
            return False
        transaction.set(document, {"count": count + 1, "updated_at": firestore.SERVER_TIMESTAMP})
        return True

    return take_slot(db.transaction(max_attempts=MAX_TRANSACTION_ATTEMPTS))
