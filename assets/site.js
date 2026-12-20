/* vitaliAI — shared site script: mobile menu + one form handler for the whole site. */
(function () {
  // Mobile menu
  var header = document.querySelector('.site-header');
  var toggle = header && header.querySelector('.sh-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Footer year
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  // Motion stays on unless the visitor chose "Stop Animations" in the accessibility menu.
  var reduce = (function () { try { return JSON.parse(localStorage.getItem('a11y_state') || '{}').animations === false; } catch (e) { return false; } })();
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Header gets a stronger surface once the page scrolls
  if (header) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Reveal on scroll: only elements that start below the fold, so nothing flashes.
  if (!reduce && 'IntersectionObserver' in window && document.body.classList.contains('page')) {
    document.documentElement.classList.add('js');
    var sel = '.section-head, .card, .step, .stat, .ba-panel, .timeline li, .faq details, .post-card, .cta-band h2, [data-reveal]';
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px 8% 0px', threshold: 0 });
    var groups = new Map();
    document.querySelectorAll(sel).forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
      var parent = el.parentElement;
      var i = groups.get(parent) || 0;
      groups.set(parent, i + 1);
      el.style.setProperty('--d', Math.min(i, 6) * 0.07 + 's');
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  // 3D tilt on cards (desktop pointers only)
  if (!reduce && finePointer) {
    document.querySelectorAll('.page .card, .page .ba-panel, [data-tilt]').forEach(function (el) {
      if (el.closest('form')) return;
      el.classList.add('tilt');
      var raf = 0;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        var max = el.classList.contains('ba-panel') ? 4 : 7;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          el.style.transform = 'perspective(900px) rotateX(' + (-y * max).toFixed(2) + 'deg) rotateY(' + (x * max).toFixed(2) + 'deg) translateY(-4px)';
        });
      });
      el.addEventListener('pointerleave', function () {
        cancelAnimationFrame(raf);
        el.style.transform = '';
      });
    });
  }

  // Animated counters: <strong data-count="85" data-suffix="%">85%</strong>
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && !reduce && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, end = parseFloat(el.getAttribute('data-count'));
        var pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
        var t0 = performance.now(), dur = 1400;
        (function tick(now) {
          var p = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
          el.textContent = pre + v.toLocaleString('en-GB') + suf;
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { co.observe(el); });
  }

  // Process line fills as you scroll past it
  document.querySelectorAll('.process').forEach(function (proc) {
    var bar = proc.querySelector('.line');
    if (!bar) return;
    var upd = function () {
      var r = proc.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
      bar.style.setProperty('--p', (reduce ? 100 : p * 100).toFixed(1) + '%');
    };
    upd();
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
  });

  // Before / after toggle
  document.querySelectorAll('[data-ba]').forEach(function (root) {
    var panel = root.querySelector('.ba-panel');
    var data = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
    var buttons = root.querySelectorAll('.ba-toggle button');
    var render = function (mode) {
      var d = data[mode];
      panel.querySelector('[data-ba-title]').textContent = d.title;
      panel.querySelector('[data-ba-time]').textContent = d.time;
      var list = panel.querySelector('.ba-steps');
      list.innerHTML = '';
      d.steps.forEach(function (s, i) {
        var li = document.createElement('li');
        li.style.setProperty('--i', i);
        li.innerHTML = '<span class="n"></span><span class="t"></span><span class="who"></span>';
        li.querySelector('.n').textContent = i + 1;
        li.querySelector('.t').textContent = s[0];
        li.querySelector('.who').textContent = s[1];
        list.appendChild(li);
      });
      panel.classList.toggle('after', mode === 'after');
    };
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var mode = b.getAttribute('data-mode');
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        if (reduce) { render(mode); return; }
        panel.classList.add('swap');
        setTimeout(function () {
          render(mode);
          requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.remove('swap'); }); });
        }, 320);
      });
    });
    render('before');
  });

  // Every form marked data-form posts to the same inbox (FormSubmit -> info@aoeua.com).
  var ENDPOINT = 'https://formsubmit.co/ajax/info@aoeua.com';

  window.vitaliSend = function (fields) {
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(Object.assign({ _template: 'table', _captcha: 'false' }, fields))
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  };

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = form.querySelector('.form-status');
      var btn = form.querySelector('button[type="submit"]');
      var fields = {};
      new FormData(form).forEach(function (v, k) { fields[k] = v; });
      if (fields._honey) return; // spam trap
      delete fields._honey;
      fields._subject = (form.getAttribute('data-form') || 'Website enquiry') + (fields.name ? ' — ' + fields.name : '');
      fields.page = location.pathname;
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Sending…'; }
      window.vitaliSend(fields).then(function () {
        form.reset();
        if (status) { status.className = 'form-status ok'; status.textContent = 'Thanks — your message is on its way. We reply within one working day.'; }
      }).catch(function () {
        if (status) {
          status.className = 'form-status err';
          status.innerHTML = 'Sorry, that didn\u2019t send. Please email us directly at <a href="mailto:info@aoeua.com">info@aoeua.com</a>.';
        }
      }).finally(function () {
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
      });
    });
  });
})();
