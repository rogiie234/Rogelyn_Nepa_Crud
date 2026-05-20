const API = 'api.php';

let students = [];
let courses = [];
let enrollments = [];
let loggedInUser = null;

const STUDENT_VALIDATION_RULES = [
  { id: 's-first_name', errId: 'err-s-first_name', check: v => v.length > 0 },
  { id: 's-last_name', errId: 'err-s-last_name', check: v => v.length > 0 },
  { id: 's-student_id', errId: 'err-s-student_id', check: v => v.length > 0 },
  { id: 's-email', errId: 'err-s-email', check: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) },
  { id: 's-year_level', errId: 'err-s-year_level', check: v => v !== '' }
];

const COURSE_VALIDATION_RULES = [
  { id: 'c-course_name', errId: 'err-c-course_name', check: v => v.length > 0 },
  { id: 'c-course_code', errId: 'err-c-course_code', check: v => v.length > 0 },
  { id: 'c-department', errId: 'err-c-department', check: v => v.length > 0 },
  { id: 'c-units', errId: 'err-c-units', check: v => parseInt(v) > 0 }
];

const ENROLLMENT_VALIDATION_RULES = [
  { id: 'e-student_id', errId: 'err-e-student_id', check: v => v !== '' },
  { id: 'e-course_id', errId: 'err-e-course_id', check: v => v !== '' },
  { id: 'e-school_year', errId: 'err-e-school_year', check: v => v.length > 0 },
  { id: 'e-semester', errId: 'err-e-semester', check: v => v !== '' }
];

const LOGIN_VALIDATION_RULES = [
  { id: 'login-username', errId: 'err-login-username', check: v => v.length > 0 },
  { id: 'login-password', errId: 'err-login-password', check: v => v.length > 0 }
];

async function refreshData() {
  if (window.location.protocol === 'file:') {
    toast('Please open http://localhost/Rogelyn_Nepa_Crud/ in your browser address bar instead of double-clicking the file.', 'error');
    return;
  }
  try {
    const [resS, resC, resE] = await Promise.all([
      fetch(`${API}?resource=students`),
      fetch(`${API}?resource=courses`),
      fetch(`${API}?resource=enrollments`)
    ]);


    if (resS.status === 401 || resC.status === 401 || resE.status === 401) {
      setLoggedInState(false);
      return;
    }

    if (!resS.ok || !resC.ok || !resE.ok) {
      throw new Error('Server returned an error status.');
    }

    students = await resS.json();
    courses = await resC.json();
    enrollments = await resE.json();


    students.forEach(s => s.id = parseInt(s.id));
    courses.forEach(c => c.id = parseInt(c.id));
    enrollments.forEach(e => {
      e.id = parseInt(e.id);
      e.student_id = parseInt(e.student_id);
      e.course_id = parseInt(e.course_id);
    });
  } catch (err) {
    console.error('Error refreshing database records:', err);
    toast(err.message || 'Error connecting to MySQL database server.', 'error');
  }
}

