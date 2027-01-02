---
name: SC
description: A compact answer panel with calm, readable desktop settings.
colors:
  ui-bg: "#1c1d20"
  ui-rail: "#18191c"
  ui-input: "#25262b"
  ui-text: "#f2f3f5"
  ui-muted: "#a9acb5"
  ui-border: "#36383f"
  ui-accent: "#9ab9ed"
  ui-primary: "#385785"
  ui-neutral: "light-dark(#0000000F, #ffffff1A)"
  ui-overlay-hover: "light-dark(#0000000D, #ffffff0D)"
  ui-overlay-pressed: "light-dark(#0000001A, #ffffff1A)"
  ui-interactive-border: "#6f727d"
  ui-selected-bg: "#2b303b"
  ui-selected-text: "#d9e6fb"
  ui-white: "#fff"
  ui-error-text: "#f6c1b4"
  ui-error-bg: "#352725"
  ui-invalid-border: "#efb5a7"
  selection: "#668ac966"
  panel-default-bg: "rgba(28, 29, 32, 0.9019607843137255)"
  panel-default-input: "rgb(37, 38, 41)"
typography:
  headline:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-.02em"
  title:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  connection-heading:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.4118
  section:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.6
  body:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5385
  dialog-body:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  supporting:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4545
  hint:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.5385
  field-label:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5385
  button-primary:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5385
  panel-answer:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "11pt"
    fontWeight: 400
    lineHeight: 1.5
  panel-composer:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "14px"
    fontWeight: 400
  disclosure:
    fontFamily: '"Segoe UI", "Noto Sans", sans-serif'
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  control: "8px"
  panel: "12px"
  compact: "6px"
  option: "4px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  form: "20px"
  xl: "24px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ui-primary}"
    textColor: "{colors.ui-white}"
    typography: "{typography.button-primary}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.ui-neutral}"
    textColor: "{colors.ui-text}"
    typography: "{typography.button-primary}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "36px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ui-text}"
    typography: "{typography.button-primary}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "36px"
  field:
    backgroundColor: "{colors.ui-input}"
    textColor: "{colors.ui-text}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
    height: "36px"
  navigation-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ui-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  navigation-tab-selected:
    backgroundColor: "{colors.ui-selected-bg}"
    textColor: "{colors.ui-selected-text}"
  choice:
    backgroundColor: "{colors.ui-input}"
    textColor: "{colors.ui-text}"
    typography: "{typography.dialog-body}"
    rounded: "{rounded.control}"
    padding: "8px 32px 8px 12px"
  checkbox:
    backgroundColor: "{colors.ui-input}"
    textColor: "{colors.ui-muted}"
    typography: "{typography.field-label}"
    rounded: "{rounded.option}"
    size: "20px"
  answer-panel-default:
    backgroundColor: "{colors.panel-default-bg}"
    textColor: "{colors.ui-text}"
    typography: "{typography.panel-answer}"
    rounded: "{rounded.panel}"
  panel-tool:
    backgroundColor: "{colors.panel-default-input}"
    textColor: "{colors.ui-text}"
    rounded: "{rounded.compact}"
    padding: "0"
    width: "28px"
    height: "28px"
  composer-field-default:
    backgroundColor: "{colors.panel-default-input}"
    textColor: "{colors.ui-text}"
    typography: "{typography.panel-composer}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "40px"
  composer-send-default:
    backgroundColor: "{colors.ui-primary}"
    textColor: "{colors.ui-white}"
    rounded: "{rounded.control}"
    padding: "0"
    width: "40px"
    height: "40px"
  advanced-disclosure:
    textColor: "{colors.ui-text}"
    typography: "{typography.disclosure}"
    padding: "16px 0"
---

# Design System: SC

## Overview

**Creative North Star: "Raycast compact panel + Linear settings"**

