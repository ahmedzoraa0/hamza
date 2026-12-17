# همزة

The checked-in HTML, CSS and JavaScript at the repository root are the Windows frontend. The native commands, media helpers and installer hooks live in `src-tauri`. No patch application is required.

## Local build

Use Node 22.12+, stable Rust with the MSVC toolchain, WebView2, and Visual Studio C++ build tools. From this directory run `npm ci`, `npm run icons` and `npm run check:player`.

Extract the contents of the Windows-shared-tools artifact from the [Windows workflow](../.github/workflows/release.yml) directly into `codecs`. Run `npm run dev` or `npm run build`. The installer is written to `src-tauri/target/release/bundle/nsis`. The CI workflow packages the matching codec sources with each published release.

## Installation

Choose Current User for a personal installation or All Users for Program Files. The installer registers supported formats as optional handlers. Windows retains the user's chosen defaults. Back up before removing any older installation. Import the saved JSON in the new profile and grant access to the media folders again if requested.

## Updates

The Windows workflow is the only stable publisher. Manual publication requires main, a matching numeric tag and changelog section, and both signing and publishing enabled. The signing key remains in GitHub Actions. Only the public verification key is embedded in the app. A deliberate main commit titled `Release Hamza X.Y.Z` also requests publication when the version matches. Local packages without that key cannot install updates. The update service verifies the digest, Minisign signature and signed version, installer name and SHA-256 before launch.

For a correction that changes the installer filename on an existing mutable release, use `Refresh Hamza X.Y.Z release <release-id> from <original-tag-sha>`. This path checks the current stable release and original tag, verifies uploaded digests, then advances the tag without force and edits the same release. It never creates a second release. Users already on that version need to download the corrected installer manually.
