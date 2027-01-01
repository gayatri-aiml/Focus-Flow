/**
 * FocusFlow Views Module
 * Renders Dashboard, Task Manager, Study Planner, Focus Timer, Progress Tracker, and Notes.
 */
(function (global) {
  'use strict';

  const FF = (global.FocusFlow = global.FocusFlow || {});
  const {
    icon,
    escapeHtml,
    todayISO,
    addDaysISO,
    startOfWeekISO,
    parseISO,
    formatShortDate,
    formatRelativeTime,
    formatClock,
    getGreeting,
    countWords,
    isTouch
  } = FF.utils;

  const {
    getSubject,
    getFocusMinutesOnDate,
    getCompletedTasksOnDate,
    computeStreak,
    getWeeklyActivity,
    getSubjectBreakdown
  } = FF.storage;

  const { renderWeeklyBarChart, renderSubjectDonut, renderProgressRing } = FF.charts;

  /**
   * Reusable floating 3D glassmorphism workspace illustration (CSS + SVG)
   * Pure vector/3D-transform scene that adapts to dark & light themes seamlessly.
   */
  function renderHero3DScene(completionPct, focusToday, pendingCount) {
    return `
      <div class="scene-3d" aria-hidden="true">
        <div class="scene-glow scene-glow-1"></div>
        <div class="scene-glow scene-glow-2"></div>

        <!-- Orbital Rings -->
        <svg class="scene-orbit" viewBox="0 0 320 260" fill="none">
          <defs>
            <linearGradient id="orbitGradA" x1="0" y1="0" x2="320" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.9" />
              <stop offset="50%" stop-color="#c4b5fd" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#7c3aed" stop-opacity="0.9" />
            </linearGradient>
          </defs>
          <ellipse cx="160" cy="130" rx="132" ry="62" stroke="url(#orbitGradA)" stroke-width="1.6" stroke-dasharray="10 8" transform="rotate(-16 160 130)" opacity="0.7" />
          <ellipse cx="160" cy="130" rx="108" ry="48" stroke="#22d3ee" stroke-opacity="0.28" stroke-width="1.2" transform="rotate(22 160 130)" />
        </svg>

        <!-- Main Frosted 3D Glass Card -->
        <div class="glass-prism prism-main">
          <div class="prism-header">
            <span class="prism-dot dot-purple"></span>
            <span class="prism-dot dot-lavender"></span>
            <span class="prism-dot dot-cyan"></span>
            <span class="prism-pill-label">Today</span>
          </div>
          <div class="prism-body">
            <div class="prism-ring-wrap">
              <svg viewBox="0 0 72 72">
                <defs>
                  <linearGradient id="prismRingG" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#22d3ee" />
                    <stop offset="100%" stop-color="#7c3aed" />
                  </linearGradient>
                </defs>
                <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(196,181,253,0.18)" stroke-width="7" />
                <circle
                  cx="36" cy="36" r="28"
                  fill="none"
                  stroke="url(#prismRingG)"
                  stroke-width="7"
                  stroke-linecap="round"
                  stroke-dasharray="175.93"
                  stroke-dashoffset="${(175.93 * (1 - Math.min(100, completionPct) / 100)).toFixed(1)}"
                  transform="rotate(-90 36 36)"
                />
              </svg>
              <strong>${completionPct}%</strong>
            </div>
            <div class="prism-bars">
              <div class="prism-task-row is-done"><span class="prism-check"></span><i style="width:86%"></i></div>
              <div class="prism-task-row is-done"><span class="prism-check"></span><i style="width:68%"></i></div>
              <div class="prism-task-row"><span class="prism-check"></span><i style="width:76%"></i></div>
            </div>
          </div>
        </div>

        <!-- Floating 3D Focus Orb -->
        <div class="floating-orb-3d">
          <div class="orb-inner-sheen"></div>
        </div>

        <!-- Secondary Floating Glass Cards -->
        <div class="glass-prism prism-chip prism-chip-top">
          <span class="chip-icon">${icon('timer')}</span>
          <div>
            <small>Focused</small>
            <strong>${focusToday}m</strong>
          </div>
        </div>

        <div class="glass-prism prism-chip prism-chip-bottom">
          <span class="chip-icon chip-cyan">${icon('sparkles')}</span>
          <div>
            <small>Queue</small>
            <strong>${pendingCount} left</strong>
          </div>
        </div>

        <!-- Micro Satellite Spheres -->
        <span class="micro-sphere ms-1"></span>
        <span class="micro-sphere ms-2"></span>
        <span class="micro-sphere ms-3"></span>
      </div>
    `;
  }

  function renderTaskRow(task, state, opts) {
    const options = opts || {};
    const subject = getSubject(state, task.subjectId);
    const today = todayISO();
    const isOverdue = !task.completed && task.dueDate && task.dueDate < today;
    const priorityLabel = task.priority === 'high' ? 'High' : task.priority === 'low' ? 'Low' : 'Medium';

    return `
      <li class="task-row ${task.completed ? 'is-completed' : ''}" data-task-id="${escapeHtml(task.id)}">
        <button
          type="button"
          class="task-check ${task.completed ? 'is-checked' : ''}"
          data-action="toggle-task"
          data-id="${escapeHtml(task.id)}"
          aria-pressed="${task.completed}"
          aria-label="${task.completed ? 'Mark task incomplete' : 'Mark task complete'}: ${escapeHtml(task.title)}"
        >
          ${task.completed ? icon('check') : ''}
        </button>

        <div class="task-main">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <div class="task-meta">
            <span class="subject-tag" style="--tag-color:${escapeHtml(subject.color)}">
              <span class="tag-dot"></span>${escapeHtml(subject.name)}
            </span>
            <span class="meta-chip ${isOverdue ? 'is-overdue' : ''}">
              ${icon('calendar')} ${escapeHtml(formatShortDate(task.dueDate))}
            </span>
            <span class="priority-badge priority-${escapeHtml(task.priority || 'medium')}">
              <span class="priority-orb" aria-hidden="true"></span>${priorityLabel}
            </span>
          </div>
        </div>

        ${options.compact
        ? `
          <button
            type="button"
            class="icon-btn icon-btn-ghost"
            data-action="focus-task"
            data-id="${escapeHtml(task.id)}"
            aria-label="Start focus session for ${escapeHtml(task.title)}"
            title="Focus on this task"
          >${icon('play')}</button>
        `
        : `
          <div class="task-actions">
            <button
              type="button"
              class="icon-btn icon-btn-ghost"
              data-action="focus-task"
              data-id="${escapeHtml(task.id)}"
              aria-label="Focus on ${escapeHtml(task.title)}"
              title="Launch in Focus Timer"
            >${icon('timer')}</button>
            <button
              type="button"
              class="icon-btn icon-btn-ghost"
              data-action="edit-task"
              data-id="${escapeHtml(task.id)}"
              aria-label="Edit ${escapeHtml(task.title)}"
              title="Edit task"
            >${icon('edit')}</button>
            <button
              type="button"
              class="icon-btn icon-btn-ghost icon-btn-danger"
              data-action="delete-task"
              data-id="${escapeHtml(task.id)}"
              aria-label="Delete ${escapeHtml(task.title)}"
              title="Delete task"
            >${icon('trash')}</button>
          </div>
        `
      }
      </li>
    `;
  }

  /* -------------------------------------------------------------
     1. DASHBOARD VIEW
  ------------------------------------------------------------- */
  function renderDashboard(ctx) {
    const { state, timerSnapshot } = ctx;
    const today = todayISO();
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    const completionPct = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const focusToday = getFocusMinutesOnDate(state, today);
    const goal = state.profile.dailyGoalMinutes || 120;
    const goalPct = Math.min(100, Math.round((focusToday / goal) * 100));
    const streak = computeStreak(state);
    const weekly = getWeeklyActivity(state);
    const weeklyMinutes = weekly.reduce((sum, d) => sum + d.minutes, 0);

    const priorityWeight = { high: 0, medium: 1, low: 2 };
    const upcoming = [...state.tasks]
      .filter((t) => !t.completed)
      .sort((a, b) => {
        const dateCmp = (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
        if (dateCmp !== 0) return dateCmp;
        return (priorityWeight[a.priority] ?? 1) - (priorityWeight[b.priority] ?? 1);
      })
      .slice(0, 5);

    const pinnedNotes = [...state.notes]
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 2);

    // Unified Recent Activity feed (completed tasks + focus sessions + updated notes)
    const activityItems = [];
    state.sessions.forEach((s) => {
      if (!s.completedAt) return;
      const sub = getSubject(state, s.subjectId);
      activityItems.push({
        type: 'session',
        ts: s.completedAt,
        color: sub.color,
        icon: 'timer',
        title: `Completed ${Number(s.durationMinutes) || 25}m focus session`,
        subtitle: sub.name
      });
    });
    state.tasks.forEach((t) => {
      if (!t.completed || !t.completedAt) return;
      const sub = getSubject(state, t.subjectId);
      activityItems.push({
        type: 'task',
        ts: t.completedAt,
        color: sub.color,
        icon: 'check-square',
        title: `Finished "${t.title}"`,
        subtitle: sub.name
      });
    });
    state.notes.forEach((n) => {
      if (!n.updatedAt) return;
      const sub = getSubject(state, n.subjectId);
      activityItems.push({
        type: 'note',
        ts: n.updatedAt,
        color: sub.color,
        icon: 'note',
        title: `Saved note "${n.title || 'Untitled Note'}"`,
        subtitle: sub.name
      });
    });
    activityItems.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
    const recentActivity = activityItems.slice(0, 5);

    return `
      <div class="view-stack">
        <!-- Hero Banner with Interactive Three.js 3D Crystal Planet -->
        <section class="hero-card glass-panel hero-futuristic">
          <div class="hero-copy">
            <span class="eyebrow-pill">
              <span class="eyebrow-dot"></span>
              Plan Smart. Study Better.
            </span>
            <h2 class="hero-title">${escapeHtml(getGreeting(state.profile.name))}.</h2>
            <p class="hero-subtitle">
              ${pendingTasks > 0
        ? `You have <strong>${pendingTasks}</strong> active task${pendingTasks === 1 ? '' : 's'} queued and <strong>${focusToday} min</strong> of deep focus logged today.${isTouch() ? '' : ' Move your cursor to orbit your Focus Core.'}`
        : 'Every task on your list is complete! Review your notes or schedule tomorrow’s study blocks.'
      }
            </p>
            <div class="hero-cta-row">
              <button type="button" class="btn btn-primary btn-magnetic" data-action="start-quick-focus">
                ${icon('play')}
                <span>${timerSnapshot.isRunning ? 'Resume Focus View' : 'Start 25-Min Focus'}</span>
              </button>
              <button type="button" class="btn btn-glass btn-magnetic" data-action="open-new-task">
                ${icon('plus')}
                <span>Add Task</span>
              </button>
            </div>
            <div class="hero-goal-strip glass-subtle">
              ${renderProgressRing(goalPct, 52, 6, 'Daily focus goal')}
              <div>
                <span class="hero-goal-label">Daily Study Goal</span>
                <strong>${focusToday} / ${goal} min focused</strong>
              </div>
              <span class="stat-pill stat-pill-cyan">${goalPct}%</span>
            </div>
          </div>
          <div class="hero-visual">
            <div id="hero-3d-host" class="hero-3d-host">
              ${renderHero3DScene(completionPct, focusToday, pendingTasks)}
            </div>
            <p class="universe-caption">Interactive Study Universe · ${isTouch() ? 'Tap a planet to open it' : 'Click orbiting planets to navigate'}</p>
          </div>
        </section>

        <!-- KPI Summary Grid -->
        <section class="kpi-grid" aria-label="Productivity overview">
          <article class="kpi-card glass-panel tilt-card reveal-item">
            <div class="kpi-top">
              <span class="kpi-icon kpi-cyan">${icon('check-square')}</span>
              <span class="kpi-trend">${completedTasks}/${totalTasks || 0}</span>
            </div>
            <p class="kpi-value"><span data-countup="${completionPct}">${completionPct}</span>%</p>
            <p class="kpi-label">Task Completion Rate</p>
            <div class="kpi-bar"><span style="width:${completionPct}%"></span></div>
          </article>

          <article class="kpi-card glass-panel tilt-card reveal-item">
            <div class="kpi-top">
              <span class="kpi-icon kpi-purple">${icon('timer')}</span>
              <span class="kpi-trend">Goal ${goal}m</span>
            </div>
            <p class="kpi-value"><span data-countup="${focusToday}">${focusToday}</span><small>m</small></p>
            <p class="kpi-label">Focused Today</p>
            <div class="kpi-bar kpi-bar-purple"><span style="width:${goalPct}%"></span></div>
          </article>

          <article class="kpi-card glass-panel tilt-card reveal-item">
            <div class="kpi-top">
              <span class="kpi-icon kpi-lavender">${icon('flame')}</span>
              <span class="kpi-trend">Active</span>
            </div>
            <p class="kpi-value"><span data-countup="${streak}">${streak}</span><small> day${streak === 1 ? '' : 's'}</small></p>
            <p class="kpi-label">Study Streak</p>
            <p class="kpi-footnote">${weeklyMinutes} min focused this week</p>
          </article>

          <article class="kpi-card glass-panel tilt-card reveal-item">
            <div class="kpi-top">
              <span class="kpi-icon kpi-sky">${icon('note')}</span>
              <span class="kpi-trend">${state.subjects.length} subjects</span>
            </div>
            <p class="kpi-value"><span data-countup="${state.notes.length}">${state.notes.length}</span></p>
            <p class="kpi-label">Saved Study Notes</p>
            <p class="kpi-footnote">${state.tasks.filter((t) => t.dueDate === today && !t.completed).length} tasks due today</p>
          </article>
        </section>

        <!-- Dashboard Main Split Grid -->
        <div class="dashboard-grid">
          <!-- Upcoming Tasks Card -->
          <section class="panel glass-panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Up Next</h3>
                <p class="panel-subtitle">Highest-priority tasks due soon</p>
              </div>
              <button type="button" class="link-btn" data-nav="tasks">
                View all ${icon('arrowRight')}
              </button>
            </div>
            ${upcoming.length
        ? `<ul class="task-list">${upcoming.map((t) => renderTaskRow(t, state, { compact: true })).join('')}</ul>`
        : `
              <div class="empty-state-compact">
                <div class="empty-icon">${icon('sparkles')}</div>
                <h4>All caught up!</h4>
                <p>Add your next study assignment to keep your week organized.</p>
                <button type="button" class="btn btn-glass btn-sm" data-action="open-new-task">${icon('plus')} Create Task</button>
              </div>
            `
      }
          </section>

          <!-- Weekly Activity & Mini Timer Column -->
          <div class="dashboard-side-col">
            <section class="panel glass-panel">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Weekly Focus</h3>
                  <p class="panel-subtitle">${weeklyMinutes} minutes in the last 7 days</p>
                </div>
                <button type="button" class="link-btn" data-nav="progress">
                  Analytics ${icon('arrowRight')}
                </button>
              </div>
              ${renderWeeklyBarChart(weekly, { compact: true })}
            </section>

            <section class="panel glass-panel mini-focus-card tilt-card">
              <div class="mini-focus-info">
                <span class="mini-focus-badge">${timerSnapshot.isRunning ? 'Session Live' : 'Ready to Focus'}</span>
                <div class="mini-focus-clock" id="mini-focus-clock">${formatClock(timerSnapshot.remainingSeconds)}</div>
                <p class="panel-subtitle">${escapeHtml(timerSnapshot.label)}</p>
              </div>
              <div class="mini-focus-actions">
                <button type="button" class="btn btn-primary btn-sm btn-magnetic" data-action="timer-toggle" id="mini-timer-toggle">
                  ${timerSnapshot.isRunning ? icon('pause') : icon('play')}
                  <span>${timerSnapshot.isRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button type="button" class="btn btn-glass btn-sm" data-nav="timer">Open</button>
              </div>
            </section>

            <!-- Futuristic 3D Spatial Clock -->
            <section class="panel glass-panel holo-clock-card tilt-card" aria-label="Live spatial clock">
              <div class="holo-clock-face" aria-hidden="true">
                <svg viewBox="0 0 100 100" class="holo-clock-svg">
                  <defs>
                    <linearGradient id="holoClockGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stop-color="#22d3ee" />
                      <stop offset="50%" stop-color="#3b82f6" />
                      <stop offset="100%" stop-color="#7c3aed" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(196,181,253,0.18)" stroke-width="2" stroke-dasharray="3 5" />
                  <circle cx="50" cy="50" r="39" fill="none" stroke="url(#holoClockGrad)" stroke-width="1.8" opacity="0.7" />
                  <line id="holo-hand-hour" x1="50" y1="50" x2="50" y2="28" stroke="#c4b5fd" stroke-width="3.2" stroke-linecap="round" />
                  <line id="holo-hand-min" x1="50" y1="50" x2="50" y2="20" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round" />
                  <line id="holo-hand-sec" x1="50" y1="52" x2="50" y2="15" stroke="#22d3ee" stroke-width="1.4" stroke-linecap="round" />
                  <circle cx="50" cy="50" r="3.4" fill="#22d3ee" />
                </svg>
              </div>
              <div class="holo-clock-meta">
                <span class="mini-focus-badge">Spatial Clock</span>
                <strong class="holo-digital" id="holo-clock-digital">--:--:--</strong>
                <span class="muted-text" id="holo-clock-period">Local System Time</span>
              </div>
            </section>
          </div>
        </div>

        <!-- Bottom Split: Recent Study Notes + Recent Activity Feed -->
        <div class="dashboard-bottom-grid">
          <section class="panel glass-panel reveal-item">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Recent Study Notes</h3>
                <p class="panel-subtitle">Pinned concepts and quick revision snippets</p>
              </div>
              <button type="button" class="link-btn" data-nav="notes">
                All notes ${icon('arrowRight')}
              </button>
            </div>
            ${pinnedNotes.length
        ? `
              <div class="notes-preview-grid">
                ${pinnedNotes
          .map((n) => {
            const sub = getSubject(state, n.subjectId);
            return `
                      <button type="button" class="note-preview-card glass-subtle tilt-card" data-action="open-note" data-id="${escapeHtml(n.id)}">
                        <div class="note-preview-top">
                          <span class="subject-tag" style="--tag-color:${escapeHtml(sub.color)}"><span class="tag-dot"></span>${escapeHtml(sub.name)}</span>
                          ${n.pinned ? `<span class="pin-indicator" title="Pinned">${icon('pin')}</span>` : ''}
                        </div>
                        <h4>${escapeHtml(n.title || 'Untitled Note')}</h4>
                        <p>${escapeHtml((n.body || 'Empty note').slice(0, 120))}${n.body && n.body.length > 120 ? '…' : ''}</p>
                        <span class="note-preview-time">Updated ${escapeHtml(formatRelativeTime(n.updatedAt))}</span>
                      </button>
                    `;
          })
          .join('')}
              </div>
            `
        : `<p class="muted-text">No notes saved yet. Open Study Notes to capture your first summary.</p>`
      }
          </section>

          <section class="panel glass-panel reveal-item" aria-label="Recent activity">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Recent Activity</h3>
                <p class="panel-subtitle">Live log across tasks, timer & notes</p>
              </div>
              <span class="stat-pill">${recentActivity.length} events</span>
            </div>
            ${recentActivity.length
        ? `
              <ul class="activity-feed">
                ${recentActivity
          .map(
            (a) => `
                  <li class="activity-item">
                    <span class="activity-icon" style="--act-color:${escapeHtml(a.color)}">${icon(a.icon)}</span>
                    <div class="activity-body">
                      <strong>${escapeHtml(a.title)}</strong>
                      <span>${escapeHtml(a.subtitle)} · ${escapeHtml(formatRelativeTime(a.ts))}</span>
                    </div>
                  </li>
                `
          )
          .join('')}
              </ul>
            `
        : `<p class="muted-text">Complete a task, timer session, or save a note to see activity here.</p>`
      }
          </section>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------
     2. TASK MANAGER VIEW
  ------------------------------------------------------------- */
  function renderTasks(ctx) {
    const { state, ui } = ctx;
    const filters = ui.taskFilters;
    const search = (filters.search || '').trim().toLowerCase();

    let filtered = state.tasks.filter((t) => {
      if (filters.status === 'active' && t.completed) return false;
      if (filters.status === 'completed' && !t.completed) return false;
      if (filters.subjectId !== 'all' && t.subjectId !== filters.subjectId) return false;
      if (filters.priority !== 'all' && t.priority !== filters.priority) return false;
      if (search) {
        const subName = getSubject(state, t.subjectId).name.toLowerCase();
        if (!t.title.toLowerCase().includes(search) && !subName.includes(search)) return false;
      }
      return true;
    });

    const pWeight = { high: 0, medium: 1, low: 2 };
    filtered.sort((a, b) => {
      if (filters.sort === 'priority') {
        return (pWeight[a.priority] ?? 1) - (pWeight[b.priority] ?? 1) || (a.dueDate || '').localeCompare(b.dueDate || '');
      }
      if (filters.sort === 'newest') {
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      // Default: due date ascending, incomplete first
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });

    const total = state.tasks.length;
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    const doneCount = total - activeCount;

    return `
      <div class="view-stack">
        <!-- Quick Add Composer -->
        <section class="panel glass-panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Add a Study Task</h2>
              <p class="panel-subtitle">Capture assignments, readings, or exam prep right into your workflow</p>
            </div>
            <div class="task-stat-pills">
              <span class="stat-pill">${activeCount} active</span>
              <span class="stat-pill stat-pill-cyan">${doneCount} done</span>
            </div>
          </div>
          <form class="quick-task-form" id="inline-task-form" autocomplete="off">
            <div class="field field-grow">
              <label for="inline-task-title" class="sr-only">Task title</label>
              <input id="inline-task-title" name="title" type="text" class="input" placeholder="e.g., Practice dynamic programming problems..." required maxlength="140" />
            </div>
            <div class="field">
              <label for="inline-task-subject" class="sr-only">Subject</label>
              <select id="inline-task-subject" name="subjectId" class="select">
                ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="inline-task-date" class="sr-only">Due date</label>
              <input id="inline-task-date" name="dueDate" type="date" class="input" value="${todayISO()}" required />
            </div>
            <div class="field">
              <label for="inline-task-priority" class="sr-only">Priority</label>
              <select id="inline-task-priority" name="priority" class="select">
                <option value="high">High Priority</option>
                <option value="medium" selected>Medium</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">
              ${icon('plus')}
              <span>Add Task</span>
            </button>
          </form>
        </section>

        <!-- Filter & Task List -->
        <section class="panel glass-panel">
          <div class="toolbar-row">
            <div class="segmented-tabs" role="tablist" aria-label="Task status filter">
              <button type="button" role="tab" aria-selected="${filters.status === 'all'}" class="seg-btn ${filters.status === 'all' ? 'is-active' : ''}" data-action="task-status-filter" data-value="all">All (${total})</button>
              <button type="button" role="tab" aria-selected="${filters.status === 'active'}" class="seg-btn ${filters.status === 'active' ? 'is-active' : ''}" data-action="task-status-filter" data-value="active">Active (${activeCount})</button>
              <button type="button" role="tab" aria-selected="${filters.status === 'completed'}" class="seg-btn ${filters.status === 'completed' ? 'is-active' : ''}" data-action="task-status-filter" data-value="completed">Completed (${doneCount})</button>
            </div>

            <div class="toolbar-controls">
              <div class="search-wrap">
                <span class="search-icon">${icon('search')}</span>
                <input
                  type="search"
                  id="task-search-input"
                  class="input input-search"
                  placeholder="Search tasks..."
                  aria-label="Search tasks"
                  value="${escapeHtml(filters.search)}"
                />
              </div>
              <select id="task-subject-filter" class="select select-compact" aria-label="Filter by subject">
                <option value="all" ${filters.subjectId === 'all' ? 'selected' : ''}>All subjects</option>
                ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${filters.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
              </select>
              <select id="task-priority-filter" class="select select-compact" aria-label="Filter by priority">
                <option value="all" ${filters.priority === 'all' ? 'selected' : ''}>All priorities</option>
                <option value="high" ${filters.priority === 'high' ? 'selected' : ''}>High</option>
                <option value="medium" ${filters.priority === 'medium' ? 'selected' : ''}>Medium</option>
                <option value="low" ${filters.priority === 'low' ? 'selected' : ''}>Low</option>
              </select>
              <select id="task-sort-select" class="select select-compact" aria-label="Sort tasks">
                <option value="due" ${filters.sort === 'due' ? 'selected' : ''}>Sort: Due Date</option>
                <option value="priority" ${filters.sort === 'priority' ? 'selected' : ''}>Sort: Priority</option>
                <option value="newest" ${filters.sort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
              </select>
            </div>
          </div>

          ${filtered.length
        ? `<ul class="task-list">${filtered.map((t) => renderTaskRow(t, state)).join('')}</ul>`
        : `
            <div class="empty-state">
              <div class="empty-icon">${icon('check-square')}</div>
              <h3>No matching tasks</h3>
              <p>Try clearing your filters or add a new task above to stay on track.</p>
              ${filters.status !== 'all' || filters.subjectId !== 'all' || filters.priority !== 'all' || search
          ? `<button type="button" class="btn btn-glass btn-sm" data-action="reset-task-filters">Clear Filters</button>`
          : ''
        }
            </div>
          `
      }

          ${doneCount > 0
        ? `
            <div class="panel-footer-row">
              <span class="muted-text">${doneCount} completed task${doneCount === 1 ? '' : 's'} stored locally.</span>
              <button type="button" class="btn btn-glass btn-sm" data-action="clear-completed-tasks">
                ${icon('trash')} Clear Completed
              </button>
            </div>
          `
        : ''
      }
        </section>
      </div>
    `;
  }

  /* -------------------------------------------------------------
     3. STUDY PLANNER VIEW (By Date & By Subject)
  ------------------------------------------------------------- */
  function renderPlanner(ctx) {
    const { state, ui } = ctx;
    const mode = ui.planner.mode; // 'week' | 'subject'
    const weekStart = ui.planner.weekStart || startOfWeekISO(todayISO());
    const today = todayISO();

    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(weekStart, i);
      const d = parseISO(iso);
      return {
        iso,
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
        isToday: iso === today,
        tasks: state.tasks.filter((t) => t.dueDate === iso)
      };
    });

    const rangeStart = weekDays[0];
    const rangeEnd = weekDays[6];
    const rangeLabel = `${rangeStart.monthShort} ${rangeStart.dayNum} – ${rangeEnd.monthShort} ${rangeEnd.dayNum}`;

    return `
      <div class="view-stack">
        <section class="panel glass-panel">
          <div class="planner-toolbar">
            <div>
              <h2 class="panel-title">Study Planner</h2>
              <p class="panel-subtitle">Organize every assignment smoothly by date and subject</p>
            </div>

            <div class="planner-controls">
              <div class="segmented-tabs" role="tablist" aria-label="Planner layout">
                <button type="button" role="tab" aria-selected="${mode === 'week'}" class="seg-btn ${mode === 'week' ? 'is-active' : ''}" data-action="planner-mode" data-value="week">By Date (Week)</button>
                <button type="button" role="tab" aria-selected="${mode === 'subject'}" class="seg-btn ${mode === 'subject' ? 'is-active' : ''}" data-action="planner-mode" data-value="subject">By Subject</button>
              </div>
              ${mode === 'week'
        ? `
                <div class="week-nav">
                  <button type="button" class="icon-btn icon-btn-glass" data-action="planner-prev-week" aria-label="Previous week">${icon('chevronLeft')}</button>
                  <button type="button" class="btn btn-glass btn-sm" data-action="planner-today">${escapeHtml(rangeLabel)}</button>
                  <button type="button" class="icon-btn icon-btn-glass" data-action="planner-next-week" aria-label="Next week">${icon('chevronRight')}</button>
                </div>
              `
        : `
                <button type="button" class="btn btn-primary btn-sm" data-action="open-new-task">${icon('plus')} Schedule Task</button>
              `
      }
            </div>
          </div>

          ${mode === 'week'
        ? `
            <div class="week-grid" aria-label="Weekly study schedule">
              ${weekDays
          .map(
            (day) => `
                <div class="day-column glass-subtle ${day.isToday ? 'is-today' : ''}">
                  <div class="day-col-header">
                    <div>
                      <span class="day-name">${escapeHtml(day.weekday)}</span>
                      <strong class="day-number">${day.dayNum}</strong>
                    </div>
                    <button
                      type="button"
                      class="icon-btn icon-btn-mini"
                      data-action="add-task-on-date"
                      data-date="${day.iso}"
                      aria-label="Add task for ${escapeHtml(day.weekday)} ${day.monthShort} ${day.dayNum}"
                      title="Add task on this date"
                    >${icon('plus')}</button>
                  </div>
                  <div class="day-tasks">
                    ${day.tasks.length
                ? day.tasks
                  .map((t) => {
                    const sub = getSubject(state, t.subjectId);
                    return `
                                <div class="planner-card ${t.completed ? 'is-completed' : ''}" style="--card-accent:${escapeHtml(sub.color)}">
                                  <button type="button" class="planner-check ${t.completed ? 'is-checked' : ''}" data-action="toggle-task" data-id="${escapeHtml(t.id)}" aria-label="Toggle ${escapeHtml(t.title)}">
                                    ${t.completed ? icon('check') : ''}
                                  </button>
                                  <button type="button" class="planner-card-body" data-action="edit-task" data-id="${escapeHtml(t.id)}">
                                    <span class="planner-card-title">${escapeHtml(t.title)}</span>
                                    <span class="planner-card-sub">${escapeHtml(sub.name)}</span>
                                  </button>
                                </div>
                              `;
                  })
                  .join('')
                : `<p class="day-empty">Free day</p>`
              }
                  </div>
                </div>
              `
          )
          .join('')}
            </div>
          `
        : `
            <div class="subject-board" aria-label="Tasks organized by subject">
              ${state.subjects
          .map((sub) => {
            const subTasks = state.tasks
              .filter((t) => t.subjectId === sub.id)
              .sort((a, b) => (a.completed === b.completed ? (a.dueDate || '').localeCompare(b.dueDate || '') : a.completed ? 1 : -1));
            const done = subTasks.filter((t) => t.completed).length;
            const pct = subTasks.length ? Math.round((done / subTasks.length) * 100) : 0;
            return `
                    <div class="subject-column glass-subtle" style="--card-accent:${escapeHtml(sub.color)}">
                      <div class="subject-col-header">
                        <div class="subject-col-title">
                          <span class="legend-dot" style="background:${escapeHtml(sub.color)}"></span>
                          <h3>${escapeHtml(sub.name)}</h3>
                        </div>
                        <button
                          type="button"
                          class="icon-btn icon-btn-mini"
                          data-action="add-task-for-subject"
                          data-subject="${escapeHtml(sub.id)}"
                          aria-label="Add task for ${escapeHtml(sub.name)}"
                        >${icon('plus')}</button>
                      </div>
                      <div class="subject-col-progress">
                        <span>${done}/${subTasks.length} completed</span>
                        <span>${pct}%</span>
                      </div>
                      <div class="mini-progress-track"><span style="width:${pct}%;background:${escapeHtml(sub.color)}"></span></div>
                      <div class="day-tasks">
                        ${subTasks.length
                ? subTasks
                  .map(
                    (t) => `
                              <div class="planner-card ${t.completed ? 'is-completed' : ''}" style="--card-accent:${escapeHtml(sub.color)}">
                                <button type="button" class="planner-check ${t.completed ? 'is-checked' : ''}" data-action="toggle-task" data-id="${escapeHtml(t.id)}" aria-label="Toggle ${escapeHtml(t.title)}">
                                  ${t.completed ? icon('check') : ''}
                                </button>
                                <button type="button" class="planner-card-body" data-action="edit-task" data-id="${escapeHtml(t.id)}">
                                  <span class="planner-card-title">${escapeHtml(t.title)}</span>
                                  <span class="planner-card-sub">${escapeHtml(formatShortDate(t.dueDate))} · ${escapeHtml(t.priority)}</span>
                                </button>
                              </div>
                            `
                  )
                  .join('')
                : `<p class="day-empty">No tasks in this subject yet.</p>`
              }
                      </div>
                    </div>
                  `;
          })
          .join('')}
            </div>
          `
      }
        </section>
      </div>
    `;
  }

  /* -------------------------------------------------------------
     4. FOCUS TIMER VIEW
  ------------------------------------------------------------- */
  function renderTimer(ctx) {
    const { state, timerSnapshot } = ctx;
    const today = todayISO();
    const todaySessions = state.sessions
      .filter((s) => s.mode === 'focus' && s.completedAt && s.completedAt.slice(0, 10) === today);
    const todayMins = todaySessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

    const ringRadius = 118;
    const circumference = 2 * Math.PI * ringRadius;
    const offset = circumference * (1 - timerSnapshot.progress);

    const activeTasks = state.tasks.filter((t) => !t.completed);
    const selectedSubjectId = timerSnapshot.subjectId || state.subjects[0]?.id || '';

    return `
      <div class="view-stack">
        <div class="timer-layout">
          <!-- Main Focus Timer Panel -->
          <section class="panel glass-panel timer-stage ${timerSnapshot.isRunning ? 'is-running' : ''}">
            <div id="timer-3d-host" class="timer-3d-host" aria-hidden="true"></div>
            <div id="timer-burst-overlay" class="timer-burst-overlay" aria-hidden="true"></div>
            <div class="timer-orbit-backdrop" aria-hidden="true">
              <div class="orbit-ring-css orbit-a"></div>
              <div class="orbit-ring-css orbit-b"></div>
              <span class="orbit-node on-1"></span>
              <span class="orbit-node on-2"></span>
            </div>

            <div class="segmented-tabs timer-presets" role="tablist" aria-label="Timer presets">
              <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'focus'}" class="seg-btn ${timerSnapshot.mode === 'focus' ? 'is-active' : ''}" data-action="timer-mode" data-mode="focus">Focus · 25m</button>
              <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'short'}" class="seg-btn ${timerSnapshot.mode === 'short' ? 'is-active' : ''}" data-action="timer-mode" data-mode="short">Short Break · 5m</button>
              <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'long'}" class="seg-btn ${timerSnapshot.mode === 'long' ? 'is-active' : ''}" data-action="timer-mode" data-mode="long">Long Break · 15m</button>
            </div>

            <div class="timer-ring-container">
              <svg class="timer-svg" viewBox="0 0 280 280" aria-hidden="true">
                <defs>
                  <linearGradient id="timerRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#22d3ee" />
                    <stop offset="50%" stop-color="#c4b5fd" />
                    <stop offset="100%" stop-color="#7c3aed" />
                  </linearGradient>
                  <filter id="timerGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <circle cx="140" cy="140" r="${ringRadius}" fill="none" class="timer-track" stroke-width="14" />
                <circle
                  id="timer-progress-circle"
                  cx="140"
                  cy="140"
                  r="${ringRadius}"
                  fill="none"
                  stroke="url(#timerRingGrad)"
                  stroke-width="14"
                  stroke-linecap="round"
                  stroke-dasharray="${circumference.toFixed(2)}"
                  stroke-dashoffset="${offset.toFixed(2)}"
                  transform="rotate(-90 140 140)"
                  filter="url(#timerGlow)"
                  class="timer-progress"
                />
              </svg>
              <div class="timer-readout">
                <span class="timer-mode-label" id="timer-mode-label">${escapeHtml(timerSnapshot.label)}</span>
                <strong class="timer-clock" id="timer-clock-display" aria-live="off">${formatClock(timerSnapshot.remainingSeconds)}</strong>
                <span class="timer-status-text" id="timer-status-text">${timerSnapshot.isRunning ? 'Deep focus active' : isTouch() ? 'Tap Start to begin' : 'Press Start or Space'}</span>
              </div>
            </div>

            <div class="timer-controls">
              <button type="button" class="btn btn-glass btn-icon-label" data-action="timer-reset" aria-label="Reset timer">
                ${icon('reset')}
                <span>Reset</span>
              </button>
              <button type="button" class="btn btn-primary btn-lg timer-primary-btn" data-action="timer-toggle" id="timer-toggle-btn" aria-label="${timerSnapshot.isRunning ? 'Pause timer' : 'Start timer'}">
                ${timerSnapshot.isRunning ? icon('pause') : icon('play')}
                <span>${timerSnapshot.isRunning ? 'Pause' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                class="btn btn-glass btn-icon-label"
                data-action="toggle-sound"
                aria-pressed="${state.settings.soundEnabled}"
                aria-label="${state.settings.soundEnabled ? 'Mute completion chime' : 'Unmute completion chime'}"
              >
                ${state.settings.soundEnabled ? icon('volume') : icon('volume-x')}
                <span>${state.settings.soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>
            </div>
          </section>

          <!-- Session Context & Stats Column -->
          <div class="timer-side-col">
            <section class="panel glass-panel">
              <h3 class="panel-title">Session Context</h3>
              <p class="panel-subtitle">Link this timer to a subject or task for accurate analytics</p>
              <div class="stack-form">
                <div class="field">
                  <label for="timer-subject-select" class="field-label">Subject</label>
                  <select id="timer-subject-select" class="select">
                    ${state.subjects
        .map(
          (s) => `<option value="${escapeHtml(s.id)}" ${selectedSubjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
        )
        .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="timer-task-select" class="field-label">Linked Task (Optional)</label>
                  <select id="timer-task-select" class="select">
                    <option value="">General study session</option>
                    ${activeTasks
        .map(
          (t) => `<option value="${escapeHtml(t.id)}" ${timerSnapshot.taskId === t.id ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
        )
        .join('')}
                  </select>
                </div>
                <div class="custom-duration-row">
                  <div class="field field-grow">
                    <label for="timer-custom-minutes" class="field-label">Custom Minutes</label>
                    <input id="timer-custom-minutes" type="number" class="input" min="1" max="120" value="${timerSnapshot.durationMinutes}" />
                  </div>
                  <button type="button" class="btn btn-glass" data-action="apply-custom-timer">Set</button>
                </div>
              </div>
            </section>

            <section class="panel glass-panel">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Today's Focus</h3>
                  <p class="panel-subtitle">${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} · ${todayMins} min logged</p>
                </div>
                ${renderProgressRing(Math.min(100, (todayMins / (state.profile.dailyGoalMinutes || 120)) * 100), 64, 7, 'Daily goal progress')}
              </div>
              <div class="session-tip glass-subtle">
                <span class="chip-icon chip-cyan">${icon('sparkles')}</span>
                <p>${isTouch() ? 'Tap <strong>Start Focus</strong> to begin. Your session is saved automatically when the timer ends.' : 'Keyboard shortcut: press <kbd>Space</kbd> while on this page to start or pause immediately.'}</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------
     5. PROGRESS TRACKER VIEW
  ------------------------------------------------------------- */
  function renderProgress(ctx) {
    const { state } = ctx;
    const weekly = getWeeklyActivity(state);
    const breakdown = getSubjectBreakdown(state);
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.completed).length;
    const completionPct = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const totalFocusMins = state.sessions
      .filter((s) => s.mode === 'focus')
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const totalHours = (totalFocusMins / 60).toFixed(1);
    const weeklyMins = weekly.reduce((sum, d) => sum + d.minutes, 0);
    const avgDaily = Math.round(weeklyMins / 7);
    const streak = computeStreak(state);

    const recentSessions = [...state.sessions]
      .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
      .slice(0, 6);

    return `
      <div class="view-stack">
        <section class="kpi-grid" aria-label="Study analytics summary">
          <article class="kpi-card glass-panel">
            <div class="kpi-top"><span class="kpi-icon kpi-cyan">${icon('clock')}</span><span class="kpi-trend">All time</span></div>
            <p class="kpi-value">${totalHours}<small>h</small></p>
            <p class="kpi-label">Total Deep Focus</p>
            <p class="kpi-footnote">${state.sessions.length} completed sessions</p>
          </article>
          <article class="kpi-card glass-panel">
            <div class="kpi-top"><span class="kpi-icon kpi-purple">${icon('target')}</span><span class="kpi-trend">7-day avg</span></div>
            <p class="kpi-value">${avgDaily}<small>m/day</small></p>
            <p class="kpi-label">Daily Focus Pace</p>
            <p class="kpi-footnote">${weeklyMins} min this week</p>
          </article>
          <article class="kpi-card glass-panel">
            <div class="kpi-top"><span class="kpi-icon kpi-lavender">${icon('check-square')}</span><span class="kpi-trend">${completedTasks}/${totalTasks}</span></div>
            <p class="kpi-value">${completionPct}%</p>
            <p class="kpi-label">Completion Rate</p>
            <div class="kpi-bar"><span style="width:${completionPct}%"></span></div>
          </article>
          <article class="kpi-card glass-panel">
            <div class="kpi-top"><span class="kpi-icon kpi-sky">${icon('flame')}</span><span class="kpi-trend">Consistency</span></div>
            <p class="kpi-value">${streak}<small>d</small></p>
            <p class="kpi-label">Current Streak</p>
            <p class="kpi-footnote">Keep completing 1 session daily</p>
          </article>
        </section>

        <!-- Creative Orbiting Subject Constellation -->
        <section class="panel glass-panel reveal-item">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Progress Constellation</h3>
              <p class="panel-subtitle">Each subject orbits your overall completion core based on logged activity</p>
            </div>
            <span class="stat-pill stat-pill-cyan">${state.subjects.length} orbiting</span>
          </div>
          <div class="orbit-viz-wrap" role="img" aria-label="Orbiting subject progress visualization showing ${completionPct}% overall completion">
            <div class="orbit-viz-stage">
              <div class="orbit-viz-ring ovr-1"></div>
              <div class="orbit-viz-ring ovr-2"></div>
              <div class="orbit-viz-ring ovr-3"></div>
              <div class="orbit-viz-core">
                <strong>${completionPct}%</strong>
                <span>Mastery</span>
              </div>
              ${breakdown
        .slice(0, 6)
        .map((item, idx) => {
          const pct = item.tasksTotal ? Math.round((item.tasksDone / item.tasksTotal) * 100) : 0;
          const ringRadius = 72 + (idx % 3) * 38;
          const startDeg = idx * (360 / Math.max(1, Math.min(6, breakdown.length)));
          const duration = 22 + idx * 5;
          return `
                    <div class="orbit-track-arm" style="--orbit-r:${ringRadius}px;--start-deg:${startDeg}deg;--orbit-dur:${duration}s">
                      <div class="orbit-planet-node" style="--node-color:${escapeHtml(item.subject.color)}" title="${escapeHtml(item.subject.name)}: ${pct}% tasks, ${item.minutes}m focus">
                        <span class="orbit-planet-dot"></span>
                        <span class="orbit-planet-label">${escapeHtml(item.subject.name.split(' ')[0])}</span>
                      </div>
                    </div>
                  `;
        })
        .join('')}
            </div>
            <ul class="orbit-viz-legend">
              ${breakdown
        .map((item) => {
          const pct = item.tasksTotal ? Math.round((item.tasksDone / item.tasksTotal) * 100) : 0;
          return `
                    <li>
                      <span class="legend-dot" style="background:${escapeHtml(item.subject.color)}"></span>
                      <span class="legend-name">${escapeHtml(item.subject.name)}</span>
                      <span class="legend-meta">${pct}% · ${item.minutes}m</span>
                    </li>
                  `;
        })
        .join('')}
            </ul>
          </div>
        </section>

        <div class="charts-grid">
          <section class="panel glass-panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">7-Day Focus Activity</h3>
                <p class="panel-subtitle">Minutes logged per day ${isTouch() ? '(last 7 days)' : '(hover bars for details)'}</p>
              </div>
              <span class="stat-pill stat-pill-cyan">${weeklyMins}m total</span>
            </div>
            ${renderWeeklyBarChart(weekly)}
          </section>

          <section class="panel glass-panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Time by Subject</h3>
                <p class="panel-subtitle">Distribution of your recorded focus sessions</p>
              </div>
            </div>
            ${renderSubjectDonut(breakdown)}
          </section>
        </div>

        <div class="charts-grid">
          <section class="panel glass-panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Subject Task Progress</h3>
                <p class="panel-subtitle">Completion ratio across each course</p>
              </div>
            </div>
            <div class="subject-progress-list">
              ${breakdown
        .map((item) => {
          const pct = item.tasksTotal ? Math.round((item.tasksDone / item.tasksTotal) * 100) : 0;
          return `
                    <div class="subject-prog-row">
                      <div class="subject-prog-head">
                        <span class="subject-prog-name">
                          <span class="legend-dot" style="background:${escapeHtml(item.subject.color)}"></span>
                          ${escapeHtml(item.subject.name)}
                        </span>
                        <span class="muted-text">${item.tasksDone}/${item.tasksTotal} tasks · ${item.minutes}m</span>
                      </div>
                      <div class="mini-progress-track">
                        <span style="width:${pct}%;background:${escapeHtml(item.subject.color)}"></span>
                      </div>
                    </div>
                  `;
        })
        .join('')}
            </div>
          </section>

          <section class="panel glass-panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Recent Focus Sessions</h3>
                <p class="panel-subtitle">Automatically recorded when timer completes</p>
              </div>
              <button type="button" class="link-btn" data-nav="timer">Start session ${icon('arrowRight')}</button>
            </div>
            ${recentSessions.length
        ? `
              <ul class="session-log-list">
                ${recentSessions
          .map((s) => {
            const sub = getSubject(state, s.subjectId);
            const linkedTask = s.taskId ? state.tasks.find((t) => t.id === s.taskId) : null;
            return `
                      <li class="session-log-item">
                        <span class="session-dot" style="background:${escapeHtml(sub.color)}"></span>
                        <div class="session-log-main">
                          <strong>${escapeHtml(sub.name)}</strong>
                          <span>${linkedTask ? escapeHtml(linkedTask.title) : 'Deep focus block'}</span>
                        </div>
                        <div class="session-log-right">
                          <span class="stat-pill">${Number(s.durationMinutes) || 25}m</span>
                          <small>${escapeHtml(formatRelativeTime(s.completedAt))}</small>
                        </div>
                      </li>
                    `;
          })
          .join('')}
              </ul>
            `
        : `<p class="muted-text">No sessions logged yet.</p>`
      }
          </section>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------
     6. STUDY NOTES VIEW
  ------------------------------------------------------------- */
  function renderNotes(ctx) {
    const { state, ui } = ctx;
    const search = (ui.notes.search || '').trim().toLowerCase();
    const subjectFilter = ui.notes.subjectFilter || 'all';

    const filteredNotes = [...state.notes]
      .filter((n) => {
        if (subjectFilter !== 'all' && n.subjectId !== subjectFilter) return false;
        if (search) {
          const hitTitle = (n.title || '').toLowerCase().includes(search);
          const hitBody = (n.body || '').toLowerCase().includes(search);
          if (!hitTitle && !hitBody) return false;
        }
        return true;
      })
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    let selectedId = ui.notes.selectedId;
    if (selectedId && !state.notes.some((n) => n.id === selectedId)) {
      selectedId = null;
      ui.notes.selectedId = null;
    }
    const activeNote = selectedId ? state.notes.find((n) => n.id === selectedId) : null;
    const draft = ui.notes.draft || {
      title: activeNote?.title || '',
      body: activeNote?.body || '',
      subjectId: activeNote?.subjectId || state.subjects[0]?.id || '',
      pinned: Boolean(activeNote?.pinned)
    };

    const wordCount = countWords(draft.body);

    return `
      <div class="view-stack">
        <div class="notes-layout">
          <!-- Left Notes List -->
          <aside class="panel glass-panel notes-sidebar" aria-label="Saved study notes">
            <div class="notes-sidebar-head">
              <div>
                <h2 class="panel-title">Study Notes</h2>
                <p class="panel-subtitle">${state.notes.length} saved locally</p>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-action="new-note" aria-label="Create new note">
                ${icon('plus')} New
              </button>
            </div>

            <div class="search-wrap">
              <span class="search-icon">${icon('search')}</span>
              <input
                type="search"
                id="note-search-input"
                class="input input-search"
                placeholder="Search notes..."
                aria-label="Search notes"
                value="${escapeHtml(ui.notes.search)}"
              />
            </div>

            <select id="note-subject-filter" class="select select-compact" aria-label="Filter notes by subject">
              <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>All subjects</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${subjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>

            <ul class="notes-list">
              ${filteredNotes.length
        ? filteredNotes
          .map((n) => {
            const sub = getSubject(state, n.subjectId);
            const isSelected = activeNote && activeNote.id === n.id;
            return `
                          <li>
                            <button type="button" class="note-list-item ${isSelected ? 'is-active' : ''}" data-action="select-note" data-id="${escapeHtml(n.id)}">
                              <div class="note-list-top">
                                <span class="subject-tag" style="--tag-color:${escapeHtml(sub.color)}"><span class="tag-dot"></span>${escapeHtml(sub.name)}</span>
                                ${n.pinned ? `<span class="pin-indicator" aria-label="Pinned">${icon('pin')}</span>` : ''}
                              </div>
                              <strong>${escapeHtml(n.title || 'Untitled Note')}</strong>
                              <p>${escapeHtml((n.body || 'No content yet...').slice(0, 72))}</p>
                              <small>${escapeHtml(formatRelativeTime(n.updatedAt))}</small>
                            </button>
                          </li>
                        `;
          })
          .join('')
        : `<li class="notes-empty-item">No notes match your filter.</li>`
      }
            </ul>
          </aside>

          <!-- Right Note Editor -->
          <section class="panel glass-panel note-editor-panel" aria-label="Note editor">
            <form id="note-editor-form" class="note-editor-form" autocomplete="off">
              <div class="note-editor-toolbar">
                <div class="note-editor-meta-controls">
                  <label for="note-subject-input" class="sr-only">Note subject</label>
                  <select id="note-subject-input" name="subjectId" class="select select-compact">
                    ${state.subjects
        .map(
          (s) => `<option value="${escapeHtml(s.id)}" ${draft.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
        )
        .join('')}
                  </select>
                  <button
                    type="button"
                    class="btn btn-glass btn-sm ${draft.pinned ? 'is-pinned' : ''}"
                    id="note-pin-toggle"
                    data-action="toggle-note-pin"
                    aria-pressed="${draft.pinned}"
                    aria-label="${draft.pinned ? 'Unpin note' : 'Pin note'}"
                  >
                    ${icon('pin')}
                    <span>${draft.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>

                <div class="note-editor-actions">
                  ${activeNote
        ? `
                    <button type="button" class="btn btn-glass btn-sm btn-danger-soft" data-action="delete-note" data-id="${escapeHtml(activeNote.id)}" aria-label="Delete note">
                      ${icon('trash')}
                      <span>Delete</span>
                    </button>
                  `
        : ''
      }
                  <button type="submit" class="btn btn-primary btn-sm" id="save-note-btn">
                    ${icon('save')}
                    <span>${activeNote ? 'Save Changes' : 'Save Note'}</span>
                  </button>
                </div>
              </div>

              <label for="note-title-input" class="sr-only">Note title</label>
              <input
                id="note-title-input"
                name="title"
                type="text"
                class="note-title-input"
                placeholder="Note title..."
                maxlength="120"
                value="${escapeHtml(draft.title)}"
                required
              />

              <label for="note-body-input" class="sr-only">Note content</label>
              <textarea
                id="note-body-input"
                name="body"
                class="note-body-input"
                placeholder="Write summaries, formulas, lecture takeaways, or flashcard prompts..."
              >${escapeHtml(draft.body)}</textarea>

              <div class="note-editor-footer">
                <span id="note-word-count">${wordCount} word${wordCount === 1 ? '' : 's'}</span>
                <span id="note-save-status">${activeNote ? `Last saved ${formatRelativeTime(activeNote.updatedAt)}` : 'New unsaved note'}</span>
              </div>
            </form>
          </section>
        </div>
      </div>
    `;
  }

  FF.views = {
    renderDashboard,
    renderTasks,
    renderPlanner,
    renderTimer,
    renderProgress,
    renderNotes
  };
})(window);
