import os

import pytest

from lib import store

# Without this, gRPC in the test process writes fork warnings into captured subprocess stderr.
os.environ["GRPC_ENABLE_FORK_SUPPORT"] = "false"


@pytest.fixture
def emulator_db():
    host = os.environ.get("FIRESTORE_EMULATOR_HOST", "")
    if not host.startswith(("127.0.0.1:", "localhost:")):
        if os.environ.get("CI"):
            pytest.fail("CI must run these tests under the Firestore emulator")
        pytest.skip("needs the Firestore emulator")
    db = store.client()
    for name in ("control", "order_counts", "mcp_logs"):
        for document in db.collection(name).list_documents():
            document.delete()
    return db
