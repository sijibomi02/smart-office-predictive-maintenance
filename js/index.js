/* ── INDEX PAGE SCRIPT — THE CAGE COUNTDOWN ── */
(function() {
  // Friday 9 May 2026, 16:00 WAT (UTC+1)
  const target = new Date('2026-05-09T16:00:00+01:00');

  function pad(n) { return String(n).padStart(2, '0'); }

  function tick() {
    const cdWrap = document.getElementById('countdown');
    const cdDone = document.getElementById('cd-done');
    if (!cdWrap || !cdDone) return;

    const now = new Date();
    const diff = target - now;

    if (diff <= 0) {
      cdWrap.style.display = 'none';
      cdDone.style.display = 'block';
      return;
    }

    const days  = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins  = Math.floor((diff % 3600000)  / 60000);
    const secs  = Math.floor((diff % 60000)    / 1000);

    function update(id, val) {
      const el = document.getElementById(id);
      if (!el) return;
      const str = pad(val);
      if (el.textContent !== str) {
        el.textContent = str;
        el.classList.remove('tick');
        void el.offsetWidth; // force reflow
        el.classList.add('tick');
        setTimeout(() => el.classList.remove('tick'), 150);
      }
    }

    update('cd-days',  days);
    update('cd-hours', hours);
    update('cd-mins',  mins);
    update('cd-secs',  secs);
  }

  function initTimer() {
    tick();
    setInterval(tick, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTimer);
  } else {
    initTimer();
  }
})();
