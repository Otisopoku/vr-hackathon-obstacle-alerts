/**
 * A-Frame safety warning system for VR lab assistant.
 *
 * Components:
 *   hazard-zone   — attach to each obstacle / danger area
 *   safety-manager — attach to <a-scene>; shows alerts & tracks incidents
 */

const SEVERITY = {
  info: { color: '#4fc3f7', label: 'INFO', priority: 1 },
  caution: { color: '#ffb74d', label: 'CAUTION', priority: 2 },
  danger: { color: '#ef5350', label: 'DANGER', priority: 3 },
};

AFRAME.registerComponent('hazard-zone', {
  schema: {
    type: { default: 'general' },
    severity: { default: 'caution' },
    message: { default: 'Hazard nearby. Proceed with care.' },
    outerRadius: { default: 2.5 },
    innerRadius: { default: 1.0 },
    label: { default: 'Hazard' },
  },

  init() {
    this.playerEl = null;
    this.level = 'none';
    this.tmpCam = new THREE.Vector3();
    this.tmpHazard = new THREE.Vector3();
    this.indicator = this.el.querySelector('.hazard-indicator');

    if (this.indicator) {
      this.indicator.setAttribute('radius', this.data.outerRadius);
      const sev = SEVERITY[this.data.severity] || SEVERITY.caution;
      this.indicator.setAttribute('material', 'color', sev.color);
    }
  },

  tick() {
    if (!this.playerEl) {
      this.playerEl = document.querySelector('#camera');
      if (!this.playerEl) return;
    }

    this.playerEl.object3D.getWorldPosition(this.tmpCam);
    this.el.object3D.getWorldPosition(this.tmpHazard);
    const distance = this.tmpCam.distanceTo(this.tmpHazard);

    let level = 'none';
    if (distance <= this.data.innerRadius) {
      level = 'inner';
    } else if (distance <= this.data.outerRadius) {
      level = 'outer';
    }

    if (level === this.level) return;
    this.level = level;

    const detail = {
      hazardId: this.el.id,
      level,
      distance,
      type: this.data.type,
      severity: this.data.severity,
      message: this.data.message,
      label: this.data.label,
      innerRadius: this.data.innerRadius,
      outerRadius: this.data.outerRadius,
    };

    this.el.emit('hazard-proximity', detail, true);

    if (this.indicator) {
      const pulse = level === 'inner' ? 0.35 : level === 'outer' ? 0.18 : 0.08;
      this.indicator.setAttribute('material', 'opacity', pulse);
    }
  },
});

AFRAME.registerComponent('safety-manager', {
  schema: {
    cooldownMs: { default: 2500 },
  },

  init() {
    this.activeHazards = new Map();
    this.lastAlertKey = '';
    this.lastAlertTime = 0;
    this.incidents = [];

    this.hud = document.getElementById('safety-hud');
    this.hudSeverity = document.getElementById('hud-severity');
    this.hudTitle = document.getElementById('hud-title');
    this.hudMessage = document.getElementById('hud-message');
    this.hudDistance = document.getElementById('hud-distance');
    this.incidentLog = document.getElementById('incident-log');

    this.el.addEventListener('hazard-proximity', (evt) => {
      this.onHazardProximity(evt.detail);
    });

    this.beepCtx = null;
  },

  onHazardProximity(detail) {
    const { hazardId, level } = detail;

    if (level === 'none') {
      this.activeHazards.delete(hazardId);
    } else {
      this.activeHazards.set(hazardId, detail);
    }

    this.updateHud();
  },

  getTopHazard() {
    let top = null;
    for (const detail of this.activeHazards.values()) {
      if (!top) {
        top = detail;
        continue;
      }

      const topPriority = SEVERITY[top.severity]?.priority || 0;
      const detailPriority = SEVERITY[detail.severity]?.priority || 0;
      const topLevelScore = top.level === 'inner' ? 2 : 1;
      const detailLevelScore = detail.level === 'inner' ? 2 : 1;

      if (
        detailPriority > topPriority ||
        (detailPriority === topPriority && detailLevelScore > topLevelScore) ||
        (detailPriority === topPriority &&
          detailLevelScore === topLevelScore &&
          detail.distance < top.distance)
      ) {
        top = detail;
      }
    }
    return top;
  },

  updateHud() {
    const top = this.getTopHazard();

    if (!top) {
      this.hud.classList.remove('visible', 'inner', 'outer');
      this.hud.classList.add('hidden');
      this.lastAlertKey = '';
      return;
    }

    const sev = SEVERITY[top.severity] || SEVERITY.caution;
    const prefix = top.level === 'inner' ? 'Too close — ' : 'Approaching — ';

    this.hud.classList.remove('hidden');
    this.hud.classList.add('visible', top.level);
    this.hud.style.setProperty('--hud-color', sev.color);

    this.hudSeverity.textContent = sev.label;
    this.hudTitle.textContent = top.label;
    this.hudMessage.textContent = prefix + top.message;
    this.hudDistance.textContent =
      top.distance.toFixed(1) + ' m away · ' + top.type.replace(/-/g, ' ');

    const alertKey = top.hazardId + ':' + top.level;
    const now = Date.now();

    if (alertKey !== this.lastAlertKey || now - this.lastAlertTime > this.data.cooldownMs) {
      this.lastAlertKey = alertKey;
      this.lastAlertTime = now;
      this.playBeep(top.severity, top.level);
      this.logIncident(top);
    }
  },

  logIncident(detail) {
    const entry = {
      time: new Date().toLocaleTimeString(),
      label: detail.label,
      level: detail.level,
      severity: detail.severity,
    };
    this.incidents.unshift(entry);
    this.incidents = this.incidents.slice(0, 6);

    if (this.incidentLog) {
      this.incidentLog.innerHTML = this.incidents
        .map(
          (i) =>
            `<li><strong>${i.time}</strong> [${i.severity.toUpperCase()}] ${i.label} — ${i.level} zone</li>`
        )
        .join('');
    }
  },

  playBeep(severity, level) {
    try {
      if (!this.beepCtx) {
        this.beepCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = this.beepCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const freq = severity === 'danger' ? 880 : severity === 'caution' ? 660 : 440;
      const duration = level === 'inner' ? 0.18 : 0.1;

      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.08;

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {
      /* audio optional */
    }
  },
});