async function checkAuth() {
  try {
    const res = await fetch(`${API}?resource=auth&action=check`);
    const data = await res.json();
    if (data.authenticated) {
      setLoggedInState(true, data.user);
    } else {
      setLoggedInState(false);
    }
  } catch (err) {
    console.error('Auth check error:', err);
    setLoggedInState(false);
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const ok = validate(LOGIN_VALIDATION_RULES);
  if (!ok) return;

  const usernameEl = document.getElementById('login-username');
  const passwordEl = document.getElementById('login-password');
  const feedbackEl = document.getElementById('login-feedback');

  feedbackEl.style.display = 'none';
  feedbackEl.textContent = '';

  try {
    const res = await fetch(`${API}?resource=auth&action=login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: usernameEl.value.trim(),
        password: passwordEl.value
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed.');
    }

    toast('Logged in successfully!');
    setLoggedInState(true, data.user);
  } catch (err) {
    feedbackEl.textContent = err.message;
    feedbackEl.style.display = 'block';
  }
}

async function logout() {
  try {
    await fetch(`${API}?resource=auth&action=logout`, { method: 'POST' });
    toast('Logged out successfully.', 'info');
    setLoggedInState(false);
  } catch (err) {
    console.error('Logout error:', err);
    setLoggedInState(false);
  }
}

function setLoggedInState(isLoggedIn, user = null) {
  if (isLoggedIn && user) {
    loggedInUser = user;
    document.body.classList.remove('not-logged-in');


    document.getElementById('topbar-user-name').textContent = user.name;
    const splitName = user.name.split(' ');
    document.getElementById('topbar-user-avatar').textContent = initials(splitName[0], splitName[1] || '');


    showPage('dashboard');
  } else {
    loggedInUser = null;
    document.body.classList.add('not-logged-in');


    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    document.getElementById('login-feedback').style.display = 'none';
    clearValidationEffects('form-login');
  }
}

const PAGE_TITLES = {
  dashboard: 'Dashboard', students: 'Students', courses: 'Courses',
  enrollments: 'Enrollments'
};

async function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
  document.getElementById('nav-' + name).classList.add('active');
  document.getElementById('topbar-title').textContent = PAGE_TITLES[name];

  await refreshData();
  if (name === 'dashboard') renderDashboard();
  if (name === 'students') { studentPage = 1; populateCourseFilter(); renderStudents(); }
  if (name === 'courses') { coursePage = 1; renderCourses(); }
  if (name === 'enrollments') { enrollmentPage = 1; renderEnrollments(); }
}

const AVATAR_COLORS = ['#2d6a4f', '#1b4332', '#2471a3', '#9b2335', '#7b4f00', '#4b3b8c'];
function avatarColor(name) { let h = 0; for (let c of name) h = (h * 31 + c.charCodeAt(0)) & 0xffffff; return AVATAR_COLORS[h % AVATAR_COLORS.length]; }
function initials(f, l) {
  if (!l || l === '') return (f || '?')[0].toUpperCase();
  return ((f || '?')[0] + (l || '?')[0]).toUpperCase();
}

function statusBadge(s) {
  const map = { Active: 'badge-green', Inactive: 'badge-red', Graduated: 'badge-blue' };
  return `<span class="badge ${map[s] || 'badge-gray'}">${s}</span>`;
}
function remarksBadge(r) {
  const map = { Passed: 'badge-green', Failed: 'badge-red', Ongoing: 'badge-blue', Incomplete: 'badge-amber' };
  return `<span class="badge ${map[r] || 'badge-gray'}">${r}</span>`;
}

function getStudentName(id) {
  const s = students.find(x => x.id === id);
  return s ? s.first_name + ' ' + s.last_name : '—';
}
function getCourseName(id) {
  const c = courses.find(x => x.id === id);
  return c ? c.course_code + ' – ' + c.course_name : '—';
}

function toast(msg, type = 'success') {
  const icons = {
    success: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M5 13l4 4L19 7"/></svg>',
    error: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 9v4m0 4h.01"/><circle cx="12" cy="12" r="10"/></svg>',
  };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = (icons[type] || '') + msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.style.animation = 'toastOut 0.25s ease forwards'; setTimeout(() => el.remove(), 250); }, 2800);
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) o.classList.remove('open'); }));

function confirmAction(title, msg, fn) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent = msg;
  document.getElementById('confirm-ok-btn').onclick = () => { fn(); closeModal('modal-confirm'); };
  openModal('modal-confirm');
}

function validate(rules) {
  let ok = true;
  rules.forEach(({ id, check, errId }) => {
    const el = document.getElementById(id);
    if (!el) return;
    const err = document.getElementById(errId);
    const valid = check(el.value.trim());
    el.classList.toggle('error', !valid);
    el.classList.toggle('valid', valid && el.value.trim().length > 0);
    if (err) err.classList.toggle('show', !valid);
    if (!valid) ok = false;
  });
  return ok;
}

function setupRealtimeValidation(rules) {
  rules.forEach(({ id, check, errId }) => {
    const el = document.getElementById(id);
    if (!el) return;
    const err = document.getElementById(errId);

    const validateField = () => {
      const valid = check(el.value.trim());
      el.classList.toggle('error', !valid);
      el.classList.toggle('valid', valid && el.value.trim().length > 0);
      if (err) err.classList.toggle('show', !valid);
    };

    el.addEventListener('input', validateField);
    el.addEventListener('blur', validateField);
  });
}

function clearValidationEffects(formId) {
  document.querySelectorAll(`#${formId} .form-input, #${formId} .form-select, #${formId} .form-textarea`).forEach(e => {
    e.classList.remove('error', 'valid');
  });
  document.querySelectorAll(`#${formId} .form-error`).forEach(e => {
    e.classList.remove('show');
  });
}

function renderDashboard() {
  document.getElementById('stat-students').textContent = students.length;
  document.getElementById('stat-courses').textContent = courses.length;
  document.getElementById('stat-enrollments').textContent = enrollments.length;

  const gpas = students.filter(s => s.gpa).map(s => +s.gpa);
  document.getElementById('stat-gpa').textContent = gpas.length ? (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(2) : '–';

  const byCourse = {};
  courses.forEach(c => { byCourse[c.id] = { name: c.course_code, count: 0 }; });
  enrollments.forEach(e => { if (byCourse[e.course_id]) byCourse[e.course_id].count++; });
  const sorted = Object.values(byCourse).sort((a, b) => b.count - a.count);
  const max = Math.max(...sorted.map(x => x.count), 1);
  document.getElementById('dash-by-course').innerHTML = sorted.map(x =>
    `<div class="course-row"><span class="course-name">${x.name}</span><span class="course-count">${x.count} student${x.count !== 1 ? 's' : ''}</span></div>`
  ).join('') || '<p style="color:var(--text-muted);font-size:13px;">No data yet.</p>';


  const grades = ['1.0-2.0', '2.0-3.0', '3.0+', 'Ongoing'];
  const counts = [0, 0, 0, 0];
  enrollments.forEach(e => {
    const g = parseFloat(e.grade);
    if (!e.grade || e.grade === 'INC' || e.remarks === 'Ongoing') counts[3]++;
    else if (g <= 2.0) counts[0]++;
    else if (g <= 3.0) counts[1]++;
    else counts[2]++;
  });
  const maxG = Math.max(...counts, 1);
  const colors = ['#2d6a4f', '#2471a3', '#d4830a', '#b0ada8'];
  document.getElementById('dash-grades').innerHTML = grades.map((g, i) =>
    `<div class="bar-wrap">
      <div class="bar-label">${g}</div>
      <div class="bar-bg"><div class="bar-fill" style="width:${(counts[i] / maxG * 100).toFixed(0)}%;background:${colors[i]};"></div></div>
      <div class="bar-val">${counts[i]}</div>
     </div>`
  ).join('');
}

let studentSort = { key: 'last_name', dir: 1 };
let studentPage = 1;
const PER_PAGE = 8;

function populateCourseFilter() {
  const sel = document.getElementById('student-filter-course');
  const cur = sel.value;
  sel.innerHTML = '<option value="">All Courses</option>';

  const studentCourseMap = {};
  enrollments.forEach(e => {
    if (!studentCourseMap[e.student_id]) studentCourseMap[e.student_id] = new Set();
    studentCourseMap[e.student_id].add(e.course_id);
  });
  courses.forEach(c => sel.innerHTML += `<option value="${c.id}">${c.course_code}</option>`);
  sel.value = cur;
}

function sortStudents(key) {
  if (studentSort.key === key) studentSort.dir *= -1;
  else { studentSort.key = key; studentSort.dir = 1; }
  renderStudents();
}

function renderStudents() {
  const q = document.getElementById('student-search').value.toLowerCase();
  const fCourse = document.getElementById('student-filter-course').value;
  const fStatus = document.getElementById('student-filter-status').value;

  let filteredIds = null;
  if (fCourse) {
    filteredIds = new Set(enrollments.filter(e => e.course_id == fCourse).map(e => e.student_id));
  }

  let list = students.filter(s => {
    if (q && !(`${s.first_name} ${s.last_name} ${s.email} ${s.student_id}`).toLowerCase().includes(q)) return false;
    if (fStatus && s.status !== fStatus) return false;
    if (filteredIds && !filteredIds.has(s.id)) return false;
    return true;
  });

  list.sort((a, b) => {
    const av = a[studentSort.key] || ''; const bv = b[studentSort.key] || '';
    return (av < bv ? -1 : av > bv ? 1 : 0) * studentSort.dir;
  });

  document.getElementById('student-count').textContent = `${list.length} student${list.length !== 1 ? 's' : ''}`;

  const total = list.length;
  const pages = Math.ceil(total / PER_PAGE) || 1;
  if (studentPage > pages) studentPage = 1;
  const slice = list.slice((studentPage - 1) * PER_PAGE, studentPage * PER_PAGE);

  const tbody = document.getElementById('students-tbody');
  const empty = document.getElementById('students-empty');

  if (!slice.length) {
    tbody.innerHTML = ''; empty.style.display = 'block';
    document.getElementById('students-pagination').innerHTML = '';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = slice.map(s => {
    const col = avatarColor(s.first_name + s.last_name);
    const init = initials(s.first_name, s.last_name);
    const enrCourse = enrollments.filter(e => e.student_id === s.id);
    const courseNames = [...new Set(enrCourse.map(e => { const c = courses.find(x => x.id === e.course_id); return c ? c.course_code : ''; }))].filter(Boolean);
    return `<tr>
      <td><div class="td-name"><div class="avatar" style="background:${col}">${init}</div> ${s.first_name} ${s.last_name}</div></td>
      <td class="td-muted">${s.student_id}</td>
      <td>${courseNames.length ? courseNames.map(n => `<span class="badge badge-gray" style="margin-right:4px;">${n}</span>`).join('') : '<span class="td-muted">—</span>'}</td>
      <td class="td-muted">${s.year_level ? s.year_level + 'th Yr' : '—'}</td>
      <td>${s.gpa ? `<strong>${parseFloat(s.gpa).toFixed(2)}</strong>` : '<span class="td-muted">—</span>'}</td>
      <td>${statusBadge(s.status)}</td>
      <td><div class="td-actions" style="justify-content:flex-end;">
        <button class="btn-icon" title="View" onclick="viewStudent(${s.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
        <button class="btn-icon" title="Edit" onclick="openEditStudent(${s.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg></button>
        <button class="btn-icon danger" title="Delete" onclick="deleteStudent(${s.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="m3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6h16Z"/></svg></button>
      </div></td>
    </tr>`;
  }).join('');

  let pag = `<div class="pagination-info">Showing ${(studentPage - 1) * PER_PAGE + 1}–${Math.min(studentPage * PER_PAGE, total)} of ${total}</div><div class="pagination-btns">`;
  pag += `<button class="page-btn" onclick="studentPage--;renderStudents()" ${studentPage === 1 ? 'disabled' : ''}>‹</button>`;
  for (let i = 1; i <= pages; i++) pag += `<button class="page-btn${i === studentPage ? ' active' : ''}" onclick="studentPage=${i};renderStudents()">${i}</button>`;
  pag += `<button class="page-btn" onclick="studentPage++;renderStudents()" ${studentPage === pages ? 'disabled' : ''}>›</button>`;
  pag += '</div>';
  document.getElementById('students-pagination').innerHTML = pag;
}

function openAddStudent() {
  document.getElementById('modal-student-title').textContent = 'Add Student';
  document.getElementById('modal-student-sub').textContent = 'Fill in the student details below.';
  document.getElementById('student-edit-id').value = '';
  ['first_name', 'last_name', 'student_id', 'email', 'phone', 'birth_date', 'address'].forEach(f => document.getElementById('s-' + f).value = '');
  document.getElementById('s-year_level').value = '';
  document.getElementById('s-gpa').value = '';
  document.getElementById('s-status').value = 'Active';
  clearValidationEffects('modal-student');
  openModal('modal-student');
}

function openEditStudent(id) {
  const s = students.find(x => x.id === id);
  if (!s) return;
  document.getElementById('modal-student-title').textContent = 'Edit Student';
  document.getElementById('modal-student-sub').textContent = 'Update the student information below.';
  document.getElementById('student-edit-id').value = id;
  document.getElementById('s-first_name').value = s.first_name || '';
  document.getElementById('s-last_name').value = s.last_name || '';
  document.getElementById('s-student_id').value = s.student_id || '';
  document.getElementById('s-email').value = s.email || '';
  document.getElementById('s-phone').value = s.phone || '';
  document.getElementById('s-birth_date').value = s.birth_date || '';
  document.getElementById('s-year_level').value = s.year_level || '';
  document.getElementById('s-gpa').value = s.gpa || '';
  document.getElementById('s-status').value = s.status || 'Active';
  document.getElementById('s-address').value = s.address || '';
  clearValidationEffects('modal-student');
  validate(STUDENT_VALIDATION_RULES);
  openModal('modal-student');
}

async function saveStudent() {
  const ok = validate(STUDENT_VALIDATION_RULES);
  if (!ok) return;

  const editId = +document.getElementById('student-edit-id').value;
  const data = {
    first_name: document.getElementById('s-first_name').value.trim(),
    last_name: document.getElementById('s-last_name').value.trim(),
    student_id: document.getElementById('s-student_id').value.trim(),
    email: document.getElementById('s-email').value.trim(),
    phone: document.getElementById('s-phone').value.trim(),
    birth_date: document.getElementById('s-birth_date').value || null,
    year_level: +document.getElementById('s-year_level').value,
    gpa: document.getElementById('s-gpa').value ? parseFloat(document.getElementById('s-gpa').value) : null,
    status: document.getElementById('s-status').value,
    address: document.getElementById('s-address').value.trim(),
  };

  try {
    const url = editId ? `${API}?resource=students&id=${editId}` : `${API}?resource=students`;
    const method = editId ? 'PUT' : 'POST';
    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.error) throw new Error(result.error);

    toast(editId ? 'Student record updated successfully.' : 'New student added successfully.');
    closeModal('modal-student');
    await refreshData();
    renderStudents();
    renderDashboard();
  } catch (err) {
    toast(err.message || 'Failed to save student record.', 'error');
  }
}

function viewStudent(id) {
  const s = students.find(x => x.id === id);
  if (!s) return;
  const enrList = enrollments.filter(e => e.student_id === s.id);
  const col = avatarColor(s.first_name + s.last_name);
  document.getElementById('view-student-body').innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;padding-bottom:20px;border-bottom:1px solid var(--border);">
      <div class="avatar" style="background:${col};width:52px;height:52px;font-size:18px;">${initials(s.first_name, s.last_name)}</div>
      <div>
        <div style="font-size:18px;font-weight:600;">${s.first_name} ${s.last_name}</div>
        <div style="font-size:13px;color:var(--text-muted);">${s.student_id} &middot; ${statusBadge(s.status)}</div>
      </div>
    </div>
    <div class="record-section">
      <div class="record-section-title">Personal Information</div>
      <div class="record-row"><div class="record-key">Email</div><div class="record-val">${s.email}</div></div>
      <div class="record-row"><div class="record-key">Phone</div><div class="record-val">${s.phone || '—'}</div></div>
      <div class="record-row"><div class="record-key">Birth Date</div><div class="record-val">${s.birth_date || '—'}</div></div>
      <div class="record-row"><div class="record-key">Address</div><div class="record-val">${s.address || '—'}</div></div>
    </div>
    <div class="record-section">
      <div class="record-section-title">Academic Information</div>
      <div class="record-row"><div class="record-key">Year Level</div><div class="record-val">${s.year_level ? s.year_level + 'th Year' : '—'}</div></div>
      <div class="record-row"><div class="record-key">GPA</div><div class="record-val">${s.gpa ? parseFloat(s.gpa).toFixed(2) : '—'}</div></div>
    </div>
    <div class="record-section">
      <div class="record-section-title">Enrollments (${enrList.length})</div>
      ${enrList.length ? enrList.map(e => `
        <div class="record-row">
          <div class="record-key">${e.school_year}</div>
          <div class="record-val">${getCourseName(e.course_id)} &middot; ${e.semester} &middot; ${remarksBadge(e.remarks)}</div>
        </div>`).join('') : '<div style="color:var(--text-muted);font-size:13px;">No enrollments found.</div>'}
    </div>`;
  openModal('modal-view-student');
}

function deleteStudent(id) {
  const s = students.find(x => x.id === id);
  confirmAction('Delete Student', `Delete "${s.first_name} ${s.last_name}" and all their enrollment records? This cannot be undone.`, async () => {
    try {
      const response = await fetch(`${API}?resource=students&id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (result.error) throw new Error(result.error);

      toast('Student deleted.', 'error');
      await refreshData();
      renderStudents();
      renderDashboard();
    } catch (err) {
      toast(err.message || 'Failed to delete student.', 'error');
    }
  });
}

