# Mac desktop builds

Paper Organizer uses a free ad-hoc signature on the app inside each DMG. No Apple account, signing secrets or notarization service is required. The signature lets macOS check the bundle for changes. It does not identify the publisher. Gatekeeper can still block a download. See the [Mac installation guide](../README.md#mac) for first launch.

## Build on a Mac

Use Node.js 24 for the target architecture. Build each installer on its matching Mac so Electron and the Prisma database engine use the same architecture. Install Poppler for the web PDF tests.

```bash
npm ci
npm run desktop:package
npm run desktop:smoke
bash desktop/verify-mac.sh "$(uname -m)" release/desktop/*.dmg
```

Pass a specific DMG path if the folder contains multiple builds. For just the app, run `npm run desktop:mac:local` and look under `release/desktop/local/`.

## GitHub releases

Run **Actions → Desktop installers → Run workflow** on the branch first. The Apple Silicon and Intel jobs build separately, verify the disk image, mount it read-only and check the app signature, identifier, executable and database engine. Each job starts the packaged app with a temporary library. This checks startup on the build machine. Test a browser download on another Mac to check the first-launch experience.

To publish, push a reviewed version tag matching `package.json`, such as `v1.1.9`. The release waits for all platform jobs. It includes both Mac installers and `SHA256SUMS.txt`. To check a download for corruption, run `shasum -a 256 Paper-Organizer-macOS-arm64.dmg` (use `x64` for Intel) and compare the result with the matching line in that release.
