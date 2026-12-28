# FocusFlow — Plan Smart. Study Better.

A polished, modern, fully responsive student productivity SaaS web application built with **HTML, CSS, and vanilla JavaScript** featuring a **3D + Glassmorphism** aesthetic in a dark navy, purple, lavender, and cyan palette (plus a refined frosted-pearl light mode).

> **Powered by Three.js (local offline bundle) · Zero paid APIs · Zero build step required · 100% browser `localStorage` persistence**

## Features

1. **Interactive 3D Study Universe Dashboard** — Personalized greeting, live date & ticking clock, **Futuristic 3D Spatial Clock** (analog + digital), **Three.js Study Universe** featuring a holographic crystal planet surrounded by 4 clickable orbiting planets (**Tasks, Goals, Focus, Progress**) with raycast hover tooltips, circular daily goal ring, animated KPI count-up cards, upcoming tasks, mini focus launcher, recent notes, and unified **Recent Activity** feed.
2. **Task Manager** — Add, edit, complete (with animated pop check), and delete tasks (with Undo toast), subject tags, **3D-inspired glowing priority orbs**, due dates, search, multi-filters, sorting, and bulk clear completed.
3. **Study Planner** — Switch seamlessly between **By Date (Week Grid)** with previous/next week navigation and **By Subject (Kanban Board)** with per-subject progress bars and quick-add buttons.
4. **Holographic Focus Timer** — Accurate 25-minute Pomodoro timer (plus 5m Short Break, 15m Long Break, and custom duration) with Start, Pause, Reset, animated SVG ring, **Three.js glowing 3D energy vortex backdrop**, reactive **Focus Mode** environment shift, **completion shockwave burst**, subject/task linking, mutable Web Audio chime, live tab countdown, and automatic session logging.
5. **Progress Tracker** — Creative **Progress Constellation** (subjects orbiting your mastery core), interactive 7-day SVG bar chart, Time by Subject donut chart, Subject Task Progress bars, and recent session log.
6. **Study Notes** — Create, edit, pin/unpin, tag by subject, search, save, and delete notes with live word count and updated timestamps.
7. **Nova 3D Holographic Companion** — Floating Three.js AI guide docked in the corner with blinking luminous eyes, cursor-tracking gaze, Focus Mode aura shift, context-aware study tips, and quick actions.
8. **Spatial Interactions & Dark/Light Mode** — Mouse-following volumetric spotlight, ambient Three.js particle galaxy with scroll parallax, magnetic button hover sheen, cursor-tracked 3D card tilt with specular glare, sliding sidebar nav pill, 3D perspective view transitions, scroll reveals, and `prefers-reduced-motion` support.

## Project Structure

```text
FocusFlow/
├── index.html       # Semantic SPA shell, accessible navigation, modal & toast regions
├── style.css        # Design tokens, dark/light glassmorphism, 3D float animations, responsive layout
├── script.js        # App orchestrator: routing, state sync, events, modals & keyboard shortcuts
├── js/
│   ├── vendor/
│   │   └── three.min.js  # Bundled Three.js r128 (works offline & on file://)
│   ├── scene3d.js        # Three.js engine: ambient particles, hero crystal planet & timer vortex
│   ├── utils.js          # HTML escaping, date helpers, SVG icons, toasts, Web Audio chime
│   ├── storage.js        # localStorage persistence, seed data, analytics selectors, JSON backup export
│   ├── charts.js         # Interactive SVG bar chart, subject donut chart & progress ring
│   ├── timer.js          # Pomodoro timer engine with drift-free timestamp countdown
│   └── views.js          # View renderers for all 6 sections + Recent Activity & CSS 3D fallback
└── README.md
```

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt + 1` – `Alt + 6` | Switch views (Dashboard → Notes) |
| `Alt + T` | Toggle Dark / Light theme |
| `N` | Open New Task dialog |
| `Space` | Start / Pause timer (while on Focus Timer view) |
| `Esc` | Close modal or mobile navigation drawer |

## How to Run Locally

### Option 1 — Open Directly (Instant)
Double-click `index.html` in your file explorer to open FocusFlow in any modern browser. Because it uses classic ordered scripts (no ES module CORS restrictions), every feature works directly over `file://`.

### Option 2 — Local HTTP Server (Recommended for Portfolio Testing)
Run any of these commands inside the `FocusFlow` folder:

```bash
# Python 3
python -m http.server 5500

# Node.js (npx)
npx serve -l 5500
```

Then visit `http://localhost:5500` in your browser.

### Option 3 — VS Code Live Server
Open the `FocusFlow` folder in VS Code, right-click `index.html`, and select **Open with Live Server**.

## Accessibility & Privacy

- Semantic landmarks, ARIA labels/roles, focus-visible outlines, skip-to-content link, and `aria-live` toast announcements.
- Respects `prefers-reduced-motion` and system color scheme preference on first visit.
- All data stays strictly in your browser's `localStorage` (`focusflow_state_v1`) with JSON export and demo-data restore in Preferences. No private data or credentials are exposed or transmitted.
