/**
 * FocusFlow Storage Module
 * Handles localStorage persistence, schema migrations, seed data, and analytics selectors.
 */
(function (global) {
  'use strict';

  const FF = (global.FocusFlow = global.FocusFlow || {});
  const { todayISO, addDaysISO, uid } = FF.utils;

  const STORAGE_KEY = 'focusflow_state_v1';

  const DEFAULT_SUBJECTS = [
    { id: 'sub_cs', name: 'Computer Science', color: '#22d3ee' },
    { id: 'sub_math', name: 'Mathematics', color: '#a78bfa' },
    { id: 'sub_phys', name: 'Physics', color: '#7c3aed' },
    { id: 'sub_lit', name: 'Literature', color: '#38bdf8' },
    { id: 'sub_design', name: 'UI/UX Design', color: '#c4b5fd' }
  ];

  function createSeedState() {
    const today = todayISO();
    const now = Date.now();
    const isoAgo = (hours) => new Date(now - hours * 3600 * 1000).toISOString();
    const daysAgoISO = (days, hour) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      d.setHours(hour || 14, 0, 0, 0);
      return d.toISOString();
    };

    return {
      version: 1,
      theme: 'dark',
      profile: {
        name: 'Alex',
        dailyGoalMinutes: 120
      },
      settings: {
        soundEnabled: true
      },
      subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })),
      tasks: [
        {
          id: 'task_1',
          title: 'Complete binary tree traversal practice set',
          subjectId: 'sub_cs',
          dueDate: today,
          priority: 'high',
          completed: false,
          completedAt: null,
          createdAt: isoAgo(18)
        },
        {
          id: 'task_2',
          title: 'Review eigenvalues and diagonalization notes',
          subjectId: 'sub_math',
          dueDate: today,
          priority: 'high',
          completed: true,
          completedAt: isoAgo(2),
          createdAt: isoAgo(28)
        },
        {
          id: 'task_3',
          title: 'Solve 5 electromagnetism wave problems',
          subjectId: 'sub_phys',
          dueDate: addDaysISO(today, 1),
          priority: 'medium',
          completed: false,
          completedAt: null,
          createdAt: isoAgo(12)
        },
        {
          id: 'task_4',
          title: 'Draft thesis outline for modernism essay',
          subjectId: 'sub_lit',
          dueDate: addDaysISO(today, 2),
          priority: 'medium',
          completed: false,
          completedAt: null,
          createdAt: isoAgo(30)
        },
        {
          id: 'task_5',
          title: 'Build accessible color contrast token matrix',
          subjectId: 'sub_design',
          dueDate: today,
          priority: 'low',
          completed: true,
          completedAt: isoAgo(5),
          createdAt: isoAgo(36)
        },
        {
          id: 'task_6',
          title: 'Prepare lab report graphs and error analysis',
          subjectId: 'sub_phys',
          dueDate: addDaysISO(today, 3),
          priority: 'high',
          completed: false,
          completedAt: null,
          createdAt: isoAgo(8)
        },
        {
          id: 'task_7',
          title: 'Revise graph shortest-path algorithms (Dijkstra)',
          subjectId: 'sub_cs',
          dueDate: addDaysISO(today, -1),
          priority: 'medium',
          completed: true,
          completedAt: daysAgoISO(1, 17),
          createdAt: daysAgoISO(3, 10)
        },
        {
          id: 'task_8',
          title: 'Finish integral calculus weekly quiz prep',
          subjectId: 'sub_math',
          dueDate: addDaysISO(today, 4),
          priority: 'low',
          completed: false,
          completedAt: null,
          createdAt: isoAgo(4)
        }
      ],
      notes: [
        {
          id: 'note_1',
          title: 'Big-O Time Complexity Cheat Sheet',
          body: 'O(1) — Constant: Hash map lookup, array index access.\nO(log n) — Logarithmic: Binary search, balanced BST operations.\nO(n) — Linear: Single loop traversal, sliding window.\nO(n log n) — Linearithmic: Merge sort, heap sort, quicksort avg.\nO(n²) — Quadratic: Nested loops, bubble/insertion sort.\n\nQuick rule: Always check worst-case vs amortized complexity before optimizing.',
          subjectId: 'sub_cs',
          pinned: true,
          createdAt: daysAgoISO(2, 11),
          updatedAt: isoAgo(3)
        },
        {
          id: 'note_2',
          title: 'Linear Algebra — Key Identities',
          body: '1. Determinant of a product: det(AB) = det(A) · det(B)\n2. Eigenvalue relation: A·v = λ·v where det(A - λI) = 0\n3. Trace(A) equals the sum of eigenvalues; det(A) equals their product.\n4. Symmetric real matrices always have real eigenvalues and orthogonal eigenvectors.',
          subjectId: 'sub_math',
          pinned: true,
          createdAt: daysAgoISO(4, 15),
          updatedAt: isoAgo(16)
        },
        {
          id: 'note_3',
          title: 'Maxwell Equations Summary',
          body: 'Gauss (Electric): flux through closed surface equals enclosed charge / ε₀.\nGauss (Magnetic): zero net magnetic flux — no magnetic monopoles.\nFaraday: changing magnetic flux induces an electromotive force (EMF).\nAmpère-Maxwell: electric current + displacement current generate magnetic field.',
          subjectId: 'sub_phys',
          pinned: false,
          createdAt: daysAgoISO(1, 9),
          updatedAt: daysAgoISO(1, 9)
        }
      ],
      sessions: [
        { id: 'ses_1', durationMinutes: 25, subjectId: 'sub_cs', taskId: 'task_1', mode: 'focus', completedAt: isoAgo(1) },
        { id: 'ses_2', durationMinutes: 25, subjectId: 'sub_math', taskId: 'task_2', mode: 'focus', completedAt: isoAgo(3) },
        { id: 'ses_3', durationMinutes: 25, subjectId: 'sub_cs', taskId: 'task_7', mode: 'focus', completedAt: daysAgoISO(1, 16) },
        { id: 'ses_4', durationMinutes: 50, subjectId: 'sub_phys', taskId: 'task_3', mode: 'focus', completedAt: daysAgoISO(1, 11) },
        { id: 'ses_5', durationMinutes: 25, subjectId: 'sub_lit', taskId: 'task_4', mode: 'focus', completedAt: daysAgoISO(2, 18) },
        { id: 'ses_6', durationMinutes: 25, subjectId: 'sub_design', taskId: 'task_5', mode: 'focus', completedAt: daysAgoISO(2, 14) },
        { id: 'ses_7', durationMinutes: 50, subjectId: 'sub_math', taskId: 'task_8', mode: 'focus', completedAt: daysAgoISO(3, 15) },
        { id: 'ses_8', durationMinutes: 25, subjectId: 'sub_cs', taskId: null, mode: 'focus', completedAt: daysAgoISO(4, 19) },
        { id: 'ses_9', durationMinutes: 25, subjectId: 'sub_phys', taskId: null, mode: 'focus', completedAt: daysAgoISO(5, 13) }
      ]
    };
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return createSeedState();
    const fallback = createSeedState();
    return {
      version: 1,
      theme: raw.theme === 'light' ? 'light' : 'dark',
      profile: {
        name: typeof raw.profile?.name === 'string' && raw.profile.name.trim()
          ? raw.profile.name.trim()
          : fallback.profile.name,
        dailyGoalMinutes: Number(raw.profile?.dailyGoalMinutes) >= 15
          ? Math.min(600, Number(raw.profile.dailyGoalMinutes))
          : 120
      },
      settings: {
        soundEnabled: raw.settings?.soundEnabled !== false
      },
      subjects: Array.isArray(raw.subjects) && raw.subjects.length
        ? raw.subjects
        : fallback.subjects,
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      notes: Array.isArray(raw.notes) ? raw.notes : [],
      sessions: Array.isArray(raw.sessions) ? raw.sessions : []
    };
  }

  function loadState() {
    try {
      const serialized = global.localStorage.getItem(STORAGE_KEY);
      if (!serialized) {
        const seeded = createSeedState();
        saveState(seeded);
        return seeded;
      }
      return sanitizeState(JSON.parse(serialized));
    } catch (_) {
      return createSeedState();
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function resetState() {
    const seeded = createSeedState();
    saveState(seeded);
    return seeded;
  }

  function getSubject(state, subjectId) {
    return (
      state.subjects.find((s) => s.id === subjectId) ||
      { id: 'general', name: 'General', color: '#c4b5fd' }
    );
  }

  function getFocusMinutesOnDate(state, dateISO) {
    return state.sessions
      .filter((s) => s.mode === 'focus' && s.completedAt && s.completedAt.slice(0, 10) === dateISO)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
  }

  function getCompletedTasksOnDate(state, dateISO) {
    return state.tasks.filter(
      (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === dateISO
    ).length;
  }

  function computeStreak(state) {
    const activeDates = new Set();
    state.sessions.forEach((s) => {
      if (s.mode === 'focus' && s.completedAt) activeDates.add(s.completedAt.slice(0, 10));
    });
    state.tasks.forEach((t) => {
      if (t.completed && t.completedAt) activeDates.add(t.completedAt.slice(0, 10));
    });

    const today = todayISO();
    let cursor = activeDates.has(today) ? today : addDaysISO(today, -1);
    let streak = 0;
    while (activeDates.has(cursor)) {
      streak += 1;
      cursor = addDaysISO(cursor, -1);
    }
    return streak;
  }

  function getWeeklyActivity(state) {
    const today = todayISO();
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const iso = addDaysISO(today, -i);
      const d = FF.utils.parseISO(iso);
      days.push({
        iso,
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        shortDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        minutes: getFocusMinutesOnDate(state, iso),
        tasks: getCompletedTasksOnDate(state, iso),
        isToday: iso === today
      });
    }
    return days;
  }

  function getSubjectBreakdown(state) {
    const totals = new Map();
    state.subjects.forEach((s) => totals.set(s.id, { subject: s, minutes: 0, tasksTotal: 0, tasksDone: 0 }));

    state.sessions.forEach((ses) => {
      if (ses.mode !== 'focus') return;
      const entry = totals.get(ses.subjectId);
      if (entry) entry.minutes += Number(ses.durationMinutes) || 0;
    });

    state.tasks.forEach((t) => {
      const entry = totals.get(t.subjectId);
      if (!entry) return;
      entry.tasksTotal += 1;
      if (t.completed) entry.tasksDone += 1;
    });

    return Array.from(totals.values()).sort((a, b) => b.minutes - a.minutes || b.tasksTotal - a.tasksTotal);
  }

  function exportStateJSON(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `focusflow-backup-${todayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  FF.storage = {
    STORAGE_KEY,
    DEFAULT_SUBJECTS,
    loadState,
    saveState,
    resetState,
    createSeedState,
    getSubject,
    getFocusMinutesOnDate,
    getCompletedTasksOnDate,
    computeStreak,
    getWeeklyActivity,
    getSubjectBreakdown,
    exportStateJSON,
    createId: uid
  };
})(window);
