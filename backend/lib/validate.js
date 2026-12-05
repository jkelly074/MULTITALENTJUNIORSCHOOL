'use strict';

const CLASSES = [
  'Baby Class',
  'Middle Class',
  'Top Class',
  'Primary One',
  'Primary Two',
  'Primary Three',
  'Primary Four',
  'Primary Five',
  'Primary Six',
  'Primary Seven'
];

const NEWS_CATEGORIES = [
  'School News',
  'Academics',
  'Sports',
  'Arts & Culture',
  'Community',
  'Announcements'
];

const APPLICATION_STATUSES = ['new', 'reviewing', 'admitted', 'declined'];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function str(value, label, { min = 1, max = 120, required = true } = {}) {
  const clean = text(value);
  if (!clean) {
    if (required) return { error: `${label} is required.` };
    return { value: '' };
  }
  if (clean.length < min) return { error: `${label} must be at least ${min} characters.` };
  if (clean.length > max) return { error: `${label} must be under ${max} characters.` };
  return { value: clean };
}

function email(value, required = true) {
  const clean = text(value).toLowerCase();
  if (!clean) {
    if (required) return { error: 'Email address is required.' };
    return { value: '' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) || clean.length > 160) {
    return { error: 'Please enter a valid email address.' };
  }
  return { value: clean };
}

function phone(value, required = true) {
  const clean = text(value);
  if (!clean) {
    if (required) return { error: 'Phone number is required.' };
    return { value: '' };
  }
  if (!/^[0-9+()\s.-]{7,25}$/.test(clean)) {
    return { error: 'Please enter a valid phone number.' };
  }
  return { value: clean };
}

function oneOf(value, allowed, label) {
  const clean = text(value);
  if (!allowed.includes(clean)) {
    return { error: `Please choose a valid ${label}.` };
  }
  return { value: clean };
}

function date(value, label, required = true) {
  const clean = text(value);
  if (!clean) {
    if (required) return { error: `${label} is required.` };
    return { value: '' };
  }
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return { error: `${label} is not a valid date.` };
  return { value: clean };
}

function validate(fields) {
  const data = {};
  const errors = {};
  for (const [key, result] of Object.entries(fields)) {
    if (result && result.error) errors[key] = result.error;
    else if (result && result.value !== undefined) data[key] = result.value;
  }
  return { data, errors, ok: Object.keys(errors).length === 0 };
}

function validateContact(body) {
  return validate({
    name: str(body.name, 'Full name', { min: 2, max: 80 }),
    email: email(body.email),
    phone: phone(body.phone, false),
    subject: str(body.subject, 'Subject', { min: 2, max: 120 }),
    message: str(body.message, 'Message', { min: 10, max: 2000 })
  });
}

function validateApplication(body) {
  const childName = str(body.childName, "Child's full name", { min: 2, max: 90 });
  const dob = date(body.dob, "Child's date of birth");
  const className = oneOf(body.classApplied, CLASSES, 'class');
  const gender = oneOf(body.gender, ['Male', 'Female'], 'gender');
  const parentName = str(body.parentName, "Parent's / guardian's name", { min: 2, max: 90 });
  const relationship = oneOf(
    body.relationship,
    ['Mother', 'Father', 'Guardian', 'Other'],
    'relationship'
  );
  const parentEmail = email(body.email);
  const parentPhone = phone(body.phone);
  const address = str(body.address, 'Home address', { min: 3, max: 160 });
  const previousSchool = str(body.previousSchool, 'Previous school', {
    required: false,
    max: 120
  });
  const heardFrom = str(body.heardFrom, 'How you heard about us', {
    required: false,
    max: 80
  });
  const notes = str(body.notes, 'Additional notes', { required: false, max: 1200 });

  const result = validate({
    childName,
    dob,
    classApplied: className,
    gender,
    parentName,
    relationship,
    email: parentEmail,
    phone: parentPhone,
    address,
    previousSchool,
    heardFrom,
    notes
  });

  if (body.consent !== true && body.consent !== 'true' && body.consent !== 'on') {
    result.errors.consent = 'Please confirm that the information provided is accurate.';
    result.ok = false;
  }

  return result;
}

function validateNews(body) {
  const title = str(body.title, 'Title', { min: 4, max: 140 });
  const category = oneOf(body.category, NEWS_CATEGORIES, 'category');
  const summary = str(body.summary, 'Summary', { min: 10, max: 280 });
  const author = str(body.author, 'Author', { required: false, max: 80 });
  const image = str(body.image, 'Image', { required: false, max: 200 });
  const publishedAt = date(body.publishedAt, 'Publish date', false);

  const rawBody = text(body.body);
  if (rawBody.length < 20) {
    return {
      ok: false,
      errors: { body: 'Article body must be at least 20 characters.' }
    };
  }
  if (rawBody.length > 12000) {
    return { ok: false, errors: { body: 'Article body must be under 12,000 characters.' } };
  }

  const paragraphs = rawBody
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (image.value && !image.value.startsWith('/assets/')) {
    return { ok: false, errors: { image: 'Image must be a local asset path.' } };
  }

  return validate({
    title,
    category,
    summary,
    author,
    image,
    publishedAt: { value: publishedAt.value || new Date().toISOString().slice(0, 10) },
    body: { value: paragraphs },
    featured: { value: body.featured === true || body.featured === 'true' || body.featured === 'on' }
  });
}

module.exports = {
  CLASSES,
  NEWS_CATEGORIES,
  APPLICATION_STATUSES,
  validateContact,
  validateApplication,
  validateNews
};
