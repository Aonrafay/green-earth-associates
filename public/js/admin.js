/* ============================================================
   Green Earth Associates — admin panel interactions
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Sidebar toggle (mobile) ---------- */
  var toggle = document.getElementById('sidebar-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      document.body.classList.toggle('sidebar-open');
    });
    document.addEventListener('click', function (e) {
      if (
        document.body.classList.contains('sidebar-open') &&
        !e.target.closest('#sidebar') &&
        !e.target.closest('#sidebar-toggle')
      ) {
        document.body.classList.remove('sidebar-open');
      }
    });
  }

  /* ---------- Delete confirmations ---------- */
  document.querySelectorAll('form[data-confirm], button[data-confirm]').forEach(function (el) {
    var msg =
      el.getAttribute('data-confirm') ||
      (el.form && el.form.getAttribute('data-confirm'));
    if (!msg) return;
    var target = el.tagName === 'FORM' ? el : el.form || el;
    target.addEventListener('submit', function (e) {
      if (!window.confirm(msg)) e.preventDefault();
    });
  });

  /* ---------- Clickable dashboard rows ---------- */
  document.querySelectorAll('.row-click[data-href]').forEach(function (row) {
    row.addEventListener('click', function (e) {
      if (e.target.closest('a, button, form')) return;
      window.location.href = row.getAttribute('data-href');
    });
  });

  /* ---------- Auto-hide flash messages ---------- */
  document.querySelectorAll('.alert.flash').forEach(function (alert) {
    setTimeout(function () {
      alert.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      alert.style.opacity = '0';
      alert.style.transform = 'translateY(-8px)';
      setTimeout(function () {
        alert.remove();
      }, 550);
    }, 5000);
  });

  /* ---------- Image upload count hint ---------- */
  document.querySelectorAll('input[type="file"][multiple]').forEach(function (input) {
    input.addEventListener('change', function () {
      var n = input.files ? input.files.length : 0;
      if (n > 8) {
        window.alert('Please select at most 8 images.');
        input.value = '';
      }
    });
  });
})();
