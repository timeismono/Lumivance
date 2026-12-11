/* Visual presets — parameters only, validated ranges. */
(function (g) {
  var PRESETS = {
    livingLight: {
      id: "livingLight",
      label: "Living Light",
      orbColors: ["#2e6b52", "#3e7a63", "#5da383", "#9fd4b5", "#d9f2e2", "#d4b984", "#28594a"],
      orbPrimary: "#2e6b52",
      orbSecondary: "#d6b881",
      strandCount: 3,
      speed: 1,
      intensity: 1.35,
      breath: 1,
      energyColor: "#2e6b52",
      energySpeed: 1,
      energyChaos: 0.45,
      aurora: 0.35,
      glassOpacity: 0.55,
      quality: "Balanced",
      lightMode: false,
    },
    deepOcean: {
      id: "deepOcean",
      label: "Deep Ocean",
      orbColors: ["#1b3a4b", "#2f6f8f", "#5ec8d8", "#e8f7ff", "#7ad4ff", "#3569fa", "#0b1c3a"],
      orbPrimary: "#2f6f8f",
      orbSecondary: "#5ec8d8",
      strandCount: 3,
      speed: 0.9,
      intensity: 1.05,
      breath: 1.1,
      energyColor: "#5ec8d8",
      energySpeed: 1.1,
      energyChaos: 0.55,
      aurora: 0.5,
      glassOpacity: 0.65,
      quality: "High",
      lightMode: false,
    },
    aurora: {
      id: "aurora",
      label: "Aurora",
      orbColors: ["#6b4cff", "#4cc9f0", "#80ffdb", "#f1f7ff", "#b5179e", "#4895ef", "#3a0ca3"],
      orbPrimary: "#4cc9f0",
      orbSecondary: "#b5179e",
      strandCount: 3,
      speed: 1.15,
      intensity: 1.15,
      breath: 1.2,
      energyColor: "#80ffdb",
      energySpeed: 1.2,
      energyChaos: 0.7,
      aurora: 0.7,
      glassOpacity: 0.6,
      quality: "High",
      lightMode: false,
    },
    goldenHour: {
      id: "goldenHour",
      label: "Golden Hour",
      orbColors: ["#d95b56", "#ba5046", "#ffa24c", "#ffe0b3", "#93f1ff", "#3569fa", "#193d9b"],
      orbPrimary: "#d6b881",
      orbSecondary: "#ffe0b3",
      strandCount: 3,
      speed: 1,
      intensity: 1.1,
      breath: 1,
      energyColor: "#d6b881",
      energySpeed: 0.95,
      energyChaos: 0.4,
      aurora: 0.4,
      glassOpacity: 0.7,
      quality: "Balanced",
      lightMode: true,
    },
    obsidian: {
      id: "obsidian",
      label: "Obsidian",
      orbColors: ["#111111", "#333333", "#888888", "#f5f5f5", "#cfd8dc", "#90a4ae", "#263238"],
      orbPrimary: "#e0e0e0",
      orbSecondary: "#90a4ae",
      strandCount: 2,
      speed: 0.85,
      intensity: 0.95,
      breath: 0.9,
      energyColor: "#cfd8dc",
      energySpeed: 1,
      energyChaos: 0.35,
      aurora: 0.25,
      glassOpacity: 0.55,
      quality: "Balanced",
      lightMode: false,
    },
    minimal: {
      id: "minimal",
      label: "Minimal",
      orbColors: ["#6caa92", "#6caa92", "#a8d5c4", "#f7f7f2", "#a8d5c4", "#6caa92", "#335e50"],
      orbPrimary: "#6caa92",
      orbSecondary: "#a8d5c4",
      strandCount: 1,
      speed: 0.55,
      intensity: 0.7,
      breath: 0.5,
      energyColor: "#6caa92",
      energySpeed: 0.5,
      energyChaos: 0.2,
      aurora: 0.1,
      glassOpacity: 0.8,
      quality: "Eco",
      lightMode: true,
      reduceMotion: true,
    },
  };

  function clampConfig(cfg) {
    cfg = Object.assign({}, cfg || {});
    cfg.strandCount = Math.max(1, Math.min(3, Math.round(cfg.strandCount || 3)));
    cfg.speed = Math.max(0, Math.min(2.5, Number(cfg.speed) || 1));
    cfg.intensity = Math.max(0, Math.min(2, Number(cfg.intensity) || 1));
    cfg.breath = Math.max(0, Math.min(2, Number(cfg.breath) || 1));
    cfg.energySpeed = Math.max(0, Math.min(2.5, Number(cfg.energySpeed) || 1));
    cfg.energyChaos = Math.max(0, Math.min(2, Number(cfg.energyChaos) || 0.5));
    cfg.aurora = Math.max(0, Math.min(1, Number(cfg.aurora) || 0.35));
    cfg.glassOpacity = Math.max(0.2, Math.min(0.95, Number(cfg.glassOpacity) || 0.7));
    var q = String(cfg.quality || "Balanced");
    if (["Ultra", "High", "Balanced", "Eco", "Static"].indexOf(q) < 0) q = "Balanced";
    cfg.quality = q;
    return cfg;
  }

  g.LumiPresets = {
    all: PRESETS,
    ids: Object.keys(PRESETS),
    get: function (id) {
      return clampConfig(PRESETS[id] || PRESETS.livingLight);
    },
    clamp: clampConfig,
  };
})(window);