SC uses the user-approved compact panel and restrained settings direction: neutral charcoal layers, readable off-white system text, subtle rounded corners, fine borders and quiet blue interaction states. Density supports reading an answer alongside another application. Controls reveal on approach, while settings present one category at a time.

Setup and Settings extend this world through the built **SC Compact** theme, inheriting Astryx Neutral. Astryx supplies layout stacks, headings/text, buttons, text inputs/textareas and checkboxes; local styles retain the existing shell and DOM choices. The fixed, opaque palette stays readable while users change panel colors, background transparency and text visibility independently. The answer panel keeps its authored CSS and outline SVG vocabulary.

Sources are the [theme](desktop/src/themes/sc-compact/scCompactTheme.ts), [generated registry](desktop/src/astryx-themes.ts), [styles](desktop/src/renderer/styles.css), [panel appearance](desktop/src/renderer/appearance.ts), [defaults](desktop/src/contracts/defaults.ts), [panel](desktop/src/renderer/App.tsx), [setup](desktop/src/renderer/Setup.tsx), [settings](desktop/src/renderer/Settings.tsx), [choices](desktop/src/renderer/Choice.tsx), [updates](desktop/src/renderer/Updates.tsx) and [icons](desktop/src/renderer/Icon.tsx). The [surface contract](.impeccable/surfaces/desktop-src-renderer-app-tsx.md) records the selected direction.

The [archived preview tasks](docs/plans/archive/2026-11-13-preview-dark-astryx-theme/tasks.md) record the synthetic browser checks for the Astryx Settings and setup preview on `Ziyadin23/issue-55-astryx-settings`. The [archived integration tasks](docs/plans/archive/2026-11-21-integrate-astryx-interface/tasks.md) record the later integration, Windows qualification and local beta.13 delivery. The [earlier redesign](docs/plans/archive/2026-11-12-redesign-desktop-interface/tasks.md) records the panel's implementation history.

**Key Characteristics:**

- Charcoal tonal layers with off-white primary text and muted supporting text.
- Compact Astryx controls, restrained blue selection and visible keyboard focus.
- Reserved panel chrome that reveals without moving the answer.
- Advanced settings disclosed only when requested or needed for validation.
- Configurable panel appearance with a fixed readable settings palette.

## Colors

The palette is neutral and low-chroma; blue identifies actions, focus and selection.

### Primary

- **Muted action blue** (`ui-primary`): Astryx Save and the default panel's Send action. Astryx hover/press states layer the inherited interaction overlays over the base color.
- **Pale focus blue** (`ui-accent`): panel/native-control and field-wrapper keyboard outlines, carets, range accents and progress. Astryx buttons and checked checkboxes retain the primary accent role.
- **Selection blue** (`ui-selected-bg`, `ui-selected-text`): the active settings category; the light text also identifies selected choice options.
- **Text selection** (`selection`): translucent blue behind selected panel text. Dialog selection uses the selected surface/text pair.

### Neutral

- **Charcoal canvas** (`ui-bg`): opaque setup and settings background.
- **Deep rail** (`ui-rail`): sidebar separation without a card or shadow.
- **Raised control charcoal** (`ui-input`): fields and choice controls/popups.
- **Neutral action layer** (`ui-neutral`): the inherited translucent secondary-button fill over the dialog canvas.
- **Interaction overlays** (`ui-overlay-hover`, `ui-overlay-pressed`): inherited Astryx button states; the hover overlay also marks the active choice row. Their canonical values retain Astryx's light/dark form; dialogs explicitly use dark mode.
- **Off-white** (`ui-text`) and **muted gray** (`ui-muted`): primary content and supporting copy. White (`ui-white`) is reserved for blue primary actions.
- **Fine border** (`ui-border`): section and control separation.
- **Interactive border** (`ui-interactive-border`): emphasized field boundaries, unchecked checkbox indicators, hovered choice controls and popup edges. The default field and checkbox borders exceed 3:1 contrast against both the dialog canvas and the control fill.
- **Default panel surface** (`panel-default-bg`) and **default panel control** (`panel-default-input`): resolved fresh appearance, including quantized background alpha and the input color mixed toward the foreground.

