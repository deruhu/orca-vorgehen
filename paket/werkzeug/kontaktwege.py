"""Optional transport adapters. Neither adapter has access to project or run state."""
from datetime import datetime
import http.client
import json
from pathlib import Path
import re
import shutil
import subprocess
from typing import NamedTuple
from urllib.parse import urlsplit


class Event(NamedTuple):
    key: str
    time: int
    text: str
    edited: bool = False


def require(ok):
    if not ok:
        raise ValueError("adapter")


class Signal:
    """One dedicated signal-cli account. Receive a batch once for all its routes."""
    def __init__(self, cfg):
        require(cfg.keys() == {"account", "peer"})
        self.account, self.peer = cfg["account"], cfg["peer"]
        require(re.fullmatch(r"\+[1-9][0-9]{6,14}", self.account))
        require(re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", self.peer))
        self.source = ("signal", self.account)
        self.target = "…" + self.account[-4:] + " → " + self.peer

    @staticmethod
    def prompt():
        return dict(account=input("Dedicated Signal number (+...): ").strip(),
                    peer=input("Allowed Signal sender UUID: ").strip().lower())

    def execute(self, *args, body=b""):
        binary = shutil.which("signal-cli")
        require(binary and Path(binary).is_absolute() and Path.cwd() not in Path(binary).resolve().parents)
        result = subprocess.run([binary, "-a", self.account, "--output", "json", *args],
                                input=body, capture_output=True, timeout=30, check=True)
        return result.stdout

    def receive(self, since):
        raw = self.execute("receive", "--timeout", "1", "--max-messages", "50",
                           "--ignore-attachments", "--ignore-stories", "--ignore-avatars", "--ignore-stickers")
        return [json.loads(line) for line in raw.splitlines() if line.strip()]

    def event(self, row):
        env = row.get("envelope") or {}
        msg = env.get("dataMessage") or {}
        at = env.get("timestamp")
        if (row.get("account", self.account) != self.account or env.get("sourceUuid") != self.peer
                or type(at) is not int or at != msg.get("timestamp") or env.get("syncMessage")
                or env.get("editMessage") or env.get("storyMessage")
                or any(msg.get(k) for k in ("groupInfo", "groupV2", "quote", "reaction", "attachments",
                                            "remoteDelete", "storyContext", "viewOnce", "expiresInSeconds"))
                or not isinstance(msg.get("message"), str)):
            return None
        return Event(str(at), at, msg["message"])

    def send(self, body):
        self.execute("send", "--message-from-stdin", self.peer, body=body.encode("utf-8"))


def stamp(value):
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    require(dt.tzinfo is not None)
    return int(dt.timestamp() * 1000)


class GitLab:
    """One private issue and one permitted human. Never follow redirects with credentials."""
    def __init__(self, cfg):
        require(cfg.keys() == {"server", "project", "issue", "author", "token"})
        u = urlsplit(cfg["server"])
        require(u.scheme == "https" and re.fullmatch(r"[a-zA-Z0-9.-]{1,95}(:[0-9]{1,5})?", u.netloc)
                and u.hostname and cfg["server"] == "https://" + u.netloc)
        self.host, self.port = u.hostname, u.port
        require(all(type(cfg[k]) is int and 0 < cfg[k] < 10**15 for k in ("project", "issue", "author")))
        self.project, self.issue, self.author = cfg["project"], cfg["issue"], cfg["author"]
        self.token = cfg["token"]
        require(re.fullmatch(r"[!-~]{12,512}", self.token))
        self.base = "/projects/%d" % self.project
        self.notes = self.base + "/issues/%d/notes" % self.issue
        self.target = "%s · %d #%d · ID %d" % (u.netloc, self.project, self.issue, self.author)
        self.source = ("gitlab", u.netloc.lower(), self.project, self.issue)

    @staticmethod
    def prompt():
        import getpass
        return dict(server=input("GitLab HTTPS origin: ").strip().rstrip("/"),
                    project=int(input("Project ID: ")), issue=int(input("Issue number: ")),
                    author=int(input("Allowed author ID: ")), token=getpass.getpass("GitLab bot token: "))

    def api(self, path, body=None):
        client = http.client.HTTPSConnection(self.host, self.port, timeout=10)
        try:
            client.request("GET" if body is None else "POST", "/api/v4" + path,
                           None if body is None else json.dumps({"body": body}).encode(),
                           {"PRIVATE-TOKEN": self.token, "Content-Type": "application/json"})
            response = client.getresponse()
            require(response.status == (200 if body is None else 201))
            data = response.read(2**20 + 1)
            require(len(data) <= 2**20)
            return json.loads(data)
        finally:
            client.close()

    def verify(self):
        proj = self.api(self.base)
        require(proj["visibility"] == "private" and proj["id"] == self.project)
        identity = self.api("/user")
        require(identity["id"] != self.author)

    def receive(self, since):
        self.verify()
        rows = []
        for page in range(1, 11):
            batch = self.api(self.notes + "?sort=desc&order_by=created_at&per_page=100&page=%d" % page)
            require(isinstance(batch, list))
            rows.extend(batch)
            if len(batch) < 100 or stamp(batch[-1]["created_at"]) <= since:
                return list(reversed(rows))
        raise ValueError("pagination")

    def event(self, row):
        if (row.get("system") is not False or row.get("imported") or row.get("internal")
                or row.get("noteable_type") != "Issue" or row.get("project_id") != self.project
                or row.get("noteable_iid") != self.issue or row["author"]["id"] != self.author
                or type(row["id"]) is not int or not isinstance(row["body"], str)):
            return None
        text = row["body"].strip()
        if not text.lower().startswith("orca "):
            return None
        at = stamp(row["created_at"])
        return Event(str(row["id"]), at, text[5:].strip(), stamp(row["updated_at"]) != at)

    def original(self, key):
        self.verify()
        require(re.fullmatch("[0-9]+", key))
        row = self.api(self.notes + "/" + key)
        require(str(row["id"]) == key)
        return self.event(row)

    def send(self, body):
        self.verify()
        # Literal Markdown block, no quick actions, mentions or injected links.
        safe = body.replace("@", "＠").replace("`", "'")
        result = self.api(self.notes, "```text\n" + safe + "\n```")
        require(result["project_id"] == self.project and result["noteable_iid"] == self.issue and result["id"])


ADAPTERS = {"signal": Signal, "gitlab": GitLab}
