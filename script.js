/**
 * FocusFlow Application Orchestrator
 * Connects state storage, navigation routing, focus timer, modals, events & shortcuts.
 */
(function (global) {
  'use strict';

  const FF = global.FocusFlow;
  const {
    icon,
    hydrateIcons,
    escapeHtml,
    todayISO,
    addDaysISO,
    startOfWeekISO,
    formatLongDate,
    formatClock,
    getInitials,
    countWords,
    showToast,
    playChime,
    isPhone,
    isTouch
  } = FF.utils;

  const {
    loadState,
    saveState,
    resetState,
    getFocusMinutesOnDate,
    exportStateJSON,
    createId
  } = FF.storage;

  const VIEW_TITLES = {
    dashboard: 'Dashboard',
    tasks: 'Task Manager',
    planner: 'Study Planner',
    timer: 'Focus Timer',
    progress: 'Progress Tracker',
    notes: 'Study Notes'
  };

  let state = loadState();
  const baseTitle = 'FocusFlow — Plan Smart. Study Better.';

  const ui = {
    view: 'dashboard',
    taskFilters: {
      status: 'all',
      subjectId: 'all',
      priority: 'all',
      sort: 'due',
      search: ''
    },
    planner: {
      mode: 'week',
      weekStart: startOfWeekISO(todayISO())
    },
    notes: {
      selectedId: state.notes[0]?.id || null,
      search: '',
      subjectFilter: 'all',
      draft: null
    }
  };

  let lastFocusedElement = null;

  const dom = {
    root: document.documentElement,
    viewRoot: document.getElementById('view-root'),
    topbarTitle: document.getElementById('topbar-title'),
    topbarDate: document.getElementById('topbar-date'),
    topbarTimerPill: document.getElementById('topbar-timer-pill'),
    topbarTimerText: document.getElementById('topbar-timer-text'),
    sidebarTimerDot: document.getElementById('sidebar-timer-dot'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebar-overlay'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    badgePending: document.getElementById('badge-pending-tasks'),
    badgeNotes: document.getElementById('badge-notes-count'),
    goalValue: document.getElementById('sidebar-goal-value'),
    goalFill: document.getElementById('sidebar-goal-fill'),
    goalTrack: document.getElementById('sidebar-goal-track'),
    goalMeta: document.getElementById('sidebar-goal-meta'),
    profileInitials: document.getElementById('profile-initials'),
    themeToggle: document.getElementById('theme-toggle'),
    topbarThemeIcon: document.getElementById('topbar-theme-icon'),
    sidebarThemeIcon: document.getElementById('sidebar-theme-icon'),
    sidebarThemeLabel: document.getElementById('sidebar-theme-label'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalCloseBtn: document.getElementById('modal-close-btn')
  };

  /* ---------------- Timer Controller ---------------- */
  const timer = FF.timer.createTimerController({
    onTick(snapshot) {
      updateTimerLiveUI(snapshot);
    },
    onComplete(snapshot) {
      if (state.settings.soundEnabled) {
        playChime();
      }
      if (snapshot.mode === 'focus') {
        const subjectId = snapshot.subjectId || state.subjects[0]?.id || 'sub_cs';
        state.sessions.push({
          id: createId('ses'),
          durationMinutes: snapshot.durationMinutes,
          subjectId,
          taskId: snapshot.taskId || null,
          mode: 'focus',
          completedAt: new Date().toISOString()
        });
        persist();
        showToast(`Awesome! ${snapshot.durationMinutes}-minute focus session logged.`, {
          type: 'success',
          duration: 5000
        });
      } else {
        showToast(`${snapshot.label} finished — ready for your next deep focus block!`, {
          type: 'info',
          duration: 5000
        });
      }
      if (FF.scene3d && typeof FF.scene3d.triggerCompletionBurst === 'function') {
        FF.scene3d.triggerCompletionBurst();
      }
      const burstEl = document.getElementById('timer-burst-overlay');
      if (burstEl) {
        burstEl.classList.remove('is-bursting');
        void burstEl.offsetWidth;
        burstEl.classList.add('is-bursting');
      }
      updateChrome();
      if (ui.view === 'dashboard' || ui.view === 'progress') {
        renderCurrentView();
      } else if (ui.view === 'timer') {
        setTimeout(() => renderCurrentView({ skipAnim: true }), 820);
      }
    }
  });

  // Initialize default subject context on timer
  if (state.subjects[0]) {
    timer.setContext(state.subjects[0].id, null);
  }

  function persist() {
    saveState(state);
  }

  /* ---------------- Theme Management ---------------- */
  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    dom.root.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'light' ? '#eef2ff' : '#080d1e');
    }

    const isLight = state.theme === 'light';
    const nextIcon = isLight ? icon('moon') : icon('sun');
    if (dom.topbarThemeIcon) dom.topbarThemeIcon.innerHTML = nextIcon;
    if (dom.sidebarThemeIcon) dom.sidebarThemeIcon.innerHTML = nextIcon;
    if (dom.sidebarThemeLabel) dom.sidebarThemeLabel.textContent = isLight ? 'Dark Mode' : 'Light Mode';
    if (dom.themeToggle) {
      dom.themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    }
    if (FF.scene3d && typeof FF.scene3d.setTheme === 'function') {
      FF.scene3d.setTheme(state.theme);
    }
  }

  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    persist();
    showToast(`Switched to ${state.theme === 'dark' ? 'Dark' : 'Light'} mode`, { type: 'info', duration: 1800 });
  }

  /* ---------------- Live Chrome & Timer Sync ---------------- */
  function updateChrome() {
    const pending = state.tasks.filter((t) => !t.completed).length;
    const focusToday = getFocusMinutesOnDate(state, todayISO());
    const goal = state.profile.dailyGoalMinutes || 120;
    const pct = Math.min(100, Math.round((focusToday / goal) * 100));

    dom.badgePending.textContent = String(pending);
    dom.badgeNotes.textContent = String(state.notes.length);
    dom.goalValue.textContent = `${focusToday} / ${goal}m`;
    dom.goalFill.style.width = `${pct}%`;
    dom.goalTrack.setAttribute('aria-valuenow', String(pct));
    dom.goalMeta.textContent =
      pct >= 100
        ? 'Daily focus goal crushed! Fantastic work.'
        : `${Math.max(0, goal - focusToday)} min remaining to hit today's goal.`;
    dom.profileInitials.textContent = getInitials(state.profile.name);
    dom.topbarDate.textContent = formatLongDate(new Date());
    dom.topbarTitle.textContent = VIEW_TITLES[ui.view] || 'FocusFlow';

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      const isNav = btn.classList.contains('nav-item') || btn.classList.contains('bottom-nav-item');
      if (!isNav) return;
      const active = target === ui.view;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    positionNavPill();
  }

  function positionNavPill() {
    const pill = document.getElementById('nav-active-pill');
    const activeBtn = document.querySelector('.sidebar-nav .nav-item.is-active');
    if (!pill || !activeBtn) return;
    pill.style.opacity = '1';
    pill.style.height = `${activeBtn.offsetHeight}px`;
    pill.style.transform = `translateY(${activeBtn.offsetTop}px)`;
  }

  function startLiveClock() {
    const clockEl = document.getElementById('live-clock');
    const tick = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      if (clockEl) clockEl.textContent = timeStr;

      // Sync Futuristic 3D Spatial Clock widget on Dashboard
      const holoDigital = document.getElementById('holo-clock-digital');
      if (holoDigital) holoDigital.textContent = timeStr;

      const sec = now.getSeconds();
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;

      const hHand = document.getElementById('holo-hand-hour');
      const mHand = document.getElementById('holo-hand-min');
      const sHand = document.getElementById('holo-hand-sec');
      if (hHand) hHand.setAttribute('transform', `rotate(${(hr * 30).toFixed(1)} 50 50)`);
      if (mHand) mHand.setAttribute('transform', `rotate(${(min * 6).toFixed(1)} 50 50)`);
      if (sHand) sHand.setAttribute('transform', `rotate(${(sec * 6).toFixed(1)} 50 50)`);
    };
    tick();
    setInterval(tick, 1000);
  }

  function updateNovaTip() {
    const tipEl = document.getElementById('nova-tip');
    const statusEl = document.getElementById('nova-status');
    if (!tipEl || !statusEl) return;

    const pending = state.tasks.filter((t) => !t.completed).length;
    const focusToday = getFocusMinutesOnDate(state, todayISO());
    const goal = state.profile.dailyGoalMinutes || 120;
    const remainingGoal = Math.max(0, goal - focusToday);

    if (timer.getSnapshot().isRunning) {
      statusEl.textContent = 'Focus Mode Active';
      tipEl.textContent = 'Deep focus aura is engaged. Keep going — distractions fade out when you commit to one task at a time.';
    } else if (remainingGoal === 0) {
      statusEl.textContent = 'Daily Goal Crushed';
      tipEl.textContent = `Amazing job, ${state.profile.name}! You hit ${focusToday} minutes today. Review your notes or plan tomorrow gently.`;
    } else if (pending > 0) {
      statusEl.textContent = `${pending} task${pending === 1 ? '' : 's'} active`;
      tipEl.textContent = `You're ${remainingGoal} min away from today's study goal. Click Start Focus or tap a planet in your Study Universe!`;
    } else {
      statusEl.textContent = 'All caught up';
      tipEl.textContent = 'Every task is complete! Capture key formulas in Study Notes or schedule your next week in Study Planner.';
    }
  }

  function initSpatialControls() {
    // Mouse-following volumetric spotlight aura
    const spotlight = document.getElementById('cursor-spotlight');
    if (spotlight && !reducedMotion()) {
      global.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType !== 'mouse') return;
          spotlight.style.setProperty('--spot-x', `${e.clientX}px`);
          spotlight.style.setProperty('--spot-y', `${e.clientY}px`);
        },
        { passive: true }
      );
    }

    // Nova floating 3D holographic companion dock
    const fab = document.getElementById('nova-fab');
    const pop = document.getElementById('nova-popover');
    const closeBtn = document.getElementById('nova-close-btn');
    const focusBtn = document.getElementById('nova-focus-btn');
    const taskBtn = document.getElementById('nova-task-btn');
    const notesBtn = document.getElementById('nova-notes-btn');

    const toggleNova = (forceOpen) => {
      if (!pop || !fab) return;
      const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : pop.hidden;
      pop.hidden = !shouldOpen;
      fab.setAttribute('aria-expanded', String(shouldOpen));
      if (shouldOpen) updateNovaTip();
    };

    if (fab) fab.addEventListener('click', () => toggleNova());
    if (closeBtn) closeBtn.addEventListener('click', () => toggleNova(false));
    if (focusBtn) {
      focusBtn.addEventListener('click', () => {
        toggleNova(false);
        navigate('timer');
        if (!timer.getSnapshot().isRunning) timer.start();
      });
    }
    if (taskBtn) {
      taskBtn.addEventListener('click', () => {
        toggleNova(false);
        openTaskModal();
      });
    }
    if (notesBtn) {
      notesBtn.addEventListener('click', () => {
        toggleNova(false);
        navigate('notes');
      });
    }
  }

  function updateTimerLiveUI(snapshot) {
    const formatted = formatClock(snapshot.remainingSeconds);

    // Topbar pill & tab title
    if (snapshot.isRunning) {
      dom.topbarTimerPill.hidden = false;
      dom.topbarTimerText.textContent = formatted;
      dom.sidebarTimerDot.hidden = false;
      document.title = `${formatted} · ${snapshot.label} — FocusFlow`;
    } else {
      dom.topbarTimerPill.hidden = true;
      dom.sidebarTimerDot.hidden = true;
      document.title = baseTitle;
    }

    // Mini focus card on Dashboard
    const miniClock = document.getElementById('mini-focus-clock');
    if (miniClock) miniClock.textContent = formatted;
    const miniToggle = document.getElementById('mini-timer-toggle');
    if (miniToggle) {
      miniToggle.innerHTML = `${snapshot.isRunning ? icon('pause') : icon('play')}<span>${snapshot.isRunning ? 'Pause' : 'Start'}</span>`;
    }

    // Full Timer view
    const clockEl = document.getElementById('timer-clock-display');
    const circleEl = document.getElementById('timer-progress-circle');
    const statusEl = document.getElementById('timer-status-text');
    const toggleBtn = document.getElementById('timer-toggle-btn');
    const stageEl = document.querySelector('.timer-stage');

    if (clockEl) clockEl.textContent = formatted;
    if (circleEl) {
      const r = 118;
      const c = 2 * Math.PI * r;
      circleEl.setAttribute('stroke-dashoffset', (c * (1 - snapshot.progress)).toFixed(2));
    }
    if (statusEl) {
      statusEl.textContent = snapshot.isRunning ? 'Deep focus active' : isTouch() ? 'Tap Start to begin' : 'Press Start or Space';
    }
    if (toggleBtn) {
      toggleBtn.innerHTML = `${snapshot.isRunning ? icon('pause') : icon('play')}<span>${snapshot.isRunning ? 'Pause' : 'Start Focus'}</span>`;
      toggleBtn.setAttribute('aria-label', snapshot.isRunning ? 'Pause timer' : 'Start timer');
    }
    if (stageEl) {
      stageEl.classList.toggle('is-running', snapshot.isRunning);
    }
    document.body.classList.toggle('focus-mode-active', snapshot.isRunning);
    if (FF.scene3d && typeof FF.scene3d.setTimerRunning === 'function') {
      FF.scene3d.setTimerRunning(snapshot.isRunning);
    }
  }

  /* ---------------- Navigation & Rendering ---------------- */
  function setMobileSidebar(open) {
    dom.sidebar.classList.toggle('is-open', open);
    dom.sidebarOverlay.classList.toggle('is-open', open);
    dom.mobileMenuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
  }

  function navigate(viewName, options) {
    if (!VIEW_TITLES[viewName]) return;
    const fromHistory = Boolean(options && options.fromHistory);
    ui.view = viewName;
    setMobileSidebar(false);
    updateChrome();
    renderCurrentView();
    if (!fromHistory && global.location.hash !== `#${viewName}`) {
      // pushState lets the phone's Back button return to the previous section
      history.pushState(null, '', `#${viewName}`);
    }
    // Always open a section from its top
    global.scrollTo(0, 0);
  }

  // On phones the note editor sits below the list, so bring it into view
  function revealNoteEditor() {
    if (!isPhone()) return;
    const editor = document.querySelector('.note-editor-panel');
    if (editor) editor.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  // Back button: close an open dialog or menu first, otherwise go to the previous section
  global.addEventListener('popstate', () => {
    const drawerOpen = dom.sidebar.classList.contains('is-open');
    if (!dom.modalBackdrop.hidden || drawerOpen) {
      if (!dom.modalBackdrop.hidden) closeModal();
      setMobileSidebar(false);
      history.pushState(null, '', `#${ui.view}`);
      return;
    }
    const target = (global.location.hash || '').replace('#', '') || 'dashboard';
    if (VIEW_TITLES[target] && target !== ui.view) navigate(target, { fromHistory: true });
  });

  function renderCurrentView(options) {
    const skipAnim = Boolean(options && options.skipAnim);
    const ctx = {
      state,
      ui,
      timerSnapshot: timer.getSnapshot()
    };
    let html = '';
    switch (ui.view) {
      case 'tasks':
        html = FF.views.renderTasks(ctx);
        break;
      case 'planner':
        html = FF.views.renderPlanner(ctx);
        break;
      case 'timer':
        html = FF.views.renderTimer(ctx);
        break;
      case 'progress':
        html = FF.views.renderProgress(ctx);
        break;
      case 'notes':
        html = FF.views.renderNotes(ctx);
        break;
      default:
        html = FF.views.renderDashboard(ctx);
    }

    dom.viewRoot.innerHTML = html;
    if (!skipAnim) {
      // Trigger smooth re-entry animation on navigation
      dom.viewRoot.style.animation = 'none';
      void dom.viewRoot.offsetWidth;
      dom.viewRoot.style.animation = '';
    }

    updateTimerLiveUI(ctx.timerSnapshot);
    bindViewSpecificInputs();
    enhanceInteractiveFX(skipAnim);

    if (FF.scene3d && typeof FF.scene3d.syncViewScenes === 'function') {
      const totalTasks = state.tasks.length;
      const doneTasks = state.tasks.filter((t) => t.completed).length;
      const focusToday = getFocusMinutesOnDate(state, todayISO());
      const goal = state.profile.dailyGoalMinutes || 120;
      const heroMeta = {
        pendingTasks: totalTasks - doneTasks,
        completionPct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
        focusToday,
        goalPct: Math.min(100, Math.round((focusToday / goal) * 100))
      };
      FF.scene3d.syncViewScenes(ui.view, ctx.timerSnapshot.isRunning, heroMeta, navigate);
    }
  }

  /* ---------------- 3D Tilt, Magnetic Buttons, CountUp & Scroll Reveal ---------------- */
  const reducedMotion = () =>
    Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function enhanceInteractiveFX(skipAnim) {
    // 1. Animated KPI count-up on view entry
    if (!skipAnim && !reducedMotion()) {
      dom.viewRoot.querySelectorAll('[data-countup]').forEach((el) => {
        const target = Number(el.getAttribute('data-countup')) || 0;
        if (target === 0) return;
        const duration = 560;
        const start = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(target * eased));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }

    // 2. Scroll-triggered reveal animation
    const revealItems = dom.viewRoot.querySelectorAll('.reveal-item');
    if (revealItems.length) {
      if (!global.IntersectionObserver || reducedMotion() || skipAnim) {
        revealItems.forEach((el) => el.classList.add('is-revealed'));
      } else {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.remove('is-pending-reveal');
                entry.target.classList.add('is-revealed');
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
        );
        revealItems.forEach((el, i) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < (global.innerHeight || 900) - 10) {
            el.classList.add('is-revealed');
          } else {
            el.style.transitionDelay = `${Math.min(i * 55, 220)}ms`;
            el.classList.add('is-pending-reveal');
            observer.observe(el);
          }
        });
      }
    }

    if (reducedMotion()) return;

    // 3. Cursor-tracked 3D tilt + specular glare on cards
    dom.viewRoot.querySelectorAll('.tilt-card').forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = '1';
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / Math.max(1, r.width);
        const y = (e.clientY - r.top) / Math.max(1, r.height);
        const rotY = (x - 0.5) * 8;
        const rotX = (0.5 - y) * 8;
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        card.style.transform = `perspective(700px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    // 4. Magnetic hover effect on primary CTA buttons
    dom.viewRoot.querySelectorAll('.btn-magnetic').forEach((btn) => {
      if (btn.dataset.magBound) return;
      btn.dataset.magBound = '1';
      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.14;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ---------------- Modal Controller ---------------- */
  function openModal(title, htmlContent, onMount) {
    lastFocusedElement = document.activeElement;
    dom.modalTitle.textContent = title;
    dom.modalBody.innerHTML = htmlContent;
    dom.modalBackdrop.hidden = false;
    document.body.classList.add('modal-open');
    dom.modalBackdrop.querySelector('.modal-card').scrollTop = 0;
    hydrateIcons(dom.modalBody);

    if (typeof onMount === 'function') {
      onMount(dom.modalBody);
    }

    const firstInput = dom.modalBody.querySelector('input, select, textarea, button');
    // On touch screens don't pop the keyboard open over a dialog that is already filled in
    if (isTouch() && firstInput && firstInput.value) dom.modalCloseBtn.focus({ preventScroll: true });
    else if (firstInput) firstInput.focus();
  }

  function closeModal() {
    dom.modalBackdrop.hidden = true;
    document.body.classList.remove('modal-open');
    dom.modalBody.innerHTML = '';
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  function openTaskModal(options) {
    const opts = options || {};
    const editingTask = opts.taskId ? state.tasks.find((t) => t.id === opts.taskId) : null;
    const isEdit = Boolean(editingTask);

    const titleVal = editingTask ? editingTask.title : '';
    const subjectVal = editingTask ? editingTask.subjectId : opts.subjectId || state.subjects[0]?.id || '';
    const dateVal = editingTask ? editingTask.dueDate : opts.dueDate || todayISO();
    const priorityVal = editingTask ? editingTask.priority : 'medium';

    const html = `
      <form id="modal-task-form" class="stack-form" autocomplete="off">
        <div class="field">
          <label for="modal-task-title" class="field-label">Task Title</label>
          <input id="modal-task-title" name="title" type="text" class="input" required maxlength="140" placeholder="e.g., Revise Chapter 4 calculus theorems" value="${escapeHtml(titleVal)}" />
        </div>
        <div class="modal-grid-2">
          <div class="field">
            <label for="modal-task-subject" class="field-label">Subject</label>
            <select id="modal-task-subject" name="subjectId" class="select">
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === subjectVal ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="modal-task-priority" class="field-label">Priority</label>
            <select id="modal-task-priority" name="priority" class="select">
              <option value="high" ${priorityVal === 'high' ? 'selected' : ''}>High</option>
              <option value="medium" ${priorityVal === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="low" ${priorityVal === 'low' ? 'selected' : ''}>Low</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="modal-task-date" class="field-label">Due Date</label>
          <input id="modal-task-date" name="dueDate" type="date" class="input" required value="${escapeHtml(dateVal)}" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-glass" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Task'}</button>
        </div>
      </form>
    `;

    openModal(isEdit ? 'Edit Task' : 'New Study Task', html, (body) => {
      const form = body.querySelector('#modal-task-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        if (!title) return;
        const subjectId = String(fd.get('subjectId') || state.subjects[0]?.id || '');
        const dueDate = String(fd.get('dueDate') || todayISO());
        const priority = String(fd.get('priority') || 'medium');

        if (isEdit && editingTask) {
          editingTask.title = title;
          editingTask.subjectId = subjectId;
          editingTask.dueDate = dueDate;
          editingTask.priority = priority;
          showToast('Task updated', { type: 'success' });
        } else {
          state.tasks.unshift({
            id: createId('task'),
            title,
            subjectId,
            dueDate,
            priority,
            completed: false,
            completedAt: null,
            createdAt: new Date().toISOString()
          });
          showToast('Task added to your plan', { type: 'success' });
        }

        persist();
        closeModal();
        updateChrome();
        renderCurrentView();
      });
    });
  }

  function openSettingsModal() {
    const html = `
      <form id="modal-settings-form" class="stack-form" autocomplete="off">
        <div class="modal-grid-2">
          <div class="field">
            <label for="pref-name" class="field-label">Your Name</label>
            <input id="pref-name" name="name" type="text" class="input" maxlength="40" required value="${escapeHtml(state.profile.name)}" />
          </div>
          <div class="field">
            <label for="pref-goal" class="field-label">Daily Focus Goal (min)</label>
            <input id="pref-goal" name="goal" type="number" class="input" min="15" max="600" step="5" required value="${state.profile.dailyGoalMinutes}" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary btn-sm">Save Preferences</button>
        </div>
      </form>

      <hr class="settings-divider" />
      <h3 class="settings-section-title">Manage Subjects</h3>
      <form id="add-subject-form" class="subject-add-row" autocomplete="off">
        <input id="new-subject-name" type="text" class="input" placeholder="Add subject (e.g., Biology)" maxlength="32" required />
        <input id="new-subject-color" type="color" class="subject-color-input" value="#22d3ee" aria-label="Choose subject color" />
        <button type="submit" class="btn btn-glass btn-sm">Add</button>
      </form>
      <div class="subject-chip-list" id="settings-subject-list">
        ${state.subjects
          .map(
            (s) => `
          <span class="subject-chip-edit">
            <span class="legend-dot" style="background:${escapeHtml(s.color)}"></span>
            ${escapeHtml(s.name)}
            ${
              state.subjects.length > 1
                ? `<button type="button" data-action="remove-subject" data-id="${escapeHtml(s.id)}" aria-label="Remove ${escapeHtml(s.name)}">&times;</button>`
                : ''
            }
          </span>
        `
          )
          .join('')}
      </div>

      <hr class="settings-divider" />
      <h3 class="settings-section-title">Data & Backup (localStorage)</h3>
      <div class="settings-utility-row">
        <button type="button" class="btn btn-glass btn-sm" data-action="export-data">${icon('download')} Export JSON Backup</button>
        <button type="button" class="btn btn-glass btn-sm btn-danger-soft" data-action="reset-demo-data">${icon('reset')} Restore Demo Data</button>
      </div>
    `;

    openModal('Workspace Preferences', html, (body) => {
      body.querySelector('#modal-settings-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = String(body.querySelector('#pref-name').value || '').trim();
        const goal = Math.max(15, Math.min(600, Number(body.querySelector('#pref-goal').value) || 120));
        if (name) state.profile.name = name;
        state.profile.dailyGoalMinutes = goal;
        persist();
        updateChrome();
        renderCurrentView();
        closeModal();
        showToast('Preferences saved', { type: 'success' });
      });

      body.querySelector('#add-subject-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = body.querySelector('#new-subject-name');
        const colorInput = body.querySelector('#new-subject-color');
        const name = nameInput.value.trim();
        if (!name) return;
        state.subjects.push({
          id: createId('sub'),
          name,
          color: colorInput.value || '#a78bfa'
        });
        persist();
        updateChrome();
        renderCurrentView();
        openSettingsModal(); // refresh chips
        showToast(`Added subject "${name}"`, { type: 'success' });
      });
    });
  }

  /* ---------------- CRUD Helpers ---------------- */
  function toggleTaskComplete(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    persist();
    updateChrome();
    renderCurrentView();
    showToast(task.completed ? 'Task completed!' : 'Task moved back to active', {
      type: task.completed ? 'success' : 'info',
      duration: 2000
    });
  }

  function deleteTaskWithUndo(taskId) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const [removed] = state.tasks.splice(idx, 1);
    persist();
    updateChrome();
    renderCurrentView();

    showToast(`Deleted "${removed.title}"`, {
      type: 'warning',
      actionLabel: 'Undo',
      onAction() {
        state.tasks.splice(idx, 0, removed);
        persist();
        updateChrome();
        renderCurrentView();
        showToast('Task restored', { type: 'success', duration: 2000 });
      }
    });
  }

  function deleteNoteWithUndo(noteId) {
    const idx = state.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) return;
    const [removed] = state.notes.splice(idx, 1);
    if (ui.notes.selectedId === noteId) {
      ui.notes.selectedId = state.notes[0]?.id || null;
      ui.notes.draft = null;
    }
    persist();
    updateChrome();
    renderCurrentView();

    showToast(`Deleted note "${removed.title || 'Untitled'}"`, {
      type: 'warning',
      actionLabel: 'Undo',
      onAction() {
        state.notes.splice(idx, 0, removed);
        ui.notes.selectedId = removed.id;
        ui.notes.draft = null;
        persist();
        updateChrome();
        renderCurrentView();
        showToast('Note restored', { type: 'success', duration: 2000 });
      }
    });
  }

  /* ---------------- View-Specific Input Listeners ---------------- */
  function bindViewSpecificInputs() {
    // Inline quick-add task form
    const inlineTaskForm = document.getElementById('inline-task-form');
    if (inlineTaskForm) {
      inlineTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(inlineTaskForm);
        const title = String(fd.get('title') || '').trim();
        if (!title) return;
        state.tasks.unshift({
          id: createId('task'),
          title,
          subjectId: String(fd.get('subjectId') || state.subjects[0]?.id || ''),
          dueDate: String(fd.get('dueDate') || todayISO()),
          priority: String(fd.get('priority') || 'medium'),
          completed: false,
          completedAt: null,
          createdAt: new Date().toISOString()
        });
        persist();
        updateChrome();
        renderCurrentView();
        showToast('Task added', { type: 'success', duration: 2000 });
        const input = document.getElementById('inline-task-title');
        if (input && !isTouch()) input.focus();
      });
    }

    // Task filters
    const taskSearch = document.getElementById('task-search-input');
    if (taskSearch) {
      taskSearch.addEventListener('input', (e) => {
        ui.taskFilters.search = e.target.value;
        const pos = e.target.selectionStart;
        renderCurrentView({ skipAnim: true });
        const next = document.getElementById('task-search-input');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }
    const subFilter = document.getElementById('task-subject-filter');
    if (subFilter) {
      subFilter.addEventListener('change', (e) => {
        ui.taskFilters.subjectId = e.target.value;
        renderCurrentView();
      });
    }
    const priFilter = document.getElementById('task-priority-filter');
    if (priFilter) {
      priFilter.addEventListener('change', (e) => {
        ui.taskFilters.priority = e.target.value;
        renderCurrentView();
      });
    }
    const sortSel = document.getElementById('task-sort-select');
    if (sortSel) {
      sortSel.addEventListener('change', (e) => {
        ui.taskFilters.sort = e.target.value;
        renderCurrentView();
      });
    }

    // Timer context selects
    const timerSubSel = document.getElementById('timer-subject-select');
    const timerTaskSel = document.getElementById('timer-task-select');
    if (timerSubSel) {
      timerSubSel.addEventListener('change', () => {
        timer.setContext(timerSubSel.value, timerTaskSel ? timerTaskSel.value : null);
      });
    }
    if (timerTaskSel) {
      timerTaskSel.addEventListener('change', () => {
        const chosenTask = state.tasks.find((t) => t.id === timerTaskSel.value);
        if (chosenTask && timerSubSel) {
          timerSubSel.value = chosenTask.subjectId;
          timer.setContext(chosenTask.subjectId, chosenTask.id);
        } else {
          timer.setContext(timerSubSel ? timerSubSel.value : null, null);
        }
      });
    }

    // Notes search & filter
    const noteSearch = document.getElementById('note-search-input');
    if (noteSearch) {
      noteSearch.addEventListener('input', (e) => {
        ui.notes.search = e.target.value;
        const pos = e.target.selectionStart;
        renderCurrentView({ skipAnim: true });
        const next = document.getElementById('note-search-input');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }
    const noteSubFilter = document.getElementById('note-subject-filter');
    if (noteSubFilter) {
      noteSubFilter.addEventListener('change', (e) => {
        ui.notes.subjectFilter = e.target.value;
        renderCurrentView();
      });
    }

    // Note editor live draft tracking & save
    const noteForm = document.getElementById('note-editor-form');
    if (noteForm) {
      const titleInput = document.getElementById('note-title-input');
      const bodyInput = document.getElementById('note-body-input');
      const subjectInput = document.getElementById('note-subject-input');
      const wordCountEl = document.getElementById('note-word-count');
      const saveStatusEl = document.getElementById('note-save-status');

      const syncDraft = () => {
        const existing = ui.notes.selectedId ? state.notes.find((n) => n.id === ui.notes.selectedId) : null;
        ui.notes.draft = {
          title: titleInput.value,
          body: bodyInput.value,
          subjectId: subjectInput.value,
          pinned: ui.notes.draft ? Boolean(ui.notes.draft.pinned) : Boolean(existing?.pinned)
        };
        if (wordCountEl) {
          const w = countWords(bodyInput.value);
          wordCountEl.textContent = `${w} word${w === 1 ? '' : 's'}`;
        }
        if (saveStatusEl) {
          saveStatusEl.textContent = 'Unsaved changes';
        }
      };

      titleInput.addEventListener('input', syncDraft);
      bodyInput.addEventListener('input', syncDraft);
      subjectInput.addEventListener('change', syncDraft);

      noteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = titleInput.value.trim();
        if (!title) {
          titleInput.focus();
          return;
        }
        const body = bodyInput.value;
        const subjectId = subjectInput.value || state.subjects[0]?.id || '';
        const pinned = ui.notes.draft
          ? Boolean(ui.notes.draft.pinned)
          : Boolean(state.notes.find((n) => n.id === ui.notes.selectedId)?.pinned);
        const now = new Date().toISOString();

        const existing = ui.notes.selectedId ? state.notes.find((n) => n.id === ui.notes.selectedId) : null;
        if (existing) {
          existing.title = title;
          existing.body = body;
          existing.subjectId = subjectId;
          existing.pinned = pinned;
          existing.updatedAt = now;
          showToast('Note saved', { type: 'success', duration: 2000 });
        } else {
          const created = {
            id: createId('note'),
            title,
            body,
            subjectId,
            pinned,
            createdAt: now,
            updatedAt: now
          };
          state.notes.unshift(created);
          ui.notes.selectedId = created.id;
          showToast('New note saved', { type: 'success', duration: 2200 });
        }

        ui.notes.draft = null;
        persist();
        updateChrome();
        renderCurrentView();
      });
    }
  }

  /* ---------------- Global Event Delegation ---------------- */
  document.addEventListener('click', (e) => {
    const navTrigger = e.target.closest('[data-nav]');
    if (navTrigger) {
      e.preventDefault();
      navigate(navTrigger.getAttribute('data-nav'));
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.getAttribute('data-action');
    const id = actionEl.getAttribute('data-id');

    switch (action) {
      case 'close-modal':
        closeModal();
        break;
      case 'open-new-task':
        openTaskModal();
        break;
      case 'add-task-on-date':
        openTaskModal({ dueDate: actionEl.getAttribute('data-date') });
        break;
      case 'add-task-for-subject':
        openTaskModal({ subjectId: actionEl.getAttribute('data-subject') });
        break;
      case 'edit-task':
        openTaskModal({ taskId: id });
        break;
      case 'toggle-task':
        toggleTaskComplete(id);
        break;
      case 'delete-task':
        deleteTaskWithUndo(id);
        break;
      case 'focus-task': {
        const task = state.tasks.find((t) => t.id === id);
        if (task) {
          timer.setContext(task.subjectId, task.id);
          navigate('timer');
          showToast(`Linked timer to "${task.title}"`, { type: 'info', duration: 2400 });
        }
        break;
      }
      case 'start-quick-focus':
        navigate('timer');
        if (!timer.getSnapshot().isRunning) {
          timer.start();
        }
        break;
      case 'task-status-filter':
        ui.taskFilters.status = actionEl.getAttribute('data-value') || 'all';
        renderCurrentView();
        break;
      case 'reset-task-filters':
        ui.taskFilters = { status: 'all', subjectId: 'all', priority: 'all', sort: 'due', search: '' };
        renderCurrentView();
        break;
      case 'clear-completed-tasks': {
        const removedCount = state.tasks.filter((t) => t.completed).length;
        if (!removedCount) return;
        const snapshot = [...state.tasks];
        state.tasks = state.tasks.filter((t) => !t.completed);
        persist();
        updateChrome();
        renderCurrentView();
        showToast(`Cleared ${removedCount} completed task${removedCount === 1 ? '' : 's'}`, {
          type: 'warning',
          actionLabel: 'Undo',
          onAction() {
            state.tasks = snapshot;
            persist();
            updateChrome();
            renderCurrentView();
          }
        });
        break;
      }
      case 'planner-mode':
        ui.planner.mode = actionEl.getAttribute('data-value') || 'week';
        renderCurrentView();
        break;
      case 'planner-prev-week':
        ui.planner.weekStart = addDaysISO(ui.planner.weekStart, -7);
        renderCurrentView();
        break;
      case 'planner-next-week':
        ui.planner.weekStart = addDaysISO(ui.planner.weekStart, 7);
        renderCurrentView();
        break;
      case 'planner-today':
        ui.planner.weekStart = startOfWeekISO(todayISO());
        renderCurrentView();
        break;
      case 'timer-toggle':
        timer.toggle();
        break;
      case 'timer-reset':
        timer.reset();
        break;
      case 'timer-mode':
        timer.setMode(actionEl.getAttribute('data-mode'));
        renderCurrentView();
        break;
      case 'apply-custom-timer': {
        const input = document.getElementById('timer-custom-minutes');
        const mins = Math.max(1, Math.min(120, Number(input?.value) || 25));
        timer.setMode('focus', mins);
        renderCurrentView();
        showToast(`Focus timer set to ${mins} minutes`, { type: 'info', duration: 2000 });
        break;
      }
      case 'toggle-sound':
        state.settings.soundEnabled = !state.settings.soundEnabled;
        persist();
        renderCurrentView();
        break;
      case 'new-note':
        ui.notes.selectedId = null;
        ui.notes.draft = {
          title: '',
          body: '',
          subjectId: state.subjects[0]?.id || '',
          pinned: false
        };
        renderCurrentView();
        const nt = document.getElementById('note-title-input');
        if (nt) nt.focus({ preventScroll: isPhone() });
        revealNoteEditor();
        break;
      case 'select-note':
      case 'open-note':
        ui.notes.selectedId = id;
        ui.notes.draft = null;
        if (ui.view !== 'notes') navigate('notes');
        else renderCurrentView();
        revealNoteEditor();
        break;
      case 'toggle-note-pin': {
        const active = ui.notes.selectedId ? state.notes.find((n) => n.id === ui.notes.selectedId) : null;
        if (ui.notes.draft) {
          ui.notes.draft.pinned = !ui.notes.draft.pinned;
        } else if (active) {
          active.pinned = !active.pinned;
          active.updatedAt = new Date().toISOString();
          persist();
        }
        renderCurrentView();
        break;
      }
      case 'delete-note':
        deleteNoteWithUndo(id);
        break;
      case 'remove-subject': {
        if (state.subjects.length <= 1) return;
        const fallbackId = state.subjects.find((s) => s.id !== id)?.id;
        state.subjects = state.subjects.filter((s) => s.id !== id);
        state.tasks.forEach((t) => {
          if (t.subjectId === id) t.subjectId = fallbackId;
        });
        state.notes.forEach((n) => {
          if (n.subjectId === id) n.subjectId = fallbackId;
        });
        persist();
        updateChrome();
        renderCurrentView();
        openSettingsModal();
        break;
      }
      case 'export-data':
        exportStateJSON(state);
        showToast('Backup downloaded as JSON', { type: 'success' });
        break;
      case 'reset-demo-data':
        state = resetState();
        ui.notes.selectedId = state.notes[0]?.id || null;
        ui.notes.draft = null;
        applyTheme(state.theme);
        closeModal();
        updateChrome();
        renderCurrentView();
        showToast('Demo data restored', { type: 'info' });
        break;
    }
  });

  /* ---------------- Static Shell Controls ---------------- */
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  document.getElementById('sidebar-theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('quick-add-task-btn').addEventListener('click', () => openTaskModal());
  document.getElementById('open-settings-btn').addEventListener('click', openSettingsModal);
  document.getElementById('profile-btn').addEventListener('click', openSettingsModal);
  document.getElementById('mobile-menu-btn').addEventListener('click', () => setMobileSidebar(true));
  document.getElementById('sidebar-close').addEventListener('click', () => setMobileSidebar(false));
  dom.sidebarOverlay.addEventListener('click', () => setMobileSidebar(false));
  dom.modalCloseBtn.addEventListener('click', closeModal);
  dom.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.modalBackdrop) closeModal();
  });

  /* ---------------- Keyboard Shortcuts ---------------- */
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;

    if (e.key === 'Escape') {
      if (!dom.modalBackdrop.hidden) {
        closeModal();
        return;
      }
      setMobileSidebar(false);
      return;
    }

    if (e.altKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      toggleTheme();
      return;
    }

    if (e.altKey && ['1', '2', '3', '4', '5', '6'].includes(e.key)) {
      e.preventDefault();
      const map = ['dashboard', 'tasks', 'planner', 'timer', 'progress', 'notes'];
      navigate(map[Number(e.key) - 1]);
      return;
    }

    if (!isTyping && dom.modalBackdrop.hidden) {
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openTaskModal();
      } else if (e.code === 'Space' && ui.view === 'timer') {
        e.preventDefault();
        timer.toggle();
      }
    }
  });

  /* ---------------- Bootstrap ---------------- */
  function init() {
    hydrateIcons(document);
    applyTheme(state.theme);

    const hashView = (global.location.hash || '').replace('#', '').trim();
    if (VIEW_TITLES[hashView]) {
      ui.view = hashView;
    }

    updateChrome();
    renderCurrentView();
    startLiveClock();
    initSpatialControls();

    // Initialize Three.js ambient galaxy & Nova 3D companion after first paint
    if (FF.scene3d) {
      requestAnimationFrame(() => {
        if (typeof FF.scene3d.initAmbient === 'function') FF.scene3d.initAmbient();
        if (typeof FF.scene3d.initCompanion === 'function') FF.scene3d.initCompanion();
      });
    }

    // Dismiss futuristic launch reveal smoothly
    const intro = document.getElementById('app-intro');
    if (intro) {
      setTimeout(() => {
        intro.classList.add('is-done');
        setTimeout(() => intro.remove(), 460);
      }, 420);
    }

    global.addEventListener('resize', positionNavPill);

    // Redraw charts at the right size when the phone is rotated
    const phoneQuery = global.matchMedia && global.matchMedia('(max-width: 640px)');
    if (phoneQuery && phoneQuery.addEventListener) {
      phoneQuery.addEventListener('change', () => {
        updateChrome();
        if (ui.view === 'dashboard' || ui.view === 'progress') renderCurrentView({ skipAnim: true });
      });
    }
  }

  init();
})(window);
