#!/usr/bin/env bash
# A name correction on a mutable, existing Windows release. Never create a release,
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
[[ $prior =~ ^[A-Za-z0-9.-]+$ && $prior != "$name" ]]
asset_id() {
  jq -er --arg name "$1" '[.assets[] | select(.name==$name) | .id] | select(length==1) | .[0]' existing.json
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
# Stage all replacement files first and compare server-side digests before the switch.
pending="checksums-$GITHUB_SHA.txt"
cp stage/SHA256SUMS.txt "$pending"
gh release upload "$TAG" "stage/$name" "stage/$name.minisig" "$pending"
gh api "$release" > staged.json
check_asset "$name" "stage/$name" staged.json
check_asset "$name.minisig" "stage/$name.minisig" staged.json
check_asset "$pending" "$pending" staged.json
new_checksum=$(jq -er --arg name "$pending" '.assets[] | select(.name==$name) | .id' staged.json)
test "$(gh api "$repo/commits/main" --jq .sha)" = "$GITHUB_SHA"
test "$(gh api "$ref" --jq '.object.sha')" = "$previous"
# The new commit descends from the original source. Only advance this one tag.
gh api --method PATCH "$repo/git/refs/tags/$TAG" -f sha="$GITHUB_SHA" -F force=false --silent
test "$(gh api "$ref" --jq '.object.sha')" = "$GITHUB_SHA"
rename_asset() {
  gh api --method PATCH "$repo/releases/assets/$1" -f name="$2" --silent
}
rename_asset "$old_checksum" "previous-$id.txt"
if ! rename_asset "$new_checksum" SHA256SUMS.txt; then
  rename_asset "$old_checksum" SHA256SUMS.txt
  exit 1
fi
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