let coursePage = 1;

function renderCourses() {
  const q = document.getElementById('course-search').value.toLowerCase();
  const fDept = document.getElementById('course-filter-dept').value;


  const deptSel = document.getElementById('course-filter-dept');
  const depts = [...new Set(courses.map(c => c.department))];
  const curDept = deptSel.value;
  deptSel.innerHTML = '<option value="">All Departments</option>' + depts.map(d => `<option value="${d}"${curDept === d ? ' selected' : ''}>${d}</option>`).join('');

  let list = courses.filter(c => {
    if (q && !(c.course_name + c.course_code + c.department).toLowerCase().includes(q)) return false;
    if (fDept && c.department !== fDept) return false;
    return true;
  });

  document.getElementById('course-count').textContent = `${list.length} course${list.length !== 1 ? 's' : ''}`;
  const tbody = document.getElementById('courses-tbody');
  const empty = document.getElementById('courses-empty');

  const total = list.length;
  const pages = Math.ceil(total / PER_PAGE) || 1;
  if (coursePage > pages) coursePage = 1;
  const slice = list.slice((coursePage - 1) * PER_PAGE, coursePage * PER_PAGE);

  if (!slice.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    document.getElementById('courses-pagination').innerHTML = '';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = slice.map(c => {
    const cnt = enrollments.filter(e => e.course_id === c.id).length;
    return `<tr>
      <td><strong>${c.course_name}</strong>${c.description ? `<br><span style="font-size:12px;color:var(--text-muted);">${c.description}</span>` : ''}</td>
      <td><span class="badge badge-gray">${c.course_code}</span></td>
      <td class="td-muted">${c.department}</td>
      <td class="td-muted">${c.units} units</td>
      <td><span class="badge badge-blue">${cnt} student${cnt !== 1 ? 's' : ''}</span></td>
      <td><div class="td-actions" style="justify-content:flex-end;">
        <button class="btn-icon" title="Edit" onclick="openEditCourse(${c.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg></button>
        <button class="btn-icon danger" title="Delete" onclick="deleteCourse(${c.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="m3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6h16Z"/></svg></button>
      </div></td>
    </tr>`;
  }).join('');

  let pag = `<div class="pagination-info">Showing ${(coursePage - 1) * PER_PAGE + 1}–${Math.min(coursePage * PER_PAGE, total)} of ${total}</div><div class="pagination-btns">`;
  pag += `<button class="page-btn" onclick="coursePage--;renderCourses()" ${coursePage === 1 ? 'disabled' : ''}>‹</button>`;
  for (let i = 1; i <= pages; i++) pag += `<button class="page-btn${i === coursePage ? ' active' : ''}" onclick="coursePage=${i};renderCourses()">${i}</button>`;
  pag += `<button class="page-btn" onclick="coursePage++;renderCourses()" ${coursePage === pages ? 'disabled' : ''}>›</button>`;
  pag += '</div>';
  document.getElementById('courses-pagination').innerHTML = pag;
}

function openAddCourse() {
  document.getElementById('modal-course-title').textContent = 'Add Course';
  document.getElementById('course-edit-id').value = '';
  ['course_name', 'course_code', 'department', 'description'].forEach(f => document.getElementById('c-' + f).value = '');
  document.getElementById('c-units').value = '';
  clearValidationEffects('modal-course');
  openModal('modal-course');
}

function openEditCourse(id) {
  const c = courses.find(x => x.id === id);
  if (!c) return;
  document.getElementById('modal-course-title').textContent = 'Edit Course';
  document.getElementById('course-edit-id').value = id;
  document.getElementById('c-course_name').value = c.course_name || '';
  document.getElementById('c-course_code').value = c.course_code || '';
  document.getElementById('c-department').value = c.department || '';
  document.getElementById('c-units').value = c.units || '';
  document.getElementById('c-description').value = c.description || '';
  clearValidationEffects('modal-course');
  validate(COURSE_VALIDATION_RULES);
  openModal('modal-course');
}

async function saveCourse() {
  const ok = validate(COURSE_VALIDATION_RULES);
  if (!ok) return;
  const editId = +document.getElementById('course-edit-id').value;
  const data = {
    course_name: document.getElementById('c-course_name').value.trim(),
    course_code: document.getElementById('c-course_code').value.trim().toUpperCase(),
    department: document.getElementById('c-department').value.trim(),
    units: +document.getElementById('c-units').value,
    description: document.getElementById('c-description').value.trim(),
  };

  try {
    const url = editId ? `${API}?resource=courses&id=${editId}` : `${API}?resource=courses`;
    const method = editId ? 'PUT' : 'POST';
    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.error) throw new Error(result.error);

    toast(editId ? 'Course updated successfully.' : 'Course added successfully.');
    closeModal('modal-course');
    await refreshData();
    renderCourses();
    renderDashboard();
  } catch (err) {
    toast(err.message || 'Failed to save course.', 'error');
  }
}

