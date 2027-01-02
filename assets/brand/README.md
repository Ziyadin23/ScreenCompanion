# Brand assets

![SC icon in every size, idle and working, on a light and a dark desktop](sc-icon-preview.png)

The SC mark is one Cyrillic letter **С**. It is cut at the middle, and its lower half moves to the side. The upper half is the question on your screen. The lower half is the answer beside it.

## Files

| Use | Files |
| --- | --- |
| Windows application, installer, window and tray | [sc-icon.ico](sc-icon.ico) with 16, 20, 24, 28, 32, 40, 48, 64, 128 and 256 px frames |
| Linux package and window | [sc-icon-512.png](sc-icon-512.png) |
| Linux tray | [sc-icon-48.png](sc-icon-48.png) |
| Tray while a request runs | [sc-icon-working.ico](sc-icon-working.ico), [sc-icon-working-48.png](sc-icon-working-48.png) |
| Setup and Settings headers | [mark-on-dark.svg](mark-on-dark.svg) |
| Mark on light backgrounds | [mark-on-light.svg](mark-on-light.svg) |
| README banner | [Light theme](readme-banner-light.svg), [dark theme](readme-banner-dark.svg) |
| Link previews of the GitHub repository | [social-preview.png](social-preview.png) |
| Phone home screens, for the website | [sc-icon-180.png](sc-icon-180.png). It is square because phones cut their own corners. |
| Other uses | [sc-icon.png](sc-icon.png) at 1024 px, [sc-icon-32.png](sc-icon-32.png) |

The [sboku](sboku/README.md) folder keeps the earlier Figma artwork.

## Colors

| Name | Value | Use |
| --- | --- | --- |
| Ink | `#17181B` | Mark, text, answer areas |
| Paper | `#F9F9F7` | Icon tile, page background, mark on dark |
| Blue | `#9AB9ED` | Question areas, working tray icon. It is the accent color of the app. |
| Deep blue | `#385785` | Main buttons in the app, hover color on the website |

Use flat color. Do not add gradients, shadows or effects.

## Proportions

The outer radius of each half is 24 units and the inner radius is 12. The gap between the halves is 4 units and the sideways step is 8. The gap is always half the step. The banners and the website use the same ratio between their question and answer areas.

The lettering is [Onest](https://github.com/simpals/onest), licensed under the SIL Open Font License. The SVG files contain it as outlines, so no font is needed.

## Change the icon

1. Edit the drawings in [source](source). `icon.svg` covers 40 px and larger. The sizes from 16 to 32 px have their own drawings, because their edges must lie on whole pixels.
2. Render all PNG and ICO files:

   ```sh
   npm --prefix desktop run brand:export
   ```

3. Look at [sc-icon-preview.png](sc-icon-preview.png), then commit the drawings and the rendered files together.
4. Copy the changed files to the [website](https://github.com/Ziyadin23/screencompanion-website). Its README lists them.

GitHub does not read the link preview from the repository. Upload `social-preview.png` in the repository's **Settings → General → Social preview**.
