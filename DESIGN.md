---
name: NutriBalance
description: Warm editorial identity for the public site, and a calendar-standard consulting-room workspace for Mauricio Pelozo.
colors:
  forest: "#173f35"
  forest-hover: "#225647"
  ivory: "#f6f3eb"
  paper: "#fffefa"
  ink: "#243b33"
  muted: "#5c6c62"
  line: "#d8dfd5"
  sage: "#e8eee3"
  clay: "#955e44"
  error: "#983e31"
  white: "#ffffff"
  workspace-bg: "#f4f5ef"
  field-line: "#b9c5b8"
  status-green-bg: "#e3ece0"
  status-green-text: "#315b3c"
  status-amber-bg: "#f3e8d5"
  status-amber-text: "#745025"
  panel-blue: "#1a5fd6"
  panel-blue-hover: "#154fb4"
  panel-blue-soft: "#e8f0fd"
  panel-blue-ink: "#123f86"
  panel-ground: "#f1f3f6"
  panel-surface: "#ffffff"
  panel-hover: "#f4f6f9"
  panel-line: "#e1e5eb"
  panel-line-soft: "#edf0f4"
  panel-field-line: "#c9d0da"
  panel-ink: "#1b2330"
  panel-ink-soft: "#3a4556"
  panel-muted: "#5a6577"
  panel-now: "#d93025"
  panel-danger: "#b3261e"
  panel-danger-soft: "#fdeceb"
  panel-danger-line: "#f1b8b3"
  panel-danger-ink: "#7d1a14"
  panel-selection: "#cddffb"
  panel-avatar: "#dbe6f8"
  status-pending: "#e9a800"
  status-pending-bg: "#fff5d9"
  status-pending-line: "#f0cb63"
  status-pending-ink: "#654900"
  status-confirmed-bg: "#e5eefd"
  status-confirmed-line: "#9cbdf5"
  status-attended: "#1e8e3e"
  status-attended-bg: "#e4f4e8"
  status-attended-line: "#95cfa4"
  status-attended-ink: "#185b2c"
  status-cancelled: "#9aa3b0"
  status-cancelled-bg: "#f2f3f5"
  status-cancelled-line: "#d6dae0"
typography:
  display:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "clamp(54px,5.8vw,88px)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-.035em"
  headline:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "clamp(36px,4.2vw,58px)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "-.035em"
  workspace-title:
    fontFamily: "'Manrope', sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-.035em"
  body:
    fontFamily: "'Manrope', sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  button:
    fontFamily: "'Manrope', sans-serif"
    fontSize: "14px"
    fontWeight: 600
  field-label:
    fontFamily: "'Manrope', sans-serif"
    fontSize: "13px"
    fontWeight: 600
  wordmark:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "34px"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-.04em"
  signature:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "clamp(72px,7.4vw,106px)"
    fontWeight: 400
    lineHeight: 0.96
    letterSpacing: "-.04em"
  panel-title:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
  panel-appointment-name:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
  panel-heading:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.3
  panel-body:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  panel-label:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
  panel-time:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "\"tnum\" 1"
  panel-caption:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  panel-micro:
    fontFamily: "'Figtree', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  control: "5px"
  panel: "12px"
  badge: "4px"
  panel-pill: "999px"
  panel-card: "10px"
  panel-control: "7px"
  panel-event: "6px"
  panel-dialog: "16px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
  "24": "96px"