function deleteCourse(id) {
  const c = courses.find(x => x.id === id);
  confirmAction('Delete Course', `Delete "${c.course_name}"? All enrollments linked to this course will also be removed.`, async () => {
    try {
      const response = await fetch(`${API}?resource=courses&id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (result.error) throw new Error(result.error);

      toast('Course deleted.', 'error');
      await refreshData();
      renderCourses();
      renderDashboard();
    } catch (err) {
      toast(err.message || 'Failed to delete course.', 'error');
    }
  });
}

let enrollmentPage = 1;

function renderEnrollments() {
  const q = document.getElementById('enrollment-search').value.toLowerCase();
  const fGrade = document.getElementById('enrollment-filter-grade').value;

  let list = enrollments.filter(e => {
    const sName = getStudentName(e.student_id).toLowerCase();
    const cName = getCourseName(e.course_id).toLowerCase();
    if (q && !(sName + cName + e.school_year).includes(q)) return false;
    if (fGrade && e.grade !== fGrade) return false;
    return true;
  });

  const tbody = document.getElementById('enrollments-tbody');
  const empty = document.getElementById('enrollments-empty');

  const total = list.length;
  const pages = Math.ceil(total / PER_PAGE) || 1;
  if (enrollmentPage > pages) enrollmentPage = 1;
  const slice = list.slice((enrollmentPage - 1) * PER_PAGE, enrollmentPage * PER_PAGE);

  if (!slice.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    document.getElementById('enrollments-pagination').innerHTML = '';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = slice.map(e => `<tr>
    <td><strong>${getStudentName(e.student_id)}</strong></td>
    <td class="td-muted">${getCourseName(e.course_id)}</td>
    <td class="td-muted">${e.school_year}</td>
    <td class="td-muted">${e.semester}</td>
    <td>${e.grade ? `<strong>${e.grade}</strong>` : '<span class="td-muted">—</span>'}</td>
    <td>${remarksBadge(e.remarks)}</td>
    <td><div class="td-actions" style="justify-content:flex-end;">
      <button class="btn-icon" title="Edit" onclick="openEditEnrollment(${e.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg></button>
      <button class="btn-icon danger" title="Delete" onclick="deleteEnrollment(${e.id})"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="m3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6h16Z"/></svg></button>
    </div></td>
  </tr>`).join('');

  let pag = `<div class="pagination-info">Showing ${(enrollmentPage - 1) * PER_PAGE + 1}–${Math.min(enrollmentPage * PER_PAGE, total)} of ${total}</div><div class="pagination-btns">`;
  pag += `<button class="page-btn" onclick="enrollmentPage--;renderEnrollments()" ${enrollmentPage === 1 ? 'disabled' : ''}>‹</button>`;
  for (let i = 1; i <= pages; i++) pag += `<button class="page-btn${i === enrollmentPage ? ' active' : ''}" onclick="enrollmentPage=${i};renderEnrollments()">${i}</button>`;
  pag += `<button class="page-btn" onclick="enrollmentPage++;renderEnrollments()" ${enrollmentPage === pages ? 'disabled' : ''}>›</button>`;
  pag += '</div>';
  document.getElementById('enrollments-pagination').innerHTML = pag;
}

function openAddEnrollment() {
  document.getElementById('modal-enrollment-title').textContent = 'New Enrollment';
  document.getElementById('enrollment-edit-id').value = '';
  const sSel = document.getElementById('e-student_id');
  sSel.innerHTML = '<option value="">Select student…</option>' + students.map(s => `<option value="${s.id}">${s.first_name} ${s.last_name} (${s.student_id})</option>`).join('');
  const cSel = document.getElementById('e-course_id');
  cSel.innerHTML = '<option value="">Select course…</option>' + courses.map(c => `<option value="${c.id}">${c.course_code} – ${c.course_name}</option>`).join('');
  document.getElementById('e-school_year').value = '';
  document.getElementById('e-semester').value = '';
  document.getElementById('e-grade').value = '';
  document.getElementById('e-remarks').value = 'Ongoing';
  clearValidationEffects('modal-enrollment');
  openModal('modal-enrollment');
}

function openEditEnrollment(id) {
  const e = enrollments.find(x => x.id === id);
  if (!e) return;
  document.getElementById('modal-enrollment-title').textContent = 'Edit Enrollment';
  document.getElementById('enrollment-edit-id').value = id;
  const sSel = document.getElementById('e-student_id');
  sSel.innerHTML = '<option value="">Select student…</option>' + students.map(s => `<option value="${s.id}"${s.id === e.student_id ? ' selected' : ''}>${s.first_name} ${s.last_name} (${s.student_id})</option>`).join('');
  const cSel = document.getElementById('e-course_id');
  cSel.innerHTML = '<option value="">Select course…</option>' + courses.map(c => `<option value="${c.id}"${c.id === e.course_id ? ' selected' : ''}>${c.course_code} – ${c.course_name}</option>`).join('');
  document.getElementById('e-school_year').value = e.school_year || '';
  document.getElementById('e-semester').value = e.semester || '';
  document.getElementById('e-grade').value = e.grade || '';
  document.getElementById('e-remarks').value = e.remarks || 'Ongoing';
  clearValidationEffects('modal-enrollment');
  validate(ENROLLMENT_VALIDATION_RULES);
  openModal('modal-enrollment');
}

async function saveEnrollment() {
  const ok = validate(ENROLLMENT_VALIDATION_RULES);
  if (!ok) return;
  const editId = +document.getElementById('enrollment-edit-id').value;
  const data = {
    student_id: +document.getElementById('e-student_id').value,
    course_id: +document.getElementById('e-course_id').value,
    school_year: document.getElementById('e-school_year').value.trim(),
    semester: document.getElementById('e-semester').value,
    grade: document.getElementById('e-grade').value || null,
    remarks: document.getElementById('e-remarks').value,
  };

  try {
    const url = editId ? `${API}?resource=enrollments&id=${editId}` : `${API}?resource=enrollments`;
    const method = editId ? 'PUT' : 'POST';
    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.error) throw new Error(result.error);

    toast(editId ? 'Enrollment updated.' : 'Enrollment added.');
    closeModal('modal-enrollment');
    await refreshData();
    renderEnrollments();
    renderDashboard();
  } catch (err) {
    toast(err.message || 'Failed to save enrollment.', 'error');
  }
}

function deleteEnrollment(id) {
  confirmAction('Delete Enrollment', 'Remove this enrollment record? This cannot be undone.', async () => {
    try {
      const response = await fetch(`${API}?resource=enrollments&id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (result.error) throw new Error(result.error);

      toast('Enrollment removed.', 'error');
      await refreshData();
      renderEnrollments();
      renderDashboard();
    } catch (err) {
      toast(err.message || 'Failed to delete enrollment.', 'error');
    }
  });
}

(async () => {

  setupRealtimeValidation(STUDENT_VALIDATION_RULES);
  setupRealtimeValidation(COURSE_VALIDATION_RULES);
  setupRealtimeValidation(ENROLLMENT_VALIDATION_RULES);
  setupRealtimeValidation(LOGIN_VALIDATION_RULES);


  await checkAuth();
})();