Validation uses warm, readable error text (`ui-error-text`) on a dark warm surface (`ui-error-bg`), with a separate invalid-field border (`ui-invalid-border`). Keep the written error and field association alongside the color.

The retained `ui-*` documentation names map to SC Compact's `--color-*` roles: canvas/body, rail/muted, input/surface, primary/accent, selected/accent-muted and focus/icon-accent. Change the theme source and rebuild through the registry when extending dialogs; panel preferences continue to use their existing appearance tokens.

**The Independent Appearance Rule.** Panel preferences change the panel and its preview. Setup and Settings retain the fixed opaque palette. Fresh setup and explicit Restore appearance use 10% background transparency, 100% text visibility and the default panel type role. Existing saved appearance and frozen historical missing-field fallbacks remain authoritative; loading does not rewrite them.

## Typography

**Body and UI font:** the system stack recorded in the frontmatter, with Segoe UI first, Noto Sans second and a sans-serif fallback. There is no separate display or monospace face. Command help retains the UI family even though its text preserves whitespace.

**Character:** restrained desktop typography. Size, weight and spacing establish hierarchy; decorative type and uppercase labels are unnecessary.

### Hierarchy

- **Headline:** the selected settings page heading, with a compact line height and slight negative tracking. Setup's connection heading uses the separate connection-heading role inherited from Astryx.
- **Title:** the application/settings header.
- **Section:** headings inside a settings category.
- **Body:** Astryx body text and text entry. Native choices and plain paragraphs inherit the dialog's line height (1.5).
- **Field label:** the Astryx label role; choice labels remain ordinary dialog text. Buttons share the medium-weight button role.
- **Hint:** supporting guidance with more line spacing. Astryx supporting text uses its own denser role; navigation uses the small label role.
- **Panel answer:** the fresh default only. Answer size remains user-adjustable from 8–28 points; preserve line height, selection, whitespace and wrapping.
- **Panel composer:** readable question entry independent of the answer's chosen size. Panel status is smaller (11px) and truncates rather than pushing controls out.

Setup's title, connection heading and supporting text use setup-scoped
`rem` sizes of `0.9375rem`, `1.25rem` and `0.75rem`. They render at
15px, 20px and 12px with a 16px root and scale with the renderer's default
font size. Instructions and privacy copy wrap in the scrolling form above
Save and Cancel.

## Layout

The panel is a full-window vertical flex surface. Reserve the toolbar row (36px) at all times: status fills the available width and five compact tools align at the end. The answer consumes remaining space, scrolls vertically, wraps long strings and keeps outer margins (8px). Reveal changes opacity and pointer access, never layout.

Question input is temporary. Its normal bottom composer occupies 52px: controls (40px) plus bottom margin (12px), with an inter-control gap (8px) and side margins (12px). At window heights of 120px or less, the composer occupies 44px: controls (36px) plus bottom margin (8px), with side margins (8px); answer content is hidden while the composer is present. The reserved toolbar remains available. Invisible resize edges are narrow (7px).

Settings uses a left rail (176px) beside a flexible, independently scrolling form. The header and footer sit outside that scroll area; both normally have a minimum height (64px). Form padding is generous relative to controls (24px), with section spacing and fine dividers. Save, Back and edit status remain in the footer. On Windows, shortcut fields form two equal columns with visible labels above Astryx inputs. Model-budget fields use two columns on both platforms. Saved/replacement-key feedback and the Show API key checkbox share a wrapping row.

Below 600px wide, the rail becomes wrapping horizontal navigation, tab icons disappear, form padding reduces to 20px vertically and 16px horizontally, and shortcut/model-budget grids become one column. Keyboard arrows follow the visible orientation. At heights of 420px or less, header/footer minimum heights reduce to 40px and their vertical padding reduces to 8px; content still determines their final height.