components:
  button-primary:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.white}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 22px"
  button-primary-hover:
    backgroundColor: "{colors.forest-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.forest}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 22px"
  button-secondary-hover:
    backgroundColor: "{colors.sage}"
  text-link:
    backgroundColor: "transparent"
    textColor: "{colors.forest}"
    typography: "{typography.button}"
    padding: "0"
  input-public:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "11px 12px"
    height: "48px"
  workspace-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "25px"
  public-navigation:
    textColor: "{colors.ink}"
  wordmark:
    textColor: "{colors.forest}"
    typography: "{typography.wordmark}"
  status-green:
    backgroundColor: "{colors.status-green-bg}"
    textColor: "{colors.status-green-text}"
    rounded: "{rounded.badge}"
    padding: "6px 9px"
  status-amber:
    backgroundColor: "{colors.status-amber-bg}"
    textColor: "{colors.status-amber-text}"
    rounded: "{rounded.badge}"
    padding: "6px 9px"
  signature-panel:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
    padding: "30px"
  panel-button-primary:
    backgroundColor: "{colors.panel-blue}"
    textColor: "{colors.white}"
    typography: "{typography.panel-label}"
    rounded: "{rounded.panel-pill}"
    padding: "8px 16px"
    height: "40px"
  panel-button-primary-hover:
    backgroundColor: "{colors.panel-blue-hover}"
  panel-button-outline:
    backgroundColor: "{colors.panel-surface}"
    textColor: "{colors.panel-ink-soft}"
    typography: "{typography.panel-label}"
    rounded: "{rounded.panel-pill}"
    padding: "8px 16px"
    height: "40px"
  panel-button-outline-hover:
    backgroundColor: "{colors.panel-hover}"
  panel-button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.panel-blue}"
    typography: "{typography.panel-label}"
    rounded: "{rounded.panel-pill}"
    padding: "8px 12px"
  panel-button-ghost-hover:
    backgroundColor: "{colors.panel-blue-soft}"
  panel-button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.panel-danger}"
    typography: "{typography.panel-label}"
    rounded: "{rounded.panel-pill}"
    padding: "8px 12px"
  panel-button-danger-hover:
    backgroundColor: "{colors.panel-danger-soft}"
  panel-create:
    backgroundColor: "{colors.panel-surface}"
    textColor: "{colors.panel-ink}"
    rounded: "{rounded.panel-dialog}"
    padding: "0 22px 0 16px"
    height: "52px"
  panel-card:
    backgroundColor: "{colors.panel-surface}"
    textColor: "{colors.panel-ink}"
    rounded: "{rounded.panel-card}"
    padding: "20px 22px"
  panel-input:
    backgroundColor: "{colors.panel-surface}"
    textColor: "{colors.panel-ink}"
    typography: "{typography.panel-body}"
    rounded: "{rounded.panel-control}"
    padding: "9px 12px"
    height: "42px"
  panel-nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.panel-ink-soft}"
    rounded: "{rounded.panel-pill}"
    padding: "0 14px"
    height: "42px"
  panel-nav-item-current:
    backgroundColor: "{colors.panel-blue-soft}"
    textColor: "{colors.panel-blue-ink}"
  status-chip-pending:
    backgroundColor: "{colors.status-pending-bg}"
    textColor: "{colors.status-pending-ink}"
    rounded: "{rounded.panel-pill}"
    padding: "3px 11px 3px 9px"
  status-chip-confirmed:
    backgroundColor: "{colors.status-confirmed-bg}"
    textColor: "{colors.panel-blue-ink}"
    rounded: "{rounded.panel-pill}"
    padding: "3px 11px 3px 9px"
  status-chip-attended:
    backgroundColor: "{colors.status-attended-bg}"
    textColor: "{colors.status-attended-ink}"
    rounded: "{rounded.panel-pill}"
    padding: "3px 11px 3px 9px"
  status-chip-cancelled:
    backgroundColor: "{colors.status-cancelled-bg}"
    textColor: "{colors.panel-muted}"
    rounded: "{rounded.panel-pill}"
    padding: "3px 11px 3px 9px"
  day-event-confirmed:
    backgroundColor: "{colors.panel-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.panel-event}"
    padding: "4px 10px"
  day-event-pending:
    backgroundColor: "{colors.status-pending-bg}"
    textColor: "{colors.status-pending-ink}"
    rounded: "{rounded.panel-event}"
    padding: "4px 10px"
  day-event-attended:
    backgroundColor: "{colors.status-attended-bg}"
    textColor: "{colors.status-attended-ink}"
    rounded: "{rounded.panel-event}"
    padding: "4px 10px"
  day-event-cancelled:
    backgroundColor: "{colors.status-cancelled-bg}"
    textColor: "{colors.panel-muted}"
    rounded: "{rounded.panel-event}"
    padding: "4px 10px"
---

# Design System: NutriBalance

## Overview

NutriBalance has two visual worlds that never borrow from each other. The public site is a warm editorial consultation; the professional workspace is a consulting-room calendar. The split is deliberate: the professional asked that the panel not look like the landing, and the panel was rebuilt as the category standard (calendar on the left, the selected appointment on the right) held to Google Calendar's level of craft.

