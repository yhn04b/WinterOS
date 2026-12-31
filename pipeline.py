import json
import subprocess as sp
from concurrent import futures
from pathlib import Path

from worker import invoke


def git(root, *args, data=None):
    return sp.check_output(["git", "-C", root, *args], input=data)


def save(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(value)
    tmp.replace(path)


def pipeline(j):
    spec = json.loads((j / "task.json").read_text())

    def state(s):
        save(j / "state", s)

    def work(role):
        done = j / (role + ".ok")
        if done.exists():
            return
        fix = j / (role + ".fix")
        prompt = spec["contract"] + "\n" + spec[role]
        if fix.exists():
            prompt += "\nFix this review finding only: " + fix.read_text()
        invoke(j, role, prompt)
        save(done, "ok")

    sides = {"fe": "frontend", "be": "backend"}
    for role in [*sides, "review"]:
        if not (j / role).exists():
            git(j, "clone", "-q", "--no-local", spec["repo"], role)
            git(j / role, "checkout", "-q", "--detach", spec["base"])
    while True:
        state("development")
        with futures.ThreadPoolExecutor(2) as pool:
            list(pool.map(work, sides))
        state("integration")
        r = j / "review"
        git(r, "restore", "--staged", "--worktree", "--source=HEAD", ".")
        for role, folder in sides.items():
            src = j / role
            if git(src, "rev-parse", "HEAD").decode().strip() != spec["base"]:
                raise ValueError(role + " changed HEAD")
            git(src, "add", "-A")
            names = git(src, "diff", "--cached", "--name-only", "-z").split(b"\0")[:-1]
            if not names or any(
                not n.startswith((folder + "/").encode()) for n in names
            ):
                (j / (role + ".ok")).unlink()
                raise ValueError(role + " missing patch or outside scope")
            patch = git(src, "diff", "--cached", "--binary")
            (j / (role + ".patch")).write_bytes(patch)
            git(r, "apply", "--index", "-", data=patch)
        if spec.get("demo"):
            state("testing")
            with (j / "tests").open("w") as out:
                sp.run(
                    [
                        "/usr/bin/python3",
                        "-B",
                        Path(__file__).with_name("check_demo.py"),
                    ],
                    cwd=r,
                    stdout=out,
                    stderr=sp.STDOUT,
                    timeout=35,
                    check=True,
                )
        state("review")
        result = invoke(
            j,
            "review",
            "Review git diff --cached for concrete defects against "
            + json.dumps({k: spec[k] for k in ["contract", "fe", "be"]})
            + ' Return ONLY JSON {"fe":"","be":""}. Empty strings mean pass. Otherwise describe actionable blocking defects by owner. Do not modify files.',
        )
        findings = json.loads(result)
        if set(findings) != set(sides) or not all(
            isinstance(v, str) for v in findings.values()
        ):
            raise ValueError("review format")
        if not any(findings.values()):
            state("passed")
            return
        if (j / "cycle").exists():
            state("needs-human")
            return
        for role, issue in findings.items():
            if issue:
                save(j / (role + ".fix"), issue)
                (j / (role + ".ok")).unlink()
        save(j / "cycle", "1")
