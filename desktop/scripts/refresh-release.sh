#!/usr/bin/env bash
# Refresh one mutable Windows release in place. Never create a release,
# replace an unrelated asset, force-push a reference, or change the release version.
set -euo pipefail
: "${GH_REPO:?}" "${GITHUB_SHA:?}" "${TAG:?}" "${REQUEST:?}"
[[ $TAG =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $GITHUB_SHA =~ ^[0-9a-f]{40}$ ]]
[[ $REQUEST =~ ^Refresh\ Hamza\ ([0-9.]+)\ release\ ([0-9]+)\ from\ ([0-9a-f]{40})$ ]]
version=${BASH_REMATCH[1]}
id=${BASH_REMATCH[2]}
previous=${BASH_REMATCH[3]}
test "$version" = "$TAG"
repo="repos/$GH_REPO"
release="$repo/releases/$id"
ref="$repo/git/ref/tags/$TAG"
test "$(gh api "$repo/commits/main" --jq .sha)" = "$GITHUB_SHA"
test "$(gh api "$ref" --jq '.object.sha')" = "$previous"
test "$(gh api "$repo/releases/latest" --jq .id)" = "$id"
gh api "$release" > existing.json
jq -e --arg tag "$TAG" --argjson id "$id" '
  .id==$id and .tag_name==$tag and .immutable==false and .draft==false and .prerelease==false
' existing.json > /dev/null
name="Hamza-Setup-$TAG.exe"
# Limit the change to one installer, its detached signature and the checksum file.
prior=$(jq -er --arg version "$TAG" '[.assets[].name | select(endswith("-Setup-"+$version+".exe"))] | select(length==1) | .[0]' existing.json)
[[ $prior =~ ^[A-Za-z0-9.-]+$ ]]
asset_id() {
  jq -er --arg name "$1" '[.assets[] | select(.name==$name) | .id] | select(length==1) | .[0]' "${2:-existing.json}"
}
old_installer=$(asset_id "$prior")
old_signature=$(asset_id "$prior.minisig")
old_checksum=$(asset_id SHA256SUMS.txt)
digest() { sha256sum "$1" | cut -d' ' -f1; }
check_asset() {
  local remote=$1 path=$2
  jq -e --arg name "$remote" --arg hash "sha256:$(digest "$path")" '
    any(.assets[]; .name==$name and .state=="uploaded" and .digest==$hash)
  ' "$3" > /dev/null
}
check_asset Windows-codec-sources.tar.gz stage/Windows-codec-sources.tar.gz existing.json
(cd stage && sha256sum -c SHA256SUMS.txt)
test -s "stage/$name.minisig"
# Upload under temporary names so the current installer remains downloadable
# while GitHub verifies the replacement bytes, even for a same-name rebuild.
names=(SHA256SUMS.txt "$name.minisig" "$name")
prior_names=(SHA256SUMS.txt "$prior.minisig" "$prior")
old_ids=("$old_checksum" "$old_signature" "$old_installer")
pending=()
new_ids=()
for i in 0 1 2; do
  pending+=("pending-$GITHUB_SHA-$i.bin")
  cp "stage/${names[i]}" "${pending[i]}"
done
gh release upload "$TAG" "${pending[@]}"
gh api "$release" > staged.json
for i in 0 1 2; do
  check_asset "${pending[i]}" "stage/${names[i]}" staged.json
  new_ids+=("$(asset_id "${pending[i]}" staged.json)")
  test "$(asset_id "${prior_names[i]}" staged.json)" = "${old_ids[i]}"
done
test "$(gh api "$repo/commits/main" --jq .sha)" = "$GITHUB_SHA"
test "$(gh api "$ref" --jq '.object.sha')" = "$previous"
test "$(gh api "$repo/releases/latest" --jq .id)" = "$id"
rename_asset() {
  gh api --method PATCH "$repo/releases/assets/$1" -f name="$2" --silent
}
# Keep each original asset until all three replacements have been checked.
# If promotion fails, put the original names back in reverse order.
renamed=0
promoted=0
rollback() {
  local i
  for ((i=renamed-1; i>=0; i--)); do
    if (( i < promoted )); then
      rename_asset "${new_ids[i]}" "${pending[i]}" || echo "::error::Could not unstage ${names[i]}"
    fi
    rename_asset "${old_ids[i]}" "${prior_names[i]}" || echo "::error::Check original asset ${old_ids[i]}"
  done
}
trap rollback EXIT
for i in 0 1 2; do
  rename_asset "${old_ids[i]}" "previous-$GITHUB_SHA-$i.bin"
  renamed=$((i+1))
  rename_asset "${new_ids[i]}" "${names[i]}"
  promoted=$((i+1))
done
gh api "$release" > promoted.json
for i in 0 1 2; do
  check_asset "${names[i]}" "stage/${names[i]}" promoted.json
done
# Only advance the specified tag, without forcing or changing older releases.
test "$(gh api "$ref" --jq '.object.sha')" = "$previous"
gh api --method PATCH "$repo/git/refs/tags/$TAG" -f sha="$GITHUB_SHA" -F force=false --silent
trap - EXIT
test "$(gh api "$ref" --jq '.object.sha')" = "$GITHUB_SHA"
jq -n --arg title "همزة $TAG" --arg commit "$GITHUB_SHA" --rawfile body notes.md \
  '{name:$title,target_commitish:$commit,body:$body}' > edit.json
gh api --method PATCH "$release" --input edit.json > updated.json
jq -e --argjson id "$id" --arg title "همزة $TAG" '.id==$id and .name==$title' updated.json > /dev/null
check_asset SHA256SUMS.txt stage/SHA256SUMS.txt updated.json
check_asset "$name" "stage/$name" updated.json
check_asset "$name.minisig" "stage/$name.minisig" updated.json
for asset in "$old_installer" "$old_signature" "$old_checksum"; do
  gh api --method DELETE "$repo/releases/assets/$asset" --silent
done
echo "Updated existing release $id at $TAG, verified installer sha256 $(digest "stage/$name")"
