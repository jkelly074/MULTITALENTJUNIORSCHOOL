/* Contact form */
(function () {
  'use strict';

  const form = document.getElementById('contact-form');
  if (!form) return;

  const status = document.getElementById('contact-status');
  const submit = form.querySelector('button[type="submit"]');
  const originalButton = submit.innerHTML;

  const rules = {
    name: (value) => (value.trim().length >= 2 ? '' : 'Please enter your name.'),
    email: (value) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? '' : 'Please enter a valid email address.',
    phone: (value) => (!value.trim() || value.trim().length >= 7 ? '' : 'Please enter a valid phone number.'),
    subject: (value) => (value ? '' : 'Please choose a subject.'),
    message: (value) => (value.trim().length >= 10 ? '' : 'Please write a message of at least 10 characters.')
  };

  function setError(name, message) {
    const input = form.elements.namedItem(name);
    const target = form.querySelector(`[data-error-for="${name}"]`);
    if (target) target.textContent = message;
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function clearErrors() {
    form.querySelectorAll('[data-error-for]').forEach((node) => {
      node.textContent = '';
    });
    form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
  }

  form.addEventListener('input', (event) => {
    const name = event.target.name;
    if (name && rules[name]) setError(name, '');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();
    status.className = 'form-status';

    let valid = true;
    let firstInvalid = null;
    Object.entries(rules).forEach(([name, rule]) => {
      const field = form.elements.namedItem(name);
      if (!field) return;
      const message = rule(field.value, field);
      if (message) {
        valid = false;
        setError(name, message);
        if (!firstInvalid) firstInvalid = field;
      }
    });

    if (!valid) {
      firstInvalid.focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    submit.innerHTML = '<span class="spinner"></span> Sending…';

    try {
      const result = await window.API.post('/contact', data);
      status.className = 'form-status is-visible is-success';
      status.textContent = result.message || 'Thank you! Your message has been sent.';
      form.reset();
      window.MTJS.toast('Message sent to the school office.', 'success');
    } catch (error) {
      if (error.errors) {
        Object.entries(error.errors).forEach(([name, message]) => setError(name, message));
      }
      status.className = 'form-status is-visible is-error';
      status.textContent =
        error.message || 'We could not send your message. Please try again or call the school office.';
    } finally {
      submit.disabled = false;
      submit.innerHTML = originalButton;
    }
  });
})();