The recurring spacing steps in frontmatter are resolved sizes at the default root size; Astryx spacing uses rem-based theme tokens. The panel retains its existing pixel geometry. Use one clear form column rather than nested decorative containers. Setup uses the same fixed theme: a connection heading, grouped service/key fields, a separate bordered privacy notice, scrolling content and persistent footer actions outside that content.

## Elevation & Depth

Depth comes from charcoal tonal layers and fine borders. Panel and settings sections have no decorative shadows. Choice lists use Astryx's inherited medium shadow (`--shadow-med`), with layered dark ambient shadows and an inset edge. Fields use inherited inset hover/focus feedback. These token values are recorded in the sidecar.

**The Local Depth Rule.** Keep ordinary surfaces flat. Reserve ambient shadow for open choice lists. Use tonal changes, borders and Astryx's inset feedback for control states.

## Shapes

The main panel has softly rounded corners using the panel radius. Astryx's element radius matches the existing control radius; fields, choice popups, privacy/error notices and the appearance preview share it. Toolbar buttons and panel errors use the compact radius; choice options use the smaller option radius. Field and container borders are thin (1px); Astryx buttons are borderless.

The SC mark is one Cyrillic letter С, cut at the middle, with its lower half moved to the side: the question above, the answer beside it. Setup and Settings show the off-white mark, without a tile, beside the title at Astryx's small element size. The window, tray and package icons set the same mark in ink on a light tile. During a request, the tray tile changes to the pale blue accent. [Brand assets](assets/brand/README.md) lists the files, colors and proportions.

Control icons are inline outline SVGs with the current text color, rounded caps and joins, a consistent stroke (1.7) and a standard size (18px). Sidebar icons reduce to 16px. Icon-only actions retain accessible names and tooltips.

## Components

### Buttons

Compact Astryx buttons use the control radius, medium-weight labels, no border and the medium element height (36px). Ordinary secondary actions use the inherited neutral layer; Back and Cancel use transparent ghost buttons. Save uses the primary action color. Footer actions have a minimum width (80px). Disabled controls halve opacity and use the default cursor; retain Astryx's disabled behavior, including its `aria-disabled` form.

Astryx buttons retain the library's keyboard outline (2px, 3px offset), inherited hover/press overlays and slight press scale (0.98). In setup, Save, Cancel and Show API key use the same pale focus color as the key field. Button state transitions use the fast theme duration (125ms) and standard easing. Native dialog controls, disclosures and focusable page content use the pale focus outline (2px, 2px offset). The legacy panel focus rule is scoped to the answer panel. Reduced-motion preference disables transitions and animations, and Astryx suppresses press scaling.

### Inputs / Fields

Astryx TextInput and TextArea share the control surface, emphasized border, radius, muted placeholders and pale accent caret. TextInput's wrapper is 36px high with compact internal padding (4px 8px); textareas retain vertical resize and start at four rows for custom instructions. Labels remain visible above fields; hint and error associations remain programmatic. On Windows, shortcut inputs remain read-only while recording keys. Invalid fields use Astryx's error status, warm border and status icon alongside the associated written error. Native number, range and color controls remain token-styled.

Keyboard focus belongs to the complete rounded TextInput/TextArea wrapper: `:has(:focus-visible)` adds a pale blue outline (2px, 2px offset). The inner native input/textarea has no outline. Preserve the warm invalid border while focused, so keyboard focus and validation remain distinct. The inherited inset focus feedback remains inside this wrapper.

Show API key uses Astryx CheckboxInput with a small indicator and muted field-label text. Keep the label attached to its input, the library's checked/focus/disabled states, and the Settings feedback/reveal row's wrapping behavior.

### Choices

