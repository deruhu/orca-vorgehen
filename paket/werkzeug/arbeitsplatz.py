"""One optional, explicitly owned checkout per run. Default dispatch never creates one."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compact
import wechsel as w
from wechsel import last, lage, check


def git(path, *args):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    return subprocess.check_output(["git", "--no-optional-locks", "-C", str(path),
        "-c", "core.fsmonitor=false", *args], env=env, stdin=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, timeout=30).rstrip(b"\n")


def clean(path, parent, removing):
    check(path != parent and path.resolve(strict=True) == path and (path / ".git").is_file())
    def common(p):
        return (p / os.fsdecode(git(p, "rev-parse", "--git-common-dir"))).resolve(strict=True)
    check(common(path) == common(parent))
    # A quiet status alone misses ignored outputs, sparse paths and assume-unchanged.
    check(not git(path, "status", "--porcelain=v1", "--untracked-files=all", "--ignored",
                  "--ignore-submodules=none"), "dirty")
    check(all(row.startswith(b"H ") for row in git(path, "ls-files", "-v", "-z").split(b"\0") if row), "dirty")
    check(not any(row.startswith(b"160000 ") for row in git(path, "ls-files", "-s", "-z").split(b"\0")), "submodule")
    admin = (path / os.fsdecode(git(path, "rev-parse", "--git-dir"))).resolve(strict=True)
    check(not any((admin / f).exists() for f in ("locked", "rebase-apply", "rebase-merge", "MERGE_HEAD",
               "CHERRY_PICK_HEAD", "REVERT_HEAD", "BISECT_LOG", "sequencer")), "busy")
    head = git(path, "rev-parse", "HEAD").decode("ascii")
    if removing:
        check(git(parent, "merge-base", head, "HEAD").decode("ascii") == head, "unmerged")
    else:
        check(head == git(parent, "rev-parse", "HEAD").decode("ascii"), "baseline")
    return head


def idle(selector):
    for kind in ("terminal", "agent"):
        result = last.orca(kind, "list", "--worktree", selector)
        scope = result["hostScope"]
        check("local" in scope["hostIds"] and not scope["omittedHostIds"], "busy")
        check(result[kind + "s"] == [] and result["truncated"] is False
              and result.get("totalCount", 0) == 0, "busy")


def identity(work, parent):
    check(work["hostId"] == "local" and work["repoId"] == parent["repoId"]
          and work["isMainWorktree"] is False and work["id"] != parent["id"]
          and work["parentWorktreeId"] == parent["id"] and work["childWorktreeIds"] == []
          and not work["isPinned"] and not work["isArchived"])
    return dict(id=work["id"], identity=work["identity"]["key"], path=work["path"], branch=work["branch"])


def authorized(directory, local):
    check(not w.einstieg.vorhanden(directory / "wechsel-offen.json"), "busy")
    version, fingerprint, _ = w.einstieg.paketdaten(w.ROOT)
    check(version == last.VERSION, "package")
    source = Path(local["paketpfad"])
    if source != w.ROOT:
        w.package(source, version, fingerprint)
    lead = last.orca("orchestration", "run-show", "--id", local["lauf"], "--full")["run"]
    check(lead["id"] == local["lauf"] and lead["consumer_generation"] == local["generation"])
    compact.coordinator(lead)
    # Older hosts can delete a branch as a side effect of removing a checkout.
    check("worktree.remove-branch-policy.v1" in last.orca("status")["runtime"]["capabilities"], "host")


def manage(task=None, finish=False, apply=None):
    directory, local = last.zuordnung()
    parent = last.arbeitsort()
    if not task:
        check(not finish and not apply)
        return dict(mode="current", path=parent["path"])
    check(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}", task))
    scope = dict(lage.bindung(local), generation=local["generation"], task=task)
    file = directory / "arbeitskopie.json"
    with lage.wechselsperre(directory) as locked:
        check(last.zuordnung() == (directory, local))
        last.dateipruefung(file)
        previous = None
        if file.exists():
            info = file.stat()
            check(info.st_nlink == 1 and (os.name != "posix" or
                  (info.st_uid == os.getuid() and not info.st_mode & 0o077)), "reserved")
            previous = w.read(file)[1]
            check(previous and previous["scope"] == scope and previous.get("copy"), "reserved")
            check(re.fullmatch(r"review-[0-9a-f]{16}", previous["name"])
                  and previous["copy"]["branch"] == "refs/heads/" + previous["name"], "reserved")
        base = git(Path.cwd(), "rev-parse", "HEAD").decode("ascii")
        if not previous:
            check(not finish, "unowned")
            mode = "create"
        else:
            copy = previous["copy"]
            selector = "identity:" + copy["identity"]
            work = last.orca("worktree", "show", "--worktree", selector)["worktree"]
            check(identity(work, parent) == copy)
            path = Path(copy["path"])
            check(git(path, "symbolic-ref", "HEAD").decode() == copy["branch"])
            idle(selector)
            head = clean(path, Path.cwd(), finish)
            check(work["head"] == head)
            if not finish:
                check(not apply)
                return dict(mode="reuse", path=str(path))
            mode = "remove"
        token = w.SHA(w.encode([mode, scope, previous, base, head if finish else None]))
        if not apply:
            return dict(mode=mode, task=task, token=token, base=base,
                        path=previous["copy"]["path"] if finish else None)
        check(token == apply, "changed")
        authorized(directory, local)
        locked()
        check(git(Path.cwd(), "rev-parse", "HEAD").decode("ascii") == base, "changed")
        if finish:
            # No branch deletion, force, hooks, user-supplied path or name lookup.
            check(identity(last.orca("worktree", "show", "--worktree", selector)["worktree"], parent) == copy)
            idle(selector)
            check(git(path, "symbolic-ref", "HEAD").decode() == copy["branch"])
            check(clean(path, Path.cwd(), True) == head)
            result = last.orca("worktree", "rm", "--worktree", selector)
            check(result.get("removed") is True and result.get("branchDeleted") is False and not path.exists(), "verify")
            file.unlink()
            return dict(mode="removed")
        # Reserve before contacting Orca. An ambiguous launch blocks a second creation.
        name = "review-" + secrets.token_hex(8)
        entry = dict(scope=scope, name=name, copy=None)
        with os.fdopen(os.open(file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb") as out:
            out.write(w.encode(entry))
            out.flush()
            os.fsync(out.fileno())
        work = last.orca("worktree", "create", "--name", name, "--branch", name,
                         "--base-branch", base, "--setup", "skip",
                         "--parent-worktree", "identity:" + parent["identity"]["key"])["worktree"]
        copy = identity(work, parent)
        check(work["head"] == base and copy["branch"] == "refs/heads/" + name)
        w.replace(file, w.encode(entry), w.encode(dict(entry, copy=copy)))
        return dict(mode="created", path=copy["path"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--isolate", metavar="TASK")
    actions.add_argument("--finish", metavar="TASK", help="Only after saving and integrating the result")
    parser.add_argument("--apply", metavar="TOKEN")
    args = parser.parse_args()
    os.umask(0o077)
    try:
        check(sys.flags.isolated and sys.dont_write_bytecode)
        print(json.dumps(manage(args.isolate or args.finish, args.finish is not None, args.apply)))
    except (w.Stop, subprocess.SubprocessError) + lage.FEHLER as error:
        print(json.dumps(dict(mode="hold", reason=str(error) if isinstance(error, w.Stop) else "verify")))
        sys.exit(2)
