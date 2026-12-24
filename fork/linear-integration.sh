#!/bin/bash
# Rebuilds integration/gameyfin-app as: main, then every feature commit in FEATURES order, then the
# fork-only commits (CI, this folder) from the previous integration. No merge commits.
# The whole update procedure: ~/workspace/projects/gameyfin/UPDATING-GAMEYFIN.md (kept outside git).
#
# Run it from a copy, since it resets the checkout:
#   cp fork/linear-integration.sh /tmp/ && git switch -c tmp/integration main
#   bash /tmp/linear-integration.sh backup/integration-pre-<version>
set -euo pipefail

OLD=${1:?usage: linear-integration.sh <previous integration ref>}
FEATURES=(save-sync device-tokens server-version resumable-downloads http-compression no-telemetry)
M=app/src/main/resources/db/changelog/db.changelog-master.yaml

# Puts a fork changelog include right after 2.5.0-tasks, where backups made on the fork list it.
order() {
  python3 - "$M" "$1" <<'PY'
import sys
p, name = sys.argv[1], sys.argv[2]
s = open(p).read()
blk = f"  - include:\n      file: {name}\n      relativeToChangelogFile: true\n"
s = s.replace("\n\n" + blk, "\n").replace(blk, "")
# 2.8+: the 2.6.0 file starts with 2.6.0-plugin-marketplace. 2.7: that changeset was inline in master.
include = "  - include:\n      file: db.changelog-2.6.0.yaml\n"
inline = "  - changeSet:\n      id: 2.6.0-plugin-marketplace\n"
if include in s:
    s = s.replace(include, blk + include)
elif inline in s:
    s = s.replace(inline, blk + "\n" + inline)
else:
    sys.exit("no anchor for the fork changelog include: check the master changelog layout")
open(p, "w").write(s)
PY
}

git reset -q --hard main

for b in "${FEATURES[@]}"; do
  for c in $(git rev-list --reverse "main..feature/$b"); do
    if ! git cherry-pick "$c" >/dev/null 2>&1; then
      # Features touching the same file conflict only in SecurityConfig imports/constructor
      # (both sides stay) and in the master changelog (reordered below).
      python3 - app/src/main/kotlin/org/gameyfin/app/core/security/SecurityConfig.kt <<'PY'
import re, sys
p = sys.argv[1]
s = open(p).read()
s = re.sub(r"<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n", lambda m: m.group(1) + m.group(2), s, flags=re.S)
open(p, "w").write(s)
PY
      git checkout -q HEAD -- "$M" 2>/dev/null || true
      git add app/src/main/kotlin/org/gameyfin/app/core/security/SecurityConfig.kt "$M"
      if git diff --name-only --diff-filter=U | grep -q .; then
        echo "unexpected conflict in $(git log -1 --format='%h %s' "$c"):"; git diff --name-only --diff-filter=U
        exit 1
      fi
      git -c core.editor=true cherry-pick --continue >/dev/null
    fi
    if git show --format= --name-only "$c" | grep -qx "$M"; then
      f=$(git show "$c" --format= -- "$M" | grep -o 'db.changelog-fork-[a-z-]*\.yaml' | head -1)
      order "$f"; git add "$M"; git commit -q --amend --no-edit
    fi
  done
done

# Fork-only commits: those on the previous integration that touch nothing but this folder and
# the fork's own workflow. A commit dropped from a feature branch is not one, so it stays dropped.
for c in $(git rev-list --reverse "main..$OLD"); do
  if git show --format= --name-only "$c" | grep -qvE '^(fork/|\.github/workflows/fork-)'; then continue; fi
  git cherry-pick "$c" >/dev/null
done

if git grep -q '^<<<<<<<' -- app; then echo "conflict markers left"; exit 1; fi
echo "integration rebuilt: $(git rev-list --count main..HEAD) commits, $(git rev-list --merges --count main..HEAD) merges"