**Creative North Star (public site): "A warm editorial consultation"**

NutriBalance pairs a personal, typographic identity with clear working surfaces. The approved direction is warm, editorial and professional: forest fields, ivory space, restrained clay accents and serif headlines carry Mauricio Pelozo's identity without a portrait or invented credentials. This north-star phrase describes the implemented direction; it is not a separate claim of an approved visual concept image.

The public site uses generous space, large type and alternating open and filled sections. Motion supports state changes and one restrained signature entrance; the system respects reduced-motion preferences.

**Creative North Star (professional workspace): "The consulting-room calendar"**

A working day laid out in plain sight: the hours, each appointment's state and the next patient are always readable at a glance. The workspace opens on today's hour grid with a red line at the current time, and the next appointment is already selected in a side panel with the actions it allows. Everything else (the agenda range, patients, the clinical record, settings) is reached from a calm white sidebar. The feel is clear and dependable: blue pill buttons, white cards with a soft ambient shadow, no surprises. Expression is spent on precision rather than decoration.

The workspace covers `/panel` (Hoy, Agenda, Pacientes, Ficha, Configuración and their dialogs) plus the professional access screens `/ingresar` and `/activar-cuenta`. Its styles live in `app/styles/consultorio.css`, scoped under `.cs`, `.cs-auth` and `.cs-connection`. The older `.app` workspace styles in `workspace.css` and `workspace-legacy.css` now serve only the `/demo-profesional` prototype.

This document is a source extraction from `app/styles/{tokens,foundation,fonts,public,workspace,consultorio}.css`, shared components and the stylesheet import order. The panel was also checked in a browser against fictitious data at 1440×900 and 375×812. The approved editorial direction for the public site is recorded in `docs/rediseno-editorial.md`.

**Key Characteristics:**

