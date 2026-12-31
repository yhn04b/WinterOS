#!/bin/bash
set -eu
cd "$(dirname "$0")"
if ! test -e smoke; then
  git init -q -b main smoke
  cp demo-contract.md smoke/CONTRACT.md
  git -C smoke add CONTRACT.md
  git -C smoke -c user.name=Winter -c user.email=winter@localhost commit -qm baseline
fi
