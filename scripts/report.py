"""The live run writes down every transaction and every check as it goes; `render` turns that into
reports/live-<date>.md, so anyone can compare the claims in the README with the chain."""
import json
import pathlib
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOG = ROOT / "runs" / "events.jsonl"


def log(kind: str, **data) -> None:
    LOG.parent.mkdir(exist_ok=True)
    with LOG.open("a") as f:
        f.write(json.dumps({"at": int(time.time()), "kind": kind, **data}, default=str) + "\n")


def _cell(value, limit=220) -> str:
    text = " ".join(str(value).split()).replace("|", "\\|")
    return text if len(text) <= limit else text[:limit] + "…"


def render(name: str, contract: str, command: str) -> pathlib.Path:
    events = [json.loads(line) for line in LOG.read_text().splitlines()]
    checks = [e for e in events if e["kind"] == "check"]
    txs = [e for e in events if e["kind"] == "tx"]
    day = time.strftime("%Y-%m-%d", time.gmtime(events[0]["at"]))
    lines = [f"# {name}: live run of {day}", "",
             f"Contract `{contract}` on GenLayer studio-dev "
             f"([explorer](https://explorer-studio-dev.genlayer.com/address/{contract})). "
             "Written by the run itself (`scripts/report.py`): every check and every transaction, in order, failures included.", "",
             f"`{command}`: **{sum(c['ok'] for c in checks)} of {len(checks)} checks passed**, {len(txs)} transactions.", ""]
    phase = None
    for e in events:
        if e["kind"] == "phase":
            phase = e["name"]
            lines += ["", f"## {phase}", "", "| UTC | What | Result |", "|---|---|---|"]
            continue
        at = time.strftime("%H:%M:%S", time.gmtime(e["at"]))
        if e["kind"] == "check":
            lines.append(f"| {at} | **Check:** {_cell(e['name'])} | {'**PASS**' if e['ok'] else '**FAIL**'} {_cell(e.get('detail', ''))} |")
        elif e["kind"] == "tx":
            lines.append(f"| {at} | `{e['fn']}` {_cell(e.get('args', ''), 90)}<br>`{e['tx']}` | {_cell(e['result'])} |")
        else:
            lines.append(f"| {at} | {_cell(e['text'])} | |")
    out = ROOT / "reports" / f"live-{day}.md"
    out.parent.mkdir(exist_ok=True)
    out.write_text("\n".join(lines) + "\n")
    return out
