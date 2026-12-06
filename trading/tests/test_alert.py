import urllib.request

from lib import alert


class Response:
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def test_alerts_post_to_the_topic(monkeypatch):
    monkeypatch.setenv("NTFY_TOPIC", "my topic/x")
    requests = []

    def opener(request, timeout):
        requests.append((request, timeout))
        return Response()

    assert alert.send("Trading run error", "Run r1 failed.", opener) is True
    [(request, timeout)] = requests
    assert request.full_url == "https://ntfy.sh/my%20topic%2Fx"
    assert request.get_method() == "POST"
    assert request.data == b"Run r1 failed."
    assert request.get_header("Title") == "Trading run error"
    assert timeout == alert.TIMEOUT_SECONDS


def test_no_topic_sends_nothing(monkeypatch, capsys):
    monkeypatch.delenv("NTFY_TOPIC", raising=False)
    assert alert.send("t", "m", lambda *a, **k: (_ for _ in ()).throw(AssertionError("sent"))) is False
    assert "NTFY_TOPIC is unset" in capsys.readouterr().err


def test_a_failed_post_returns_false_without_raising(monkeypatch):
    monkeypatch.setenv("NTFY_TOPIC", "topic")

    def broken(request, timeout):
        raise OSError("network down")

    assert alert.send("t", "m", broken) is False


def test_the_default_opener_is_urlopen():
    assert alert.send.__defaults__[0] is urllib.request.urlopen