Choices are full-width controls with a small chevron and a bordered local popup. Their DOM-only list stays inside the protected Electron window. Editable choices keep suggestions behind a separate chevron button. The active option receives the inherited hover overlay. In the setup API service list, a 2px pale blue inset outline follows the active option. The current selection keeps its accent text and stronger weight while the outline moves to another row. Arrow keys, Home/End, Enter/Space, Escape and Tab retain the component's existing navigation and dismissal behavior.

In Setup, the service list opens 4px below **API service** in the form's normal flow. The control and list fit within the scrolling content, and the list scrolls independently to reveal the active option. In Settings, choice popups overlay the form 4px below the control and can open upward near the window bottom. Choice lists have a maximum height of 200px at the default text size.

### Navigation

Five settings categories use muted icon-and-label Astryx ghost buttons with tab semantics. The selected category receives the blue-toned surface and lighter text; hover uses Astryx's interaction overlay. Only the selected tab joins the normal tab sequence. Up/Down navigate the rail; Left/Right navigate the narrow layout; Home/End work in both orientations.

### Answer panel and toolbar

The answer is selectable, inert plain text. The toolbar reveals on panel hover, visible keyboard focus or focus within its controls, using an opacity transition (150ms, ease-out). Tools stay keyboard-reachable while visually hidden. Each button is a compact square; hover adopts the user's panel button colors, and activation moves it down slightly (1px). Capture screen and Question disable while a request is busy; the remaining actions retain their existing availability.

The panel's background alpha and answer text alpha are independent. Inputs stay opaque using a background mixed 4% toward the chosen text color; panel buttons use the chosen accent and contrasting text. The default tokens describe fresh appearance, not a forced recoloring of existing profiles. Dark, Light, Midnight, Forest and Custom remain panel choices.

### Temporary composer

The question field and distinct Send and Send with screenshot actions sit below the answer with no overlay. Enter sends text only; Ctrl+Enter from focused input includes one fresh screen capture. The visible shortcut hint and measured composer height keep the screen-send action discoverable and native hover exclusion aligned. Enter on a focused toolbar button invokes that button. Empty or busy input disables both send actions. Errors sit above the composer in a compact readable surface. Keep the normal and compact geometry described in Layout aligned with native input exclusion and window sizing.

### Advanced disclosures and feedback

Keyboard shortcuts, advanced appearance and advanced model settings begin collapsed. Disclosures have a fine top border and a text summary. Opening one adds content within the current form. Validation selects the category, opens the owning section and focuses the invalid field. Hidden values remain in the draft. Custom instructions appear when the Custom answer mode requires them.

On Linux, **Keyboard shortcuts** explains how to bind actions in the desktop environment. Plasma uses **System Settings → Keyboard → Shortcuts**. Hyprland bindings use executable commands. The **Commands** page lists all seven actions with a keyboard-accessible **Copy command** button and status feedback for each action.

Loading, saving, busy, empty and failure states use concise text in their owning region. Footer status accompanies Save/Back. Update actions wrap as space narrows, and progress uses a thin rounded bar. Appearance preview uses a checkerboard to show transparency while retaining the draft's actual panel style.

## Do's and Don'ts

### Do:

- **Do** preserve the compact Raycast panel and calm Linear settings direction.
- **Do** keep the toolbar's space reserved during hover and keyboard reveal.
- **Do** retain visible keyboard focus and honor reduced motion.
- **Do** keep the settings palette fixed while previewing configurable panel appearance.
- **Do** use labeled fields, restrained SVG icons and explicit Save/Back actions.
- **Do** extend dialogs through SC Compact tokens and Astryx component props, keeping wrapper focus visible alongside errors.
- **Do** reveal advanced controls when requested or required to correct validation.

### Don't:

- **Don't** recolor existing saved or partial legacy appearance when introducing fresh defaults.
- **Don't** let panel transparency reduce setup or settings readability.
- **Don't** obscure the answer with toolbar or composer overlays.
- **Don't** replace the confirmed charcoal system with unrelated decorative styling or a new branding metaphor.
- **Don't** hide essential commands behind advanced disclosures or pointer-only access.
