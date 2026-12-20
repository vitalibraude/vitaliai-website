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

  // Every form marked data-form posts to the same inbox (FormSubmit -> info@aoeua.com).
  var ENDPOINT = 'https://formsubmit.co/ajax/info@aoeua.com';

  window.myaiSend = function (fields) {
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
      window.myaiSend(fields).then(function () {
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
