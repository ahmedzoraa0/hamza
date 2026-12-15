# Windows Studio

Run the commands in the [development guide](../../README.md#windows-studio-development) from a clean checkout. Git must be on PATH. `build.cjs` prepares its own disposable copy for local development.

## Source review

Keep Windows behavior in the Studio modules. The shared player and Rust core are inputs for other platforms. The remaining integration points are in `windows.patch`. The build applies this unified diff in an isolated directory, verifies every resulting file against `outputs.json`, then expands the version from `version.json`. This replaces the old series of JavaScript string replacements. A source change that alters the assembled result requires reviewing the diff and the corresponding SHA-256 before updating the manifest. Hash UTF-8 with LF line endings before version expansion. Never automatically accept new hashes in CI.

The Windows workflow uploads the assembled JavaScript, native entry point and integration diff as **Studio-source-review**. The updater configuration and signing credentials are excluded. Test the built output with `npm run check:studio` and the Windows workflow. Keep the legacy storage keys for compatible resume, backup and rollback.

## Packaging

1. Set the intended Studio version in `version.json`. It must exceed the installed version for automatic updates. Use **Hamza 2 Windows Studio** on main. The older combined release workflow builds the shared application.
2. Pushes produce a test installer and SHA256SUMS.txt after the Windows checks. Preview binaries are unsigned. Do not distribute them as updates.
3. For a stable package, manually dispatch the Windows workflow with `signed_package` selected. It needs the existing updater public key, signing key and its password if encrypted. The workflow verifies the signing utility digest and the installer signature, then uploads the **Hamza-Studio-Signed** artifact. This does not create a release or tag.
4. Before publishing separately, test installation and updating on Windows with a previous Studio installation. Keep the setup filename, matching .minisig and SHA256SUMS.txt together. The public tag should be v followed by the version. Include the matching Windows-codec-sources archive. Minisign validates updates and is separate from Windows Authenticode.
