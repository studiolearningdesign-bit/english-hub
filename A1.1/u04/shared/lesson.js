(function (global) {
  const TEACHER_PIN_HASHES = ['d21f960d', '745058e0'];
  const AUTH_KEY = 'ld-coordinator-auth';
  const NAME_KEY = 'ld_student_name';

  function hashPin(pin) {
    let h = 2166136261;
    for (let i = 0; i < pin.length; i++) { h ^= pin.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }
  function isValidTeacherPin(pin) { return TEACHER_PIN_HASHES.includes(hashPin(pin)); }

  function readName() {
    const q = new URLSearchParams(location.search);
    const fromUrl = (q.get('name') || '').trim();
    if (fromUrl && fromUrl !== 'Guest' && fromUrl !== 'Student') {
      try { localStorage.setItem(NAME_KEY, fromUrl); } catch (_) {}
      return fromUrl;
    }
    try {
      return localStorage.getItem(NAME_KEY) || sessionStorage.getItem('ld-student-name') || '';
    } catch (_) { return ''; }
  }

  function withParams(path, keepMode) {
    const u = new URL(path, location.href);
    const q = new URLSearchParams(location.search);
    const name = readName();
    if (name && name !== 'Guest' && name !== 'Student') u.searchParams.set('name', name);
    if (q.get('role') === 'teacher') u.searchParams.set('role', 'teacher');
    if (keepMode && q.get('mode') === 'explore') u.searchParams.set('mode', 'explore');
    return u.pathname + u.search + u.hash;
  }

  function applyName() {
    const name = readName() || 'Guest';
    const btn = document.getElementById('studentNameBtn');
    if (btn) btn.textContent = 'Student · ' + name;
    const exitName = document.getElementById('exitName');
    if (exitName && !exitName.value && name !== 'Guest') exitName.value = name;
  }

  function setTeacherMode(on) {
    document.body.classList.toggle('teacher-mode', on);
    const btn = document.getElementById('teacherToggleBtn');
    if (btn) btn.classList.toggle('is-active', on);
    document.querySelectorAll('.transcript-box[data-unlock-teacher]').forEach(box => {
      if (on) box.classList.remove('is-locked');
    });
  }

  function switchTab(id) {
    document.querySelectorAll('.module-tab').forEach(b => {
      const active = b.dataset.tab === id;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.module-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function boot(opts) {
    const menuHref = opts.menuHref || '../index.html';
    const portalHref = opts.portalHref;
    applyName();
    document.querySelectorAll('[data-keep-params]').forEach(a => {
      const base = a.getAttribute('href').split('?')[0];
      a.setAttribute('href', withParams(base, a.dataset.keepMode === '1'));
    });
    const brand = document.getElementById('brandMenuLink');
    const back = document.getElementById('backMenuLink');
    if (brand) brand.setAttribute('href', withParams(menuHref, true));
    if (back) back.setAttribute('href', withParams(menuHref, true));

    try { if (sessionStorage.getItem(AUTH_KEY) === 'granted') setTeacherMode(true); } catch (_) {}
    if (new URLSearchParams(location.search).get('role') === 'teacher') {
      try { if (sessionStorage.getItem(AUTH_KEY) === 'granted') setTeacherMode(true); } catch (_) {}
    }

    let pendingPortal = false;
    global.openStudentModal = function () {
      document.getElementById('studentModal').classList.add('is-open');
      document.getElementById('studentNameInput').focus();
    };
    global.closeStudentModal = function () { document.getElementById('studentModal').classList.remove('is-open'); };
    global.saveStudentName = function (e) {
      e.preventDefault();
      const v = (document.getElementById('studentNameInput').value || '').trim();
      try { localStorage.setItem(NAME_KEY, v); sessionStorage.setItem('ld-student-name', v); } catch (_) {}
      applyName();
      global.closeStudentModal();
    };
    global.openTeacherModal = function () {
      if (document.body.classList.contains('teacher-mode')) {
        try { sessionStorage.removeItem(AUTH_KEY); } catch (_) {}
        setTeacherMode(false);
        return;
      }
      pendingPortal = false;
      document.getElementById('pinError').textContent = '';
      document.getElementById('pinInput').value = '';
      document.getElementById('pinModal').classList.add('is-open');
      document.getElementById('pinInput').focus();
    };
    global.openTeacherPortal = function () {
      let hasAuth = false;
      try { hasAuth = sessionStorage.getItem(AUTH_KEY) === 'granted'; } catch (_) {}
      if (hasAuth) { location.href = portalHref; return; }
      pendingPortal = true;
      document.getElementById('pinError').textContent = '';
      document.getElementById('pinInput').value = '';
      document.getElementById('pinModal').classList.add('is-open');
    };
    global.closePinModal = function () { pendingPortal = false; document.getElementById('pinModal').classList.remove('is-open'); };
    global.submitPin = function (e) {
      e.preventDefault();
      if (isValidTeacherPin((document.getElementById('pinInput').value || '').trim())) {
        try { sessionStorage.setItem(AUTH_KEY, 'granted'); } catch (_) {}
        const go = pendingPortal;
        setTeacherMode(true);
        global.closePinModal();
        if (go) location.href = portalHref;
      } else {
        document.getElementById('pinError').textContent = 'Incorrect PIN.';
      }
    };

    document.querySelectorAll('.module-tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
    document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.goto)));
    if (location.hash === '#explore' && document.getElementById('panel-explore')) switchTab('explore');

    document.querySelectorAll('[data-quiz]').forEach(card => {
      card.addEventListener('click', e => {
        const btn = e.target.closest('[data-answer]');
        if (!btn) return;
        const ok = btn.dataset.answer === card.dataset.quiz;
        card.querySelectorAll('[data-answer]').forEach(b => {
          b.classList.remove('is-ok', 'is-err', 'is-selected');
        });
        btn.classList.add(ok ? 'is-ok' : 'is-err');
        const fb = card.querySelector('.feedback-msg');
        if (fb) {
          fb.textContent = ok ? 'Correct.' : 'Try another option.';
          fb.className = 'feedback-msg ' + (ok ? 'is-ok' : 'is-err');
        }
        if (ok) card.dataset.done = '1';
        const group = card.dataset.group;
        if (group) {
          const items = document.querySelectorAll('[data-group="' + group + '"]');
          const done = [...items].filter(i => i.dataset.done === '1').length;
          const pill = document.getElementById(group + 'Progress');
          if (pill) pill.textContent = done + ' / ' + items.length + ' answered';
          if (done === items.length) {
            const unlock = document.getElementById(group + 'Unlock');
            const box = document.getElementById(group + 'Transcript');
            if (unlock) { unlock.disabled = false; unlock.textContent = 'Show transcript'; }
            if (box) box.classList.remove('is-locked');
          }
        }
      });
    });
  }

  global.EH = { boot, withParams, readName, switchTab, isValidTeacherPin };
})(window);
