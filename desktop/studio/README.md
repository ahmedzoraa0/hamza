# همزة for Windows

Run the commands in the [development guide](../../README.md#windows-player-development) from a clean checkout. Git must be on PATH. `build.cjs` prepares its own disposable copy for local development.

## Source review

Keep Windows behavior in the Studio modules. The shared player and Rust core are inputs for other platforms. The remaining integration points are in `windows.patch`. The build applies this unified diff in an isolated directory, verifies every resulting file against `outputs.json`, then expands the version from `version.json`. This replaces the old series of JavaScript string replacements. A source change that alters the assembled result requires reviewing the diff and the corresponding SHA-256 before updating the manifest. Hash UTF-8 with LF line endings before version expansion. Never automatically accept new hashes in CI.

The Windows workflow uploads the assembled JavaScript, native entry point and integration diff as **Studio-source-review**. The updater configuration and signing credentials are excluded. Test the built output with `npm run check:studio` and the Windows workflow. Keep the legacy storage keys for compatible resume, backup and rollback.

## Packaging

Build the main Windows player using the Windows Player workflow on main. Keep the desktop package, Studio integration input, Tauri and changelog versions in sync. A normal push runs QA without publishing a preview. For a release, select signed_package and publish_release and enter the exact numeric version. The workflow checks the Arabic shortcuts, signed installer and SHA-256 before publishing. Keep the existing identifier and Hamza-Studio-Setup filename for compatibility with 1.2.0. Minisign authenticates app updates separately from Windows Authenticode.
