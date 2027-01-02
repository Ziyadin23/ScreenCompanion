# Tasks

Owner: `Ziyadin23`. [PR #265](https://github.com/Ziyadin23/ScreenCompanion/pull/265) has the application and GitHub part. [Website PR #5](https://github.com/Ziyadin23/screencompanion-website/pull/5) has the website part. No GitHub issue tracks this plan.

Goal: one visual identity for the application, GitHub and the website. The maintainer chose the **Сдвиг** mark in Figma: one letter С with its lower half moved to the side. The product name stays SC / ScreenCompanion. Application layout, controls and behavior do not change.

## 1. Draw the identity

- [x] 1.1 Redraw the mark on a grid. Draw the sizes from 16 to 32 px on whole pixels.
- [x] 1.2 Add `npm run brand:export`, which renders all PNG and ICO files from `assets/brand/source`.
- [x] 1.3 Write the [brand guide](../../../assets/brand/README.md).

## 2. Application

- [x] 2.1 Use the new icon for the window, tray, installer and packages. Keep the existing file names.
- [x] 2.2 Show a running request with a blue tray tile. Use the ICO on Windows, so that the tray gets the frame for the display scale.
- [x] 2.3 Show the mark without a tile in the Setup and Settings headers.

## 3. GitHub

- [x] 3.1 Add the README banner for light and dark themes, and shorten the top of the README.
- [x] 3.2 Retake the two README pictures that show the icon.
- [x] 3.3 Draw the link preview, `assets/brand/social-preview.png`.
- [ ] 3.4 Upload the link preview in the repository's **Settings → General → Social preview**. Git cannot do this.

## 4. Website

- [x] 4.1 Replace the colors, typeface, logo, icons, hero, section styles, 404 page and sharing images in both languages.
- [ ] 4.2 Merge the website pull request after the one in this repository. A push to the website's `main` publishes the site.
- [ ] 4.3 Retake the Settings and Setup pictures when a published release has the new icon. They are cropped below the window header until then.

## 5. Verify and deliver

- [x] 5.1 Run the type check, lint, unit tests, browser preview tests and documentation checks.
- [x] 5.2 Open the pull requests.
- [ ] 5.3 Look at the window, tray and installer icons on Windows 11 and Fedora 44 at 100%, 125% and 150% display scale. This needs the shared private lab.
- [ ] 5.4 Include the change in the next [local beta handoff](../../PUBLISHING.md#local-beta-handoff). [Issue #245](https://github.com/Ziyadin23/ScreenCompanion/issues/245) owns beta.26.
- [ ] 5.5 Get an independent review of both pull requests.

## Checkpoint — 2027-01-02

- State: tasks 1 to 4.1, 5.1 and 5.2 are done. Both pull requests are open. Nothing is merged or published.
- Approval: the maintainer saw the result and approved the look. The merges, the link preview upload and the next beta wait for the maintainer.
- Base: this branch starts at `d006411` and the website branch at `22ed943`. The two README pictures were taken again after the Astryx update in [PR #242](https://github.com/Ziyadin23/ScreenCompanion/pull/242).
- Changed paths here: `assets/brand/`, two pictures in `assets/screenshots/`, `README.md`, `DESIGN.md`, `docs/`, `desktop/scripts/export-brand.mjs`, `desktop/package.json`, `desktop/src/main/index.ts`, `desktop/src/main/tray-icon.ts`, the `Setup.tsx` and `Settings.tsx` headers, one rule in `styles.css` and two test files.
- Decisions: paper tile with an ink mark, because it stands out on dark taskbars and keeps blue free for the working state. The README banner has one file for each GitHub theme. The application version stays 0.5.0-beta.25, and [issue #245](https://github.com/Ziyadin23/ScreenCompanion/issues/245) owns the next number.
- Checks in this repository, on Fedora 44 with Node.js 26.15.0, all with exit status 0:
  - Type check, lint, unit tests and production build. 46 test files ran: 1,924 tests passed and 1 was skipped.
  - `npm run test:preview`: all four suites passed.
  - `npm run check:docs`, `npm run check:version`, `npm run check:notices` and `git diff --check`.
  - The two tray tests failed on the previous code and pass now.
- Icon checks: `npm run brand:export` gives the same files again. electron-builder's NSIS compiler accepted `sc-icon.ico`, and the test installer contained all ten sizes. A headless Electron on Linux loaded the built tray PNG files.
- Checks in the website repository: a clean copy of the commit passed `npm run verify` with 20 tests, built with the GitHub Pages address and base path. Its `docs/design-upgrade.md` records the browser checks.
- Limits: nobody has looked at the icon in a real Windows or Linux taskbar, installer or menu. No beta handoff was made.
- Next action: review and merge this repository's pull request, then the website's (5.5, 4.2). Then upload the link preview (3.4).
