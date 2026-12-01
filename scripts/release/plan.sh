#!/usr/bin/env bash
# Decides which release tag .github/workflows/deploy.yml deploys, and cuts the data-refresh patch release.
# Writes tag=<tag> (or tag= for "deploy nothing") to $GITHUB_OUTPUT.
#
# Env: EVENT (release | workflow_dispatch | push), RELEASE_TAG, PRERELEASE, INPUT_TAG, GH_TOKEN, REPO.
# Runs in a full clone of main with tags (fetch-depth: 0). DRY_RUN=1 prints the release it would create.
set -euo pipefail

out="${GITHUB_OUTPUT:-/dev/stdout}"
semver='^v[0-9]+\.[0-9]+\.[0-9]+$'
say() { echo "$1"; [ -n "${GITHUB_STEP_SUMMARY:-}" ] && echo "$1" >> "$GITHUB_STEP_SUMMARY"; return 0; }

case "$EVENT" in
  release)
    if [ "${PRERELEASE:-false}" = "true" ]; then
      say "$RELEASE_TAG is a pre-release, so it is not deployed."
      echo "tag=" >> "$out"; exit 0
    fi
    echo "tag=$RELEASE_TAG" >> "$out"; exit 0 ;;

  workflow_dispatch)
    tag="$(echo "${INPUT_TAG:-}" | tr -d '[:space:]')"
    if ! git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
      echo "::error::Tag '$tag' does not exist. Existing release tags: $(git tag -l 'v*' --sort=-v:refname | head -5 | tr '\n' ' ')"
      exit 1
    fi
    echo "tag=$tag" >> "$out"; exit 0 ;;

  push)
    latest="$(git tag -l 'v*' --sort=-v:refname | grep -E "$semver" | head -1 || true)"
    if [ -z "$latest" ]; then
      say "No release yet (v1.0.0 is cut by hand), so this data change is not deployed on its own."
      echo "tag=" >> "$out"; exit 0
    fi
    head="$(git rev-parse HEAD)"
    if [ "$(git rev-parse "$latest^{commit}")" = "$head" ]; then
      say "main is already released as $latest."
      echo "tag=" >> "$out"; exit 0
    fi
    changed="$(git diff --name-only "$latest" "$head")"
    if [ -z "$changed" ]; then
      say "main has no file changes since $latest."
      echo "tag=" >> "$out"; exit 0
    fi
    other="$(echo "$changed" | grep -v '^data/' || true)"
    if [ -n "$other" ]; then
      say "main has unreleased changes outside data/ since $latest, so this data change goes live with the next release:"
      say "$(echo "$other" | head -20 | sed 's/^/- /')"
      echo "tag=" >> "$out"; exit 0
    fi
    IFS=. read -r major minor patch <<< "${latest#v}"
    next="v$major.$minor.$((patch + 1))"
    if git rev-parse -q --verify "refs/tags/$next" >/dev/null; then
      echo "::error::$next already exists but is not the newest release tag. Check the tags."
      exit 1
    fi
    if [ "${DRY_RUN:-0}" = "1" ]; then
      echo "would release $next at $head (data-only since $latest)"
      echo "tag=$next" >> "$out"; exit 0
    fi
    files="$(echo "$changed" | wc -l | tr -d ' ')"
    body="Data refresh: $files file(s) under data/ changed since $latest, no code changes. Cut automatically on merge to main and deployed by the Deploy workflow. Feed status: data/refresh-status.json."
    gh api "repos/$REPO/releases" \
      -f tag_name="$next" -f target_commitish="$head" \
      -f name="$next (data refresh)" -f body="$body" \
      -f make_latest=true >/dev/null
    say "Released $next (data refresh since $latest) at ${head:0:7}."
    echo "tag=$next" >> "$out"; exit 0 ;;

  *)
    echo "::error::Unexpected event '$EVENT'"; exit 1 ;;
esac
