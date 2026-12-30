# ExoKortex design

A change found in a repository is a frame on a contact sheet. The person marks it in red. A frame is never a portfolio piece.

Values live in `src/styles/tokens.css`. This file says how to use them.

## Colour

- **Table and glass** (`--table`, `--glass`): the cool page and the panels on it.
- **Film** (`--film`): strips, the sidebar, the mobile bar, scan steps, and toasts.
- **Grease red** (`--grease`): only for a person's decision. Approve, Review, "Needs you", the marks, and the landing page action. Text on it is `--grease-ink`, never white.
- **Solid** (`--solid`): every other main button and the selected tab.
- **Maroon** (`--danger`): deleting and failures. It stays apart from the red pencil.
- Dark theme is the same table with the light turned down. Light, dark, and system are the only choices.

Text keeps at least 4.5:1 contrast. Large text keeps 3:1.

## Type

Familjen Grotesk, self-hosted in `src/fonts` with its licence. Monospace is only for commits, paths, and key hints. No uppercase labels above headings.

## Shape

Panels have a 4px radius, dialogs 8px, and buttons are pills. Shadows appear only on dialogs and toasts. Panels are not nested.

## Parts

- `Frame`, `BlankFrame`, `Strip` (`src/ui/Film.tsx`): the same repository name always gives the same colour and drawing. A circle means approved. A cross means rejected.
- `changeOutcome` (`src/status.ts`): the one place that names what happened to a change. Use it instead of raw status values.
- `ScanSteps`: Check, Scout, Analyst, Curator, with done, active, failed, or not reached.
- `ConfirmDialog`: for anything that deletes or that writes to GitHub outside an approval.
- `EmptyState`: a blank strip, what will appear, and one action.

## Motion

The pencil mark draws itself once. Everything else is a short state change. Reduced motion shows the finished state.

## Words

Say what happened and what to do next. Errors never show a raw exception. Example projects are labelled as examples.