- Public: forest and ivory establish the identity; clay marks emphasis and keyboard focus; Source Serif 4 carries expression and Manrope carries controls.
- Public: flat paper panels, fine borders and measured density support readable tasks; a text wordmark establishes identity without a photograph.
- Workspace: one blue (#1a5fd6) for every primary action, the selected nav item and confirmed appointments.
- Workspace: four fixed status colors (pending amber, confirmed blue, attended green, cancelled grey) that always come with a written label.
- Workspace: Figtree throughout, with tabular numerals on every time, date and measurement.
- Workspace: white cards on a cool grey ground, a soft ambient shadow, and pill-shaped controls.

## Colors

The public palette combines a deep forest anchor with warm pale surfaces and subdued natural accents. The workspace palette is a cool, neutral calendar ground with a single blue action color and a fixed status vocabulary. Frontmatter values are normative; the names below describe their application.

### Primary

- **Forest:** public primary actions, wordmark, large public signature and booking surfaces.
- **Forest hover:** the shared public primary button's hover background and border.
- **Calendar Blue** (`panel-blue`): workspace primary buttons, links, the selected-day badge, focus rings, input focus, and confirmed appointment blocks. Hover deepens to **Calendar Blue Deep** (`panel-blue-hover`). **Selection Wash** (`panel-blue-soft`) fills the current nav item, active filters and notices; **Blue Ink** (`panel-blue-ink`) is the text on that wash.

### Secondary

- **Clay:** the public wordmark's point, editorial initials, small directional icons and keyboard focus. It is an accent rather than the main action fill.
- **Sage:** public secondary-button hover, request summary and supporting regions.
- **Now Red** (`panel-now`): only the current-time line in the day grid.
- **Cancel Red** (`panel-danger`): the text of "Cancelar turno" and the fill of the final "Confirmar cancelación" button; its soft wash (`panel-danger-soft`) backs error alerts and destructive hover.

### Tertiary: appointment status

Each status has a solid dot, a pale background, a line and an ink, used together:

- **Pending Amber** (`status-pending*`): unconfirmed web requests. Pending blocks use a dashed amber outline; the "solicitudes pendientes" banner and allergy callouts use the same pair.
- **Confirmed Blue** (`panel-blue`, `status-confirmed-*`): confirmed appointments. The block is solid blue with white text, the strongest mark on the grid.
- **Attended Green** (`status-attended*`): finished consultations, and the weight-loss delta in the clinical record.
- **Cancelled Grey** (`status-cancelled*`): cancelled appointments; the patient's name is also struck through.

### Neutral

- **Ivory:** the public page canvas; light text on forest surfaces.
- **Paper:** public request form, receipt, inputs.
- **Ink / Muted / Line:** public reading text, supporting copy and one-pixel divisions.
- **Field line:** the public input stroke, visibly stronger than section dividers.
- **Workspace background, status-green and status-amber pairs:** the legacy `/demo-profesional` prototype only.
- **Calendar Ground** (`panel-ground`): the workspace canvas behind every card.
- **Card White** (`panel-surface`): cards, sidebar, dialogs, inputs. **Hover Mist** (`panel-hover`) is the hover fill for rows and outline buttons.
- **Panel Line / Soft Line** (`panel-line`, `panel-line-soft`): card borders and inner dividers (hour rows, list rows). **Field Stroke** (`panel-field-line`) outlines inputs.
- **Selection and avatar tints** (`panel-selection`, `panel-avatar`): highlighted text and initials avatars.
- **Alert line and ink** (`panel-danger-line`, `panel-danger-ink`): the border and text of error alerts on the soft red wash.
- **Panel Ink / Soft Ink / Panel Muted** (`panel-ink`, `panel-ink-soft`, `panel-muted`): headings, body text and secondary text. Muted on white measures above 4.5:1.

Public invalid fields and error copy use error. Keep readable labels everywhere: a color alone never communicates appointment status.

**The Two Worlds Rule.** The public site and the professional workspace do not share palette, type or components. Forest, ivory, clay, sage and Source Serif never appear inside `.cs`; Calendar Blue and Figtree never appear on public pages.

**The One Blue Rule.** In the workspace, blue means "act here" or "confirmed". Don't use it for decoration, headings or illustrations.

**The Status Legend Rule.** The four status colors are fixed and always shown with their label (chip text, block text or the legend above the grid). Add no fifth status color.

## Typography

**Public display font:** Source Serif 4, with Georgia and serif fallbacks.
**Public body font:** Manrope, with a sans-serif fallback.
**Workspace font:** Figtree (self-hosted variable font, latin and latin-ext subsets, weights 300 to 900), with a system-ui fallback.

The serif is conversational and editorial; Manrope keeps public forms and navigation direct. Figtree is the workspace's single voice: friendly and round enough not to feel clinical, compact enough for dense rows. Source Serif 4 regular and italic and Manrope regular and semibold are self-hosted WOFF2 with `font-display: swap`; Figtree is `public/fonts/figtree-latin*.woff2`, also swap.

### Hierarchy

- **Display:** the frontmatter display role governs the desktop public hero. At the public tablet breakpoint it becomes 65px; at the single-column breakpoint it uses `clamp(50px,9vw,76px)`; at the narrow breakpoint it is 49px.
- **Headline:** used in public approach, encounters and FAQ sections. Request, booking, closing and access headings have their own source-defined sizes.
- **Workspace title (legacy):** governs the `/demo-profesional` prototype's headings only.
- **Body:** the public body baseline. Public lead copy uses 16px/1.9; hero copy is capped at 465px.
- **Labels and buttons:** Manrope semibold distinguishes public controls and field labels.
- **Wordmark and Signature:** public serif identity roles; they do not govern workspace headings.
- **Panel title:** the top-bar title ("Domingo, 29 de noviembre de 2026", "Agenda"), 18px on mobile.
- **Panel appointment name:** the selected patient in the day's side panel. The patient record uses 22px; dialog titles 20px.
- **Panel heading:** card headings (Historia clínica, Historial de consultas, Perfil).
- **Panel body:** default reading size. Clinical notes cap near 70ch and preserve line breaks.
- **Panel label:** buttons, nav items, field labels and filters.
- **Panel time:** appointment times in the agenda list and the patient's weight. The hour column of the day grid uses the caption size; event blocks use 14px bold names over 13px times.
- **Panel caption:** phone numbers, secondary lines, legend and hints.
- **Panel micro:** the hour gutter, count badge, measurement labels and visit-date month.

**The Two Reading Modes Rule.** On public pages, use serif headlines and sans-serif operational text; preserve serif identity in the wordmark.

**The Tabular Time Rule.** Every time, date, phone number, DNI and measurement in the workspace uses tabular numerals, so columns line up when you scan the day.

## Layout

Root spacing uses the frontmatter's source-defined scale. Do not round deliberate component measurements to a fabricated universal grid.

**Public site.** Header, main and footer share a maximum width of 1360px with desktop side padding of 48px, then 32px and 24px at the public breakpoints. The desktop hero uses unequal columns (`1.32fr` and `.8fr`) with a 64px gap. Public breakpoints are 1100px, 800px and 480px. At 800px the hero, request and main explanatory regions become single-column and in-page header links hide. At 480px the hero action spans the width and request field pairs stack.

**Workspace shell.** A 256px white sidebar (brand, "Nuevo paciente" button, nav, profile and sign-out at the foot) sits beside a sticky 68px top bar on a translucent ground. Content padding is 24px 28px. On the Hoy screen the top bar holds the day navigation: a "Hoy" pill, previous/next arrows and the long date.

**Hoy.** Two columns: the day grid (fluid) and a 360px sticky side panel (320px under 1180px). The grid runs from 8 to 20 h, extending to fit earlier or later appointments, at 64px per hour with a dashed half-hour rule. Blocks are positioned by start and end time; overlapping appointments split into lanes. Blocks shorter than 38px show a single line; blocks of 60px or more also show the status word. The side panel stacks the selected appointment, the pending-requests banner and "Pacientes a mano".

**Agenda.** A single card: segmented period control (Hoy / 7 días / 30 días), the Desde and Hasta dates, a total on the right, then status filter chips. Results are grouped by day under a round day-number badge (blue for today). Rows use fixed columns (time 76px, person, status 130px, actions 440px) so chips and buttons align from row to row.

**Pacientes.** A search-first toolbar (pill search on the grey ground, total, "Nuevo paciente"), then a table inside a scrollable region. The table is a size container: under 640px of its own width it becomes stacked cards with inline labels.

**Ficha.** A 340px sticky left column (patient card and Historia clínica) beside the consultation history (300px under 1180px, stacked under 960px). The history is a vertical timeline: a 64px date badge on a 2px rail, then the visit body.

**Configuración.** A 760px column of section cards, each a definition list of label and value rows (200px label column, stacked on mobile).

**Access screens.** A centered 440px card on the calendar ground, with the brand and "Volver al sitio" above and the disclosure line below.

**Workspace breakpoints.** At 1180px the side panel and record column narrow and agenda actions wrap under the person. At 960px Hoy and Ficha stack (grid first). At 820px the sidebar becomes an off-canvas drawer (280px, scrim, Escape closes, content made inert, focus returns to the menu button). At 560px the day title wraps under the controls, form grids become one column and dialog actions fill the width.

`workspace-legacy.css` retains prototype layout and supporting styles and is imported before the current layers. Some of its selectors are global (`main`, `h1`–`h3`, `p`, `label`, `table`, `td`), so workspace rules reset these explicitly under `.cs`. Do not copy its visual treatments into new surfaces.

## Elevation & Depth

**Public site.** Primary content is flat: sections use tonal contrast and fine rules; paper on ivory supplies separation. The forest signature is an opaque field, not a floating card. Compatibility styles retain a modal shadow (`0 25px 100px #12352533`) for dialog stacking only.

**Workspace.** Lightly lifted. Cards rest on the grey ground with a soft ambient shadow and lift further on interaction:

- **Rest** (`0 1px 2px rgb(27 35 48 / 6%), 0 1px 3px rgb(27 35 48 / 5%)`): every card, the calendar and the agenda panel.
- **Lift** (`0 2px 6px rgb(27 35 48 / 10%), 0 8px 24px rgb(27 35 48 / 10%)`): hovered or selected day blocks, the access card and the mobile drawer.
- **Create** (`0 1px 3px rgb(27 35 48 / 16%), 0 4px 10px rgb(27 35 48 / 8%)`): the "Nuevo paciente" button in the sidebar, the only floating control.
- **Dialog** (`0 12px 40px rgb(27 35 48 / 24%), 0 2px 8px rgb(27 35 48 / 12%)`) over a `rgb(27 35 48 / 42%)` backdrop.

**The Flat Content Rule.** On public pages, keep content panels flat; reserve overlay depth for dialog layers.

**The Ambient Shadow Rule.** In the workspace, shadows always have a vertical offset and a soft blur. No colored glows and no hard offset shadows. The selected day block is marked by a 2px ink ring over a white gap, not by color alone.

## Shapes

**Public site.** Controls use the control radius; panels use the panel radius; status badges use the badge radius. Public editorial filled sections are nearly square (2px); the signature panel has a distinctive `2px 2px 50px 2px` outline. One-pixel strokes define panels, fields and rows; the public field stroke is stronger than the line token.

**Workspace.** Soft and round: every button, nav item, filter, chip, segmented control and the search field is a full pill. Cards use the card radius, inputs and choice rows the control radius, day blocks the event radius, and dialogs plus the "Nuevo paciente" button the dialog radius. Avatars, status dots and the day-number badge are circles. Borders are 1px; pending blocks are the only dashed outline.

## Components

### Buttons

**Public.** Clear, restrained controls. Primary buttons use forest with white text, the control radius and a 48px minimum height; hover uses forest-hover without a lift. Secondary buttons are transparent with a line stroke; hover uses sage. Text actions are underlined with a 44px minimum height. Keyboard focus uses a 3px clay outline with a 4px offset.

**Workspace.** Clear and dependable pills, 40px high (46px on access screens).

- **Primary:** Calendar Blue, white text, a 16px or 20px icon before the label. Hover deepens the blue and adds a faint blue shadow. Used once per context: Confirmar, Registrar consulta, Guardar, Ingresar.
- **Outline:** white with the field stroke and soft ink, for secondary and safe choices (Hoy, Conservar turno, Editar ficha, Cancelar in forms).
- **Ghost:** blue text with no fill, for navigation-like actions (Abrir ficha ↗, Ver página pública).
- **Danger:** red text with no fill ("Cancelar turno"), kept apart from the other actions (pushed right in the side panel). The final step in the confirmation dialog is a solid red button, and focus starts on "Conservar turno".
- **Icon buttons:** 40px circles (day arrows, refresh, close, menu) with an accessible name.
- Transitions are 160ms on background, border and shadow, with a `cubic-bezier(.2,.8,.2,1)` ease. Disabled is 50% opacity with a not-allowed cursor. The refresh icon spins while data loads.

### Chips

- **Status chip:** pill, an 8px dot and a 13px semibold label in the status ink on the status background.
- **Filter chip:** white pill with a line stroke; when pressed (`aria-pressed`) it takes the blue wash, a blue border and bold blue ink.
- **Segmented period control:** a grey pill track; the pressed option becomes a white pill with a small shadow.
- **Count badge:** amber pill next to "Agenda" in the nav, showing pending requests.

### Cards / Containers

- **Corner style:** card radius (10px).
- **Background:** Card White on Calendar Ground.
- **Shadow strategy:** Rest shadow (see Elevation & Depth).
- **Border:** 1px panel line; inner divisions use the soft line.
- **Internal padding:** 20px 22px (16px on mobile). Never nest a card inside a card.
- **Pending banner:** a full-width amber button-card ("N solicitudes pendientes · En los próximos 31 días") that opens the agenda filtered to pending. With no requests it turns into a quiet white card.
- **Alerts:** a soft red wash with a red border and dark red text, focusable and announced. **Notices** use the blue wash. **Success** messages use the green wash.

### Inputs / Fields

- **Style:** white, field-stroke border, control radius, 42px minimum height, 15px Figtree (16px on mobile to avoid zoom). Labels are always visible above, in 14px semibold soft ink; hints sit between the label and the field.
- **Focus:** blue border plus a 3px translucent blue ring.
- **Error:** shown only after interaction (`:user-invalid`): red border, faint red fill, and the label and hint turn red. `aria-invalid` is kept in sync by the dialog, and server errors appear as text under the field.
- **Search:** a pill on the grey ground with a leading icon, turning white on focus.
- **Password:** the field has an eye button to show or hide what was typed.
- **Forms in dialogs** group fields under small bold legends (Datos personales, Historia clínica, Mediciones, Consulta) separated by a soft line.

### Navigation

- **Sidebar items:** 42px pill rows, an icon and the label in soft ink. Hover uses Hover Mist. The current item has the blue wash, blue ink and bold weight, and is marked with `aria-current="page"`. Order: Hoy, Agenda, Pacientes, Configuración.
- **Brand:** a 34px blue rounded-square calendar mark beside "NutriBalance" in bold Figtree.
- **Mobile:** the sidebar becomes a drawer opened from a menu button in the top bar.
- **Public header:** the shared wordmark, modest 13px Manrope links that underline on hover, and the primary request action, preceded by a skip link.

### Day grid (signature component)

The workspace's defining component. An hour gutter (12px muted tabular labels) beside a track of 64px hour rows with a dashed half-hour rule. Appointments are buttons positioned by time: confirmed blocks are solid blue, pending ones amber with a dashed outline, attended ones pale green, cancelled ones grey with the name struck through. The selected block gets a 2px ink ring and the Lift shadow. The current time is a 2px red line with a 12px red dot at the gutter edge, refreshed every minute. A legend of the four states sits in the card header next to the day's count ("6 turnos · 1 por confirmar"). An empty day shows a centered note inside the grid instead of a blank track.

### Appointment side panel

"Próximo turno" (or "Turno seleccionado"), the patient name at 24px, a clock and the time range, the status chip, then contact lines (tap-to-call phone, mail link, or "Solicitud web, sin ficha asociada"), and the actions that status allows.

### Clinical record

A patient card (large avatar, name, age and DNI, contact, primary "Registrar consulta" and outline "Editar ficha"), then Historia clínica with allergies in an amber callout with a warning icon. The history shows a summary line (last weight, date and the change since the previous visit, green when it goes down) above the timeline of visits. Each visit has a date badge (day number, short month, year), the reason, measurement tiles (grey tiles with label and tabular value) and the clinical notes.

### Dialogs

Native modal `<dialog>`: 16px radius, sticky title row with an h1 and a round close button, a scrolling body that does not move the page behind it, and a sticky action bar (Cancelar or Volver outline on the left of the primary). The entrance fades and rises 8px over 200ms via `@starting-style`; with reduced motion it only fades.

### Feedback

- **Loading:** shimmer skeleton bars (`aria-busy` on the content; static under reduced motion). The day grid dims while another day loads.
- **Toast:** dark slate, bottom-left, green check icon, rises in over 220ms and clears after 5 seconds.

### Signature Composition (public)

The forest signature panel carries “A tu ritmo,” fine pale divisions and Mauricio Pelozo's name. It is typography, not an implied portrait, credential seal or testimonial. On desktop, without reduced motion, the panel has an 800ms ease-out clip-path entrance. The global reduced-motion rule removes animations, transitions and smooth scrolling.

## Do's and Don'ts

### Do:

- **Do** keep public pages on forest, ivory, paper, ink, muted, line, sage and clay, with Source Serif 4 for expression and Manrope for controls.
- **Do** build every new workspace screen inside `.cs` with the `--cs-*` variables and Figtree, and start from today's agenda when deciding what a professional sees first.
- **Do** pair every status color with its written label, and use the four fixed status colors for appointment state only.
- **Do** keep one blue primary action per context and set destructive actions apart, behind a confirmation dialog whose focus starts on the safe choice.
- **Do** use tabular numerals for times, dates, phones, DNI and measurements.
- **Do** keep visible labels, show field errors only after interaction, and keep keyboard focus (2px blue outline, 2px offset) and reduced-motion support.
- **Do** give every async view a skeleton, an empty state that offers the next action, and an error with a retry.
- **Do** preserve the typographic identity of Mauricio Pelozo and the academic disclosure ("Solo datos ficticios.").

### Don't:

- **Don't** bring landing elements into the workspace: no forest, ivory, clay, serif headings or marketing slogans ("Más tiempo para acompañar").
- **Don't** add generic SaaS dashboard furniture to the panel: hero-metric tiles, progress rings or rows of identical icon cards.
- **Don't** add a colored bar down one side of a rounded card or block; status shows through fill, border, dot and label.
- **Don't** use hard offset or glowing shadows, gradient text, or emoji as icons; icons come from Lucide at one stroke weight.
- **Don't** add an unauthorized portrait, fabricated credentials, testimonials or claimed outcomes.
- **Don't** turn every open editorial region of the public site into a rounded, shadowed card.
- **Don't** describe a requested time preference as a guaranteed appointment; its pending state must stay legible.
- **Don't** claim browser verification against the live API: the workspace was reviewed with fictitious data, and the public site from source and build only.
