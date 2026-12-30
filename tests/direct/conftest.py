"""Hearth direct-mode test helpers (genlayer-test 0.30.x).

GitHub is mocked with the JSON shapes of the live REST API: an issue comment is
{"user": {"login": ...}, "created_at": "2026-12-01T10:00:00Z", "updated_at": ..., "body": ...}; an issue adds a
"title"; a deleted post answers HTTP 404 and a rate limit 403.
"""
import datetime
import json
import re

import pytest

CONTRACT = "contracts/hearth.py"
T0 = int(datetime.datetime(2026, 12, 1, tzinfo=datetime.timezone.utc).timestamp())
DAY = 86_400
HOUR = 3_600
GEN = 10**18
SPACE = "acme/lounge"
STAKE = 2 * GEN
BOND = GEN // 2
RULES = [
    "No price predictions or calls to buy or sell any token.",
    "Disclose paid promotions: say so when you are paid to mention a project.",
    "No personal attacks on other members.",
]
JUDGE_MARK = r"(?s).*applying one written rule to one public post.*"


def iso(ts: int) -> str:
    return datetime.datetime.fromtimestamp(ts, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def warp(vm, ts: int) -> None:
    import sys
    stamp = iso(ts)
    vm.warp(stamp)
    msg = sys.modules.get("genlayer.message")
    if msg is not None and isinstance(getattr(msg, "raw", None), dict):
        msg.raw["datetime"] = stamp


def hexof(account) -> str:
    raw = getattr(account, "as_hex", None) or (account if isinstance(account, str) else "0x" + bytes(account).hex())
    return raw.lower()


def comment_url(cid: int, space=SPACE, issue=1) -> str:
    return f"https://github.com/{space}/issues/{issue}#issuecomment-{cid}"


def comment_api(cid: int, space=SPACE) -> str:
    return f"https://api.github.com/repos/{space}/issues/comments/{cid}"


def mock_comment(vm, cid: int, login: str, ts: int, body: str, space=SPACE, edited=None) -> None:
    vm.mock_web(rf"^{re.escape(comment_api(cid, space))}$",
                {"status": 200, "body": json.dumps({"id": cid, "user": {"login": login}, "created_at": iso(ts), "updated_at": iso(edited or ts),
                                                    "body": body})})


def mock_status(vm, cid: int, status: int, space=SPACE) -> None:
    vm.mock_web(rf"^{re.escape(comment_api(cid, space))}$", {"status": status, "body": "{}"})


def llm_json(obj) -> str:
    return json.dumps(json.dumps(obj))


def mock_ruling(vm, ruling, quote="", reasons=("test reason",)) -> None:
    vm.mock_llm(JUDGE_MARK, llm_json({"ruling": ruling, "quote": quote, "reasons": list(reasons)}))


@pytest.fixture
def contract(direct_vm, direct_deploy):
    PROOF_ID.clear()
    direct_vm.warp(iso(T0))
    c = direct_deploy(CONTRACT)
    warp(direct_vm, T0)
    return c


def create(vm, contract, who, *, rules=None, spaces=None, stake=STAKE, bond=BOND, slash_bps=2_500,
           strikes=3, warnings=2, decay=90, name="Acme lounge"):
    vm.sender = who
    return contract.create_hearth(name, json.dumps(rules or RULES), json.dumps(spaces or [SPACE]),
                                  stake, bond, slash_bps, strikes, warnings, decay)


PROOF_ID = {}


def join(vm, contract, who, hid=1, *, login=None, value=STAKE, proof_id=None):
    """Join; with `login`, register that GitHub handle through a mocked proof comment."""
    vm.sender = who
    vm.value = value
    url = ""
    if login:
        cid = proof_id or (900 + len(PROOF_ID))
        PROOF_ID[cid] = login
        mock_comment(vm, cid, login, T0 - DAY, f"Joining Acme lounge as {hexof(who)}")
        url = comment_url(cid)
    try:
        return contract.join(hid, url)
    finally:
        vm.value = 0


def report(vm, contract, who, accused, cid, rule="1", hid=1, value=BOND, note="see the post", space=SPACE):
    vm.sender = who
    vm.value = value
    try:
        return contract.report(hid, hexof(accused), comment_url(cid, space), rule, note)
    finally:
        vm.value = 0
