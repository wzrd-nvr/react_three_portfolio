import shutil
import stat
import subprocess
from pathlib import Path

import pytest

TRADING = Path(__file__).resolve().parents[1]


def executable(path: Path, body: str) -> None:
    path.write_text(f"#!/bin/sh\n{body}\n")
    path.chmod(path.stat().st_mode | stat.S_IXUSR)


@pytest.fixture
def sandbox(tmp_path):
    root = tmp_path / "trading"
    (root / ".venv" / "bin").mkdir(parents=True)
    for name in ("run.sh", "procedure.md", "strategy.md", "result.schema.json"):
        shutil.copy(TRADING / name, root / name)
    calls = tmp_path / "calls.log"
    executable(
        root / ".venv" / "bin" / "python",
        f'echo "python $*" >> {calls}\n'
        'case "$*" in *lib.preflight*) exit "${PREFLIGHT_EXIT:-0}";; *lib.postflight*) exit "${POSTFLIGHT_EXIT:-0}";; esac',
    )
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    executable(bin_dir / "claude", f'echo "claude" >> {calls}\necho "{{}}"')
    executable(bin_dir / "curl", f'echo "curl $*" >> {calls}')
    return root, calls, bin_dir


def run_script(sandbox, **env):
    root, calls, bin_dir = sandbox
    environment = {
        "PATH": f"{bin_dir}:/usr/bin:/bin",
        "HOME": str(root),
        "NTFY_TOPIC": "topic",
        **env,
    }
    result = subprocess.run(["bash", str(root / "run.sh")], env=environment, capture_output=True, text=True, check=False)
    log = calls.read_text().splitlines() if calls.exists() else []
    return result.returncode, log


def test_a_normal_run_calls_claude_then_postflight(sandbox):
    code, log = run_script(sandbox)
    assert code == 0
    assert [line.split()[0] if line == "claude" else line.split()[2] for line in log] == [
        "lib.preflight", "claude", "lib.postflight",
    ]  # fmt: skip
    assert not any(line.startswith("curl") for line in log)


def test_a_deliberate_skip_exits_0_without_claude_or_alert(sandbox):
    code, log = run_script(sandbox, PREFLIGHT_EXIT="3")
    assert code == 0
    assert len(log) == 1


@pytest.mark.parametrize("exit_code", ["1", "2"])
def test_a_preflight_failure_alerts_and_fails(sandbox, exit_code):
    code, log = run_script(sandbox, PREFLIGHT_EXIT=exit_code)
    assert code == int(exit_code)
    assert "claude" not in log
    assert any(line.startswith("curl") and "preflight exited" in line for line in log)


def test_a_postflight_failure_alerts_and_fails(sandbox):
    code, log = run_script(sandbox, POSTFLIGHT_EXIT="1")
    assert code == 1
    assert any(line.startswith("curl") and "postflight exited" in line for line in log)


def test_no_alert_is_sent_without_a_topic(sandbox):
    root, calls, bin_dir = sandbox
    environment = {"PATH": f"{bin_dir}:/usr/bin:/bin", "HOME": str(root), "PREFLIGHT_EXIT": "1"}
    result = subprocess.run(["bash", str(root / "run.sh")], env=environment, capture_output=True, text=True, check=False)
    assert result.returncode == 1
    assert not any(line.startswith("curl") for line in calls.read_text().splitlines())


def test_the_budget_is_exported_for_postflight(sandbox):
    root, calls, _ = sandbox
    executable(root / ".venv" / "bin" / "python", f'echo "budget=$MAX_BUDGET_USD" >> {calls}')
    run_script(sandbox)
    assert "budget=0.50" in calls.read_text()
