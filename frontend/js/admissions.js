/* Admissions form */
(function () {
  'use strict';

  const form = document.getElementById('admission-form');
  if (!form) return;

  const success = document.getElementById('admission-success');
  const status = document.getElementById('admission-status');
  const submit = form.querySelector('button[type="submit"]');
  const another = document.getElementById('apply-another');
  const refOut = document.getElementById('application-reference');
  const nameOut = document.getElementById('success-child-name');
  let originalButton = submit.innerHTML;

  const rules = {
    childName: (value) => (value.trim().length >= 2 ? '' : "Please enter the child's full name."),
    dob: (value) => {
      if (!value) return "Please enter the child's date of birth.";
      const date = new Date(value);
      if (Number.isNaN(date.getTime()) || date > new Date()) return 'Please enter a valid date of birth.';
      return '';
    },
    classApplied: (value) => (value ? '' : 'Please choose a class.'),
    gender: (value) => (value ? '' : 'Please choose a gender.'),
    parentName: (value) => (value.trim().length >= 2 ? '' : "Please enter the parent's or guardian's name."),
    relationship: (value) => (value ? '' : 'Please choose a relationship.'),
    email: (value) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? '' : 'Please enter a valid email address.',
    phone: (value) => (value.trim().length >= 7 ? '' : 'Please enter a valid phone number.'),
    address: (value) => (value.trim().length >= 3 ? '' : 'Please enter a home address.'),
    consent: (value, field) => (field.checked ? '' : 'Please confirm the information is accurate.')
  };

  function setError(name, message) {
    const input = form.elements.namedItem(name);
    const target = form.querySelector(`[data-error-for="${name}"]`);
    if (target) target.textContent = message;
    if (input && input.setAttribute) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function clearErrors() {
    form.querySelectorAll('[data-error-for]').forEach((node) => {
      node.textContent = '';
    });
    form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
    status.className = 'form-status';
    status.textContent = '';
  }

  function validate() {
    clearErrors();
    let firstInvalid = null;
    let valid = true;

    Object.entries(rules).forEach(([name, rule]) => {
      const field = form.elements.namedItem(name);
      if (!field) return;
      const value = field.type === 'checkbox' ? field.value : field.value;
      const message = rule(value, field);
      if (message) {
        valid = false;
        setError(name, message);
        if (!firstInvalid) firstInvalid = field;
      }
    });

    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return valid;
  }

  form.addEventListener('input', (event) => {
    const name = event.target.name;
    if (name && rules[name]) setError(name, '');
  });

  form.addEventListener('change', (event) => {
    if (event.target.name === 'consent') setError('consent', '');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validate()) return;

    const data = Object.fromEntries(new FormData(form).entries());
    data.consent = form.elements.namedItem('consent').checked;

    submit.disabled = true;
    submit.innerHTML = '<span class="spinner"></span> Sending application…';
    status.className = 'form-status';

    try {
      const result = await window.API.post('/admissions', data);
      const firstName = String(data.childName).trim().split(/\s+/)[0];
      if (nameOut) nameOut.textContent = firstName;
      if (refOut) refOut.textContent = result.reference;
      form.hidden = true;
      form.reset();
      success.classList.add('is-visible');
      success.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.MTJS.toast('Application received. We will be in touch soon.', 'success');
    } catch (error) {
      if (error.errors) {
        Object.entries(error.errors).forEach(([name, message]) => setError(name, message));
      }
      status.className = 'form-status is-visible is-error';
      status.textContent =
        error.message || 'We could not send your application. Please try again or call the school office.';
      status.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } finally {
      submit.disabled = false;
      submit.innerHTML = originalButton;
    }
  });

  if (another) {
    another.addEventListener('click', () => {
      success.classList.remove('is-visible');
      form.hidden = false;
      form.reset();
      clearErrors();
      form.querySelector('input, select, textarea')?.focus();
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const dob = form.elements.namedItem('dob');
  if (dob) dob.max = new Date().toISOString().slice(0, 10);
})();
