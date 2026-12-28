/**
 * FocusFlow Pomodoro Timer Engine
 * Manages countdown accuracy, presets, pause/resume/reset, and session logging callbacks.
 */
(function (global) {
  'use strict';

  const FF = (global.FocusFlow = global.FocusFlow || {});

  const PRESETS = {
    focus: { id: 'focus', label: 'Focus Session', minutes: 25 },
    short: { id: 'short', label: 'Short Break', minutes: 5 },
    long: { id: 'long', label: 'Long Break', minutes: 15 }
  };

  function createTimerController(callbacks) {
    const cbs = callbacks || {};
    let mode = 'focus';
    let totalSeconds = PRESETS.focus.minutes * 60;
    let remainingSeconds = totalSeconds;
    let isRunning = false;
    let intervalId = null;
    let endTimestamp = null;
    let subjectId = null;
    let taskId = null;

    function notify() {
      if (typeof cbs.onTick === 'function') {
        cbs.onTick(getSnapshot());
      }
    }

    function getSnapshot() {
      const progress = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 0;
      return {
        mode,
        label: PRESETS[mode]?.label || 'Custom Focus',
        totalSeconds,
        remainingSeconds,
        isRunning,
        progress,
        subjectId,
        taskId,
        durationMinutes: Math.max(1, Math.round(totalSeconds / 60))
      };
    }

    function clearLoop() {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function complete() {
      clearLoop();
      isRunning = false;
      remainingSeconds = 0;
      endTimestamp = null;
      notify();

      if (typeof cbs.onComplete === 'function') {
        cbs.onComplete(getSnapshot());
      }

      // Auto-ready back to full duration for next run
      remainingSeconds = totalSeconds;
      notify();
    }

    function start() {
      if (isRunning) return;
      if (remainingSeconds <= 0) {
        remainingSeconds = totalSeconds;
      }
      isRunning = true;
      endTimestamp = Date.now() + remainingSeconds * 1000;
      notify();

      intervalId = setInterval(() => {
        const diffMs = endTimestamp - Date.now();
        const nextRemaining = Math.max(0, Math.ceil(diffMs / 1000));
        if (nextRemaining !== remainingSeconds) {
          remainingSeconds = nextRemaining;
          notify();
        }
        if (diffMs <= 0) {
          complete();
        }
      }, 250);
    }

    function pause() {
      if (!isRunning) return;
      clearLoop();
      isRunning = false;
      endTimestamp = null;
      notify();
    }

    function toggle() {
      if (isRunning) pause();
      else start();
    }

    function reset() {
      clearLoop();
      isRunning = false;
      endTimestamp = null;
      remainingSeconds = totalSeconds;
      notify();
    }

    function setMode(nextMode, customMinutes) {
      clearLoop();
      isRunning = false;
      endTimestamp = null;
      mode = PRESETS[nextMode] ? nextMode : 'focus';
      const mins =
        typeof customMinutes === 'number' && customMinutes >= 1 && customMinutes <= 180
          ? Math.round(customMinutes)
          : PRESETS[mode].minutes;
      totalSeconds = mins * 60;
      remainingSeconds = totalSeconds;
      notify();
    }

    function setContext(nextSubjectId, nextTaskId) {
      subjectId = nextSubjectId || null;
      taskId = nextTaskId || null;
      notify();
    }

    return {
      PRESETS,
      getSnapshot,
      start,
      pause,
      toggle,
      reset,
      setMode,
      setContext
    };
  }

  FF.timer = {
    PRESETS,
    createTimerController
  };
})(window);
