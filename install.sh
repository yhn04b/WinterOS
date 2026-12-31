#!/bin/bash
set -eu
cd "$(dirname "$0")"
for role in lead fe be; do
 d="$HOME/.hermes/profiles/winter-$role"
 test -d "$d" || hermes profile create "winter-$role" --no-credentials --no-skills --no-alias
 b="$d/backups/winter-$(date +%s%N)"
 mkdir -p "$b"
 for f in SOUL.md config.yaml;do if test -f "$d/$f";then cp -p "$d/$f" "$b/";fi;done
 install -m600 roles/config.yaml "$d/config.yaml"
 install -m600 "roles/$role.md" "$d/SOUL.md"
done
d="$HOME/.hermes/profiles/winter-lead/skills/winter-dispatch"
mkdir -p "$d"
if test -f "$d/SKILL.md";then cp -p "$d/SKILL.md" "$d/backup-$(date +%s%N).md";fi
install -m600 roles/SKILL.md "$d/SKILL.md"
if ! test -e smoke; then
  git init -q -b main smoke
  cp demo-contract.md smoke/CONTRACT.md
  git -C smoke add CONTRACT.md
  git -C smoke -c user.name=Winter -c user.email=winter@localhost commit -qm baseline
fi
