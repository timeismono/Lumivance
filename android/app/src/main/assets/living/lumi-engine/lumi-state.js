/* LumiState visual event bus — NOT auth/AI authority. Local preview may mark SIMULATION. */
(function (g) {
  var STATES = [
    "IDLE",
    "LISTENING",
    "THINKING",
    "SPEAKING",
    "EXECUTING",
    "AWAITING_APPROVAL",
    "SUCCESS",
    "ERROR",
    "PAUSED",
    "OFFLINE",
  ];
  var TTL_MS = 120000;
  var bus = {
    voice: null,
    task: null,
    listeners: [],
    lastKey: "",
    sessionId: null,
  };

  function norm(evt) {
    evt = evt || {};
    var state = String(evt.state || "IDLE").toUpperCase();
    if (STATES.indexOf(state) < 0) state = "IDLE";
    var audio = typeof evt.audioLevel === "number" ? evt.audioLevel : null;
    if (audio != null) audio = Math.max(0, Math.min(1, audio));
    return {
      state: state,
      source: String(evt.source || "unknown"),
      timestamp: Number(evt.timestamp) || Date.now(),
      sessionId: evt.sessionId || bus.sessionId || null,
      taskId: evt.taskId || null,
      audioLevel: audio,
      intensity: typeof evt.intensity === "number" ? evt.intensity : null,
      optionalProgress:
        typeof evt.optionalProgress === "number" && evt.optionalProgress >= 0 && evt.optionalProgress <= 1
          ? evt.optionalProgress
          : null,
      preview: !!evt.preview || evt.mode === "PREVIEW" || evt.mode === "SIMULATION",
      mode: evt.mode || (evt.preview ? "SIMULATION" : "LIVE"),
    };
  }

  function expired(evt) {
    return !evt || Date.now() - evt.timestamp > TTL_MS;
  }

  function keyOf(evt) {
    return [evt.state, evt.source, evt.sessionId || "", evt.taskId || "", evt.audioLevel, evt.optionalProgress].join("|");
  }

  function publish(lane, raw) {
    var evt = norm(raw);
    if (bus.sessionId && evt.sessionId && evt.sessionId !== bus.sessionId) return;
    var k = keyOf(evt);
    if (k === bus.lastKey && Date.now() - (bus[lane] && bus[lane].timestamp || 0) < 40) return;
    bus.lastKey = k;
    bus[lane] = evt;
    bus.listeners.slice().forEach(function (fn) {
      try {
        fn({ voice: bus.voice, task: bus.task, lane: lane, event: evt });
      } catch (e) {}
    });
  }

  g.LumiState = {
    STATES: STATES,
    setSession: function (id) {
      bus.sessionId = id || null;
    },
    reset: function () {
      bus.voice = null;
      bus.task = null;
      bus.lastKey = "";
    },
    publishVoice: function (evt) {
      publish("voice", evt);
    },
    publishTask: function (evt) {
      publish("task", evt);
    },
    snapshot: function () {
      if (expired(bus.voice)) bus.voice = null;
      if (expired(bus.task)) bus.task = null;
      return { voice: bus.voice, task: bus.task };
    },
    subscribe: function (fn) {
      bus.listeners.push(fn);
      return function () {
        bus.listeners = bus.listeners.filter(function (x) {
          return x !== fn;
        });
      };
    },
    /** Map combined state for orb energy / border business mode */
    derived: function () {
      var s = this.snapshot();
      var task = s.task;
      var voice = s.voice;
      var primary = task && !expired(task) ? task : voice;
      var level = voice && typeof voice.audioLevel === "number" ? voice.audioLevel : null;
      return {
        primary: primary,
        voice: voice,
        task: task,
        audioLevel: level,
        borderBusiness: !!(task && !task.preview && ["EXECUTING", "THINKING", "AWAITING_APPROVAL", "SUCCESS", "ERROR"].indexOf(task.state) >= 0),
      };
    },
  };
})(window);
