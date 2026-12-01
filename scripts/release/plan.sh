#!/usr/bin/env bash
# Decides which release tag .github/workflows/deploy.yml deploys, and cuts the data-refresh patch release.
# Writes tag=<tag> (or tag= for "deploy nothing") to $GITHUB_OUTPUT.
#
# Env: EVENT (release | workflow_dispatch | push), RELEASE_TAG, INPUT_TAG, GH_TOKEN, REPO.
# Runs in a full clone of main with tags (fetch-depth: 0). DRY_RUN=1 prints the release it would create.
# LATEST_TAG (tests only), when set, replaces the GitHub lookup of the latest published release ("" = none).
set -euo pipefail

out="${GITHUB_OUTPUT:-/dev/stdout}"
semver='^v[0-9]+\.[0-9]+\.[0-9]+$'
say() { echo "$1"; [ -n "${GITHUB_STEP_SUMMARY:-}" ] && echo "$1" >> "$GITHUB_STEP_SUMMARY"; return 0; }

case "$EVENT" in
  release)  # the workflow listens to "released" only, so pre-releases and drafts never get here
    echo "tag=$RELEASE_TAG" >> "$out"; exit 0 ;;

  workflow_dispatch)
    tag="$(echo "${INPUT_TAG:-}" | tr -d '[:space:]')"
    if ! git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
      echo "::error::Tag '$tag' does not exist. Existing release tags: $(git tag -l 'v*' --sort=-v:refname | head -5 | tr '\n' ' ')"
      exit 1
    fi
    echo "tag=$tag" >> "$out"; exit 0 ;;

  push)
    # The latest published release (drafts and pre-releases skipped), not merely the highest tag.
    if [ -n "${LATEST_TAG+x}" ]; then
      latest="$LATEST_TAG"
    else
      err="$(mktemp)"
      if latest="$(gh api "repos/$REPO/releases/latest" --jq .tag_name 2>"$err")"; then :
      elif grep -q 'HTTP 404' "$err"; then latest=""   # no published release yet
      else
        cat "$err" >&2
        echo "::error::Could not read the latest release from GitHub."
        exit 1
      fi
    fi
    if [ -n "$latest" ] && ! echo "$latest" | grep -Eq "$semver"; then
      echo "::error::The latest release '$latest' is not named vX.Y.Z, so the next patch number is unknown."
      exit 1
    fi
    if [ -z "$latest" ]; then
      say "No release yet (v1.0.0 is cut by hand), so this data change is not deployed on its own."
      echo "tag=" >> "$out"; exit 0
    fi
    head="$(git rev-parse HEAD)"
    if [ "$(git rev-parse "$latest^{commit}")" = "$head" ]; then
      # Only a re-run gets here (for example the release was cut but its deploy failed), so deploy it again.
      say "main is already released as $latest; deploying $latest again."
      echo "tag=$latest" >> "$out"; exit 0
    fi
    # No rename detection, so a file moved from code into data/ still counts as a code change.
    changed="$(git -c core.quotepath=off diff --no-renames --name-only "$latest" "$head")"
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
      echo "::error::Tag $next already exists but is not the latest published release. Check the releases and tags."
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
