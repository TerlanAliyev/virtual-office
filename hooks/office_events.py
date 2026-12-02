"""Claude Code hook-u: agent hadisələrini 3D ofis üçün JSONL faylına yazır.

İstifadəçi səviyyəsində (~/.claude/settings.json) qoşulur, ona görə bütün layihələri görür.
Hadisələr: SessionStart/SessionEnd, UserPromptSubmit/Stop (əsas Claude),
SubagentStart/SubagentStop (rol agentləri), PreToolUse (kim hansı aləti işlədir).

Məxfilik: prompt mətni, Bash/PowerShell əmrləri, fayl məzmunu YAZILMIR —
yalnız alət adı və faylın qısa adı (basename). Fayl yalnız lokal diskdə qalır.
Hook heç vaxt Claude-u bloklamır: istənilən xətada səssizcə 0 qaytarır (fail-open).
"""
import json
import os
import sys
import time

EVENTS_DIR = os.path.join(os.path.expanduser("~"), ".claude", "office")
EVENTS_FILE = os.path.join(EVENTS_DIR, "events.jsonl")
MAX_BYTES = 5 * 1024 * 1024  # 5 MB-dan sonra köhnə fayl .1-ə köçürülür

# Faylla işləyən alətlər: hədəf kimi yalnız basename göstərilir
PATH_KEYS = ("file_path", "notebook_path", "path")


def short_target(tool, inp):
    if not isinstance(inp, dict):
        return ""
    if tool in ("Agent", "Task"):
        return str(inp.get("subagent_type") or "general-purpose")
    if tool == "Skill":
        return str(inp.get("skill") or "")
    for key in PATH_KEYS:
        val = inp.get(key)
        if val:
            return os.path.basename(str(val).replace("\\", "/").rstrip("/"))[:60]
    if tool in ("Grep", "Glob"):
        return str(inp.get("pattern") or "")[:40]
    return ""  # Bash/PowerShell/Web*: məzmun qəsdən yazılmır


def rotate():
    try:
        if os.path.getsize(EVENTS_FILE) > MAX_BYTES:
            os.replace(EVENTS_FILE, EVENTS_FILE + ".1")
    except OSError:
        pass


def main():
    try:
        sys.stdin.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    data = json.load(sys.stdin)
    event = data.get("hook_event_name") or ""
    if not event:
        return 0

    tool = data.get("tool_name") or ""
    record = {
        "ts": round(time.time(), 3),
        "event": event,
        # Subagent daxilində agent_type gəlir; yoxdursa — əsas Claude
        "agent": data.get("agent_type") or "claude",
        "agentId": data.get("agent_id") or "",
        "session": (data.get("session_id") or "")[:8],
        "project": os.path.basename(str(data.get("cwd") or "").rstrip("/\\")),
    }
    if tool:
        record["tool"] = tool
        record["target"] = short_target(tool, data.get("tool_input"))

    os.makedirs(EVENTS_DIR, exist_ok=True)
    rotate()
    with open(EVENTS_FILE, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    return 0


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
