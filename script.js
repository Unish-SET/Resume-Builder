/**
 * Resume Builder — script.js
 * Modular, event-driven, no global pollution.
 * ─────────────────────────────────────────────
 */

/* ============================================================
   STATE MODULE
   ============================================================ */
const State = (() => {
  const defaults = {
    skills: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    languages: [],
    photoDataUrl: null,
    template: 'classic', // 'classic' | 'modern'
    theme: 'light',
  };

  let data = { ...defaults };

  return {
    get: () => data,
    set: (partial) => { data = { ...data, ...partial }; },
    reset: () => { data = { ...defaults }; },
    serialize: () => JSON.stringify(data),
    hydrate: (json) => {
      try {
        const parsed = JSON.parse(json);
        data = { ...defaults, ...parsed };
        return true;
      } catch { return false; }
    },
  };
})();

/* ============================================================
   UTILS MODULE
   ============================================================ */
const Utils = {
  /** Generate a simple unique id */
  uid: () => '_' + Math.random().toString(36).slice(2, 9),

  /** Show Bootstrap toast */
  toast: (msg, type = 'success') => {
    const el = document.getElementById('appToast');
    const body = document.getElementById('toastBody');
    body.textContent = msg;
    el.className = `toast align-items-center border-0 text-bg-${type}`;
    bootstrap.Toast.getOrCreateInstance(el, { delay: 2500 }).show();
  },

  /** Sanitize HTML to avoid XSS in preview */
  esc: (str) => {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  /** Format date range */
  dateRange: (start, end, current) => {
    if (!start && !end) return '';
    const s = start || '';
    const e = current ? 'Present' : (end || '');
    return [s, e].filter(Boolean).join(' – ');
  },
};

/* ============================================================
   VALIDATORS MODULE
   ============================================================ */
const Validators = {
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  phone: (v) => v.replace(/\D/g, '').length >= 10,

  /**
   * Validate the personal info form.
   * Returns true if valid, marks fields otherwise.
   */
  personal: () => {
    const fields = [
      { id: 'fullName',  check: (v) => v.trim().length > 0,      msg: 'Full name is required.' },
      { id: 'email',     check: Validators.email,                 msg: 'Valid email required.' },
      { id: 'phone',     check: Validators.phone,                 msg: 'Valid phone required (≥10 digits).' },
      { id: 'summary',   check: (v) => v.trim().length > 0,       msg: 'Summary is required.' },
    ];

    let valid = true;
    fields.forEach(({ id, check, msg }) => {
      const el = document.getElementById(id);
      const feedback = el.nextElementSibling;
      const value = el.value;

      if (!check(value)) {
        el.classList.add('is-invalid');
        el.classList.remove('is-valid');
        if (feedback && feedback.classList.contains('invalid-feedback')) {
          feedback.textContent = msg;
        }
        valid = false;
      } else {
        el.classList.remove('is-invalid');
        el.classList.add('is-valid');
      }
    });

    return valid;
  },
};

/* ============================================================
   FORM READER MODULE
   Reads all form values into a plain object
   ============================================================ */
const FormReader = {
  personal: () => ({
    fullName:  document.getElementById('fullName').value.trim(),
    roleTitle: document.getElementById('roleTitle').value.trim(),
    phone:     document.getElementById('phone').value.trim(),
    email:     document.getElementById('email').value.trim(),
    location:  document.getElementById('location').value.trim(),
    linkedin:  document.getElementById('linkedin').value.trim(),
    portfolio: document.getElementById('portfolio').value.trim(),
    summary:   document.getElementById('summary').value.trim(),
  }),

  hobbies: () => document.getElementById('hobbies').value.trim(),
};

/* ============================================================
   FORM WRITER MODULE
   Writes data back into the form (for localStorage restore)
   ============================================================ */
const FormWriter = {
  personal: (p) => {
    if (!p) return;
    ['fullName','roleTitle','phone','email','location','linkedin','portfolio','summary'].forEach(id => {
      const el = document.getElementById(id);
      if (el && p[id] !== undefined) el.value = p[id];
    });
    // Update char counter
    CharCounter.update();
  },

  hobbies: (h) => {
    if (h !== undefined) document.getElementById('hobbies').value = h;
  },
};

/* ============================================================
   CHAR COUNTER MODULE
   ============================================================ */
const CharCounter = {
  update: () => {
    const ta = document.getElementById('summary');
    const counter = document.getElementById('summaryCounter');
    const len = ta.value.length;
    counter.textContent = `${len} / 500`;
    counter.classList.toggle('warning', len > 450);
  },

  init: () => {
    document.getElementById('summary').addEventListener('input', CharCounter.update);
  },
};

/* ============================================================
   SKILLS MODULE
   ============================================================ */
const SkillsModule = (() => {
  const _render = (containerId, arr, onRemove) => {
    const c = document.getElementById(containerId);
    if (!c) return;
    c.innerHTML = '';
    arr.forEach((item, i) => {
      const badge = document.createElement('span');
      badge.className = 'skill-badge';
      badge.innerHTML = `${Utils.esc(item)}
        <button class="remove-skill" title="Remove" aria-label="Remove ${Utils.esc(item)}">
          <i class="bi bi-x"></i>
        </button>`;
      badge.querySelector('.remove-skill').addEventListener('click', () => onRemove(i));
      c.appendChild(badge);
    });
  };

  const _add = (inputId, containerId, arrKey) => {
    const input = document.getElementById(inputId);
    const value = input.value.trim();
    if (!value) return;
    const arr = State.get()[arrKey];
    // Prevent duplicates
    if (arr.includes(value)) {
      Utils.toast('Already added!', 'warning');
      return;
    }
    State.set({ [arrKey]: [...arr, value] });
    input.value = '';
    _render(containerId, State.get()[arrKey], (i) => {
      const updated = [...State.get()[arrKey]];
      updated.splice(i, 1);
      State.set({ [arrKey]: updated });
      _render(containerId, State.get()[arrKey], arguments.callee);
    });
  };

  // Expose a clean add+render cycle
  const addAndRender = (inputId, containerId, arrKey) => {
    const input = document.getElementById(inputId);
    const value = input.value.trim();
    if (!value) return;
    const arr = [...State.get()[arrKey]];
    if (arr.includes(value)) { Utils.toast('Already added!', 'warning'); return; }
    arr.push(value);
    State.set({ [arrKey]: arr });
    input.value = '';
    renderAll(containerId, arrKey);
  };

  const renderAll = (containerId, arrKey) => {
    const arr = State.get()[arrKey];
    _render(containerId, arr, (i) => {
      const updated = [...State.get()[arrKey]];
      updated.splice(i, 1);
      State.set({ [arrKey]: updated });
      renderAll(containerId, arrKey);
    });
  };

  return { addAndRender, renderAll };
})();

/* ============================================================
   EXPERIENCE MODULE
   ============================================================ */
const ExperienceModule = (() => {
  const renderAll = () => {
    const c = document.getElementById('experienceContainer');
    c.innerHTML = '';
    State.get().experience.forEach((exp, i) => renderCard(exp, i));
  };

  const renderCard = (exp = {}, index) => {
    const c = document.getElementById('experienceContainer');
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.dataset.index = index;
    card.innerHTML = `
      <div class="entry-card-header">
        <span class="entry-num">Experience #${index + 1}</span>
        <button class="btn-remove btn-remove-exp"><i class="bi bi-trash3 me-1"></i>Remove</button>
      </div>
      <div class="row g-2">
        <div class="col-12 col-sm-6">
          <label class="form-label">Company Name</label>
          <input type="text" class="form-control custom-input exp-company" value="${Utils.esc(exp.company||'')}" placeholder="Acme Corp" />
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Job Title</label>
          <input type="text" class="form-control custom-input exp-title" value="${Utils.esc(exp.title||'')}" placeholder="Senior Engineer" />
        </div>
        <div class="col-6 col-sm-3">
          <label class="form-label">Start</label>
          <input type="month" class="form-control custom-input exp-start" value="${Utils.esc(exp.start||'')}" />
        </div>
        <div class="col-6 col-sm-3">
          <label class="form-label">End</label>
          <input type="month" class="form-control custom-input exp-end" value="${Utils.esc(exp.end||'')}" ${exp.current ? 'disabled' : ''} />
        </div>
        <div class="col-12 col-sm-6 d-flex align-items-end">
          <div class="form-check mb-1">
            <input class="form-check-input exp-current" type="checkbox" id="expCurrent${index}" ${exp.current ? 'checked' : ''} />
            <label class="form-check-label" for="expCurrent${index}" style="font-size:.82rem;">Currently Working</label>
          </div>
        </div>
        <div class="col-12">
          <label class="form-label">Responsibilities</label>
          <textarea class="form-control custom-input exp-resp" rows="3" placeholder="• Led a team of…">${Utils.esc(exp.responsibilities||'')}</textarea>
        </div>
      </div>`;

    // Remove
    card.querySelector('.btn-remove-exp').addEventListener('click', () => {
      const arr = [...State.get().experience];
      arr.splice(index, 1);
      State.set({ experience: arr });
      renderAll();
    });

    // Current checkbox toggles end date
    const currentCb = card.querySelector('.exp-current');
    const endInput = card.querySelector('.exp-end');
    currentCb.addEventListener('change', () => {
      endInput.disabled = currentCb.checked;
      syncCard(card, index);
    });

    // Sync on input
    card.querySelectorAll('input, textarea').forEach(el => {
      el.addEventListener('input', () => syncCard(card, index));
      el.addEventListener('change', () => syncCard(card, index));
    });

    c.appendChild(card);
  };

  const syncCard = (card, index) => {
    const arr = [...State.get().experience];
    arr[index] = {
      company:         card.querySelector('.exp-company').value.trim(),
      title:           card.querySelector('.exp-title').value.trim(),
      start:           card.querySelector('.exp-start').value,
      end:             card.querySelector('.exp-end').value,
      current:         card.querySelector('.exp-current').checked,
      responsibilities: card.querySelector('.exp-resp').value.trim(),
    };
    State.set({ experience: arr });
  };

  const addNew = () => {
    const arr = [...State.get().experience, {}];
    State.set({ experience: arr });
    renderCard({}, arr.length - 1);
  };

  return { renderAll, addNew };
})();

/* ============================================================
   EDUCATION MODULE
   ============================================================ */
const EducationModule = (() => {
  const renderAll = () => {
    const c = document.getElementById('educationContainer');
    c.innerHTML = '';
    State.get().education.forEach((edu, i) => renderCard(edu, i));
  };

  const renderCard = (edu = {}, index) => {
    const c = document.getElementById('educationContainer');
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.dataset.index = index;
    card.innerHTML = `
      <div class="entry-card-header">
        <span class="entry-num">Education #${index + 1}</span>
        <button class="btn-remove btn-remove-edu"><i class="bi bi-trash3 me-1"></i>Remove</button>
      </div>
      <div class="row g-2">
        <div class="col-12 col-sm-6">
          <label class="form-label">Institution</label>
          <input type="text" class="form-control custom-input edu-inst" value="${Utils.esc(edu.institution||'')}" placeholder="MIT" />
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Degree</label>
          <input type="text" class="form-control custom-input edu-degree" value="${Utils.esc(edu.degree||'')}" placeholder="B.Sc. Computer Science" />
        </div>
        <div class="col-6 col-sm-3">
          <label class="form-label">Start Year</label>
          <input type="number" class="form-control custom-input edu-start" value="${Utils.esc(edu.startYear||'')}" placeholder="2018" min="1970" max="2099" />
        </div>
        <div class="col-6 col-sm-3">
          <label class="form-label">End Year</label>
          <input type="number" class="form-control custom-input edu-end" value="${Utils.esc(edu.endYear||'')}" placeholder="2022" min="1970" max="2099" />
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Score / CGPA <small class="text-muted">(optional)</small></label>
          <input type="text" class="form-control custom-input edu-score" value="${Utils.esc(edu.score||'')}" placeholder="3.9/4.0" />
        </div>
      </div>`;

    card.querySelector('.btn-remove-edu').addEventListener('click', () => {
      const arr = [...State.get().education];
      arr.splice(index, 1);
      State.set({ education: arr });
      renderAll();
    });

    card.querySelectorAll('input').forEach(el => {
      el.addEventListener('input', () => syncCard(card, index));
    });

    c.appendChild(card);
  };

  const syncCard = (card, index) => {
    const arr = [...State.get().education];
    arr[index] = {
      institution: card.querySelector('.edu-inst').value.trim(),
      degree:      card.querySelector('.edu-degree').value.trim(),
      startYear:   card.querySelector('.edu-start').value.trim(),
      endYear:     card.querySelector('.edu-end').value.trim(),
      score:       card.querySelector('.edu-score').value.trim(),
    };
    State.set({ education: arr });
  };

  const addNew = () => {
    const arr = [...State.get().education, {}];
    State.set({ education: arr });
    renderCard({}, arr.length - 1);
  };

  return { renderAll, addNew };
})();

/* ============================================================
   PROJECTS MODULE
   ============================================================ */
const ProjectsModule = (() => {
  const renderAll = () => {
    const c = document.getElementById('projectsContainer');
    c.innerHTML = '';
    State.get().projects.forEach((p, i) => renderCard(p, i));
  };

  const renderCard = (proj = {}, index) => {
    const c = document.getElementById('projectsContainer');
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.dataset.index = index;
    card.innerHTML = `
      <div class="entry-card-header">
        <span class="entry-num">Project #${index + 1}</span>
        <div class="d-flex gap-1">
          <button class="btn-remove btn-move-up" title="Move up"><i class="bi bi-arrow-up"></i></button>
          <button class="btn-remove btn-move-dn" title="Move down"><i class="bi bi-arrow-down"></i></button>
          <button class="btn-remove btn-remove-proj"><i class="bi bi-trash3 me-1"></i>Remove</button>
        </div>
      </div>
      <div class="row g-2">
        <div class="col-12 col-sm-6">
          <label class="form-label">Project Title</label>
          <input type="text" class="form-control custom-input proj-title" value="${Utils.esc(proj.title||'')}" placeholder="Portfolio Website" />
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Tech Stack</label>
          <input type="text" class="form-control custom-input proj-stack" value="${Utils.esc(proj.stack||'')}" placeholder="React, Node.js, MongoDB" />
        </div>
        <div class="col-12">
          <label class="form-label">Description</label>
          <textarea class="form-control custom-input proj-desc" rows="2" placeholder="Built a portfolio site…">${Utils.esc(proj.description||'')}</textarea>
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Live Link <small class="text-muted">(optional)</small></label>
          <input type="url" class="form-control custom-input proj-live" value="${Utils.esc(proj.liveLink||'')}" placeholder="https://my-app.com" />
        </div>
        <div class="col-12 col-sm-6">
          <label class="form-label">Repo Link <small class="text-muted">(optional)</small></label>
          <input type="url" class="form-control custom-input proj-repo" value="${Utils.esc(proj.repoLink||'')}" placeholder="https://github.com/…" />
        </div>
      </div>`;

    // Remove
    card.querySelector('.btn-remove-proj').addEventListener('click', () => {
      const arr = [...State.get().projects];
      arr.splice(index, 1);
      State.set({ projects: arr });
      renderAll();
    });

    // Move up
    card.querySelector('.btn-move-up').addEventListener('click', () => {
      if (index === 0) return;
      const arr = [...State.get().projects];
      [arr[index - 1], arr[index]] = [arr[index], arr[index - 1]];
      State.set({ projects: arr });
      renderAll();
    });

    // Move down
    card.querySelector('.btn-move-dn').addEventListener('click', () => {
      const arr = [...State.get().projects];
      if (index >= arr.length - 1) return;
      [arr[index], arr[index + 1]] = [arr[index + 1], arr[index]];
      State.set({ projects: arr });
      renderAll();
    });

    card.querySelectorAll('input, textarea').forEach(el => {
      el.addEventListener('input', () => syncCard(card, index));
    });

    c.appendChild(card);
  };

  const syncCard = (card, index) => {
    const arr = [...State.get().projects];
    arr[index] = {
      title:       card.querySelector('.proj-title').value.trim(),
      stack:       card.querySelector('.proj-stack').value.trim(),
      description: card.querySelector('.proj-desc').value.trim(),
      liveLink:    card.querySelector('.proj-live').value.trim(),
      repoLink:    card.querySelector('.proj-repo').value.trim(),
    };
    State.set({ projects: arr });
  };

  const addNew = () => {
    const arr = [...State.get().projects, {}];
    State.set({ projects: arr });
    renderCard({}, arr.length - 1);
  };

  return { renderAll, addNew };
})();

/* ============================================================
   PREVIEW / RENDERER MODULE
   ============================================================ */
const Renderer = {
  generate: () => {
    const s = State.get();
    const p = FormReader.personal();

    if (s.template === 'modern') {
      Renderer._renderModern(p, s);
    } else {
      Renderer._renderClassic(p, s);
    }
  },

  /* ── CLASSIC TEMPLATE ── */
  _renderClassic: (p, s) => {
    const out = document.getElementById('resumeOutput');
    out.className = 'resume-doc resume-classic';

    const photoHtml = s.photoDataUrl
      ? `<img src="${s.photoDataUrl}" class="rv-photo" alt="Profile photo" />`
      : '';

    const contactItems = [
      p.phone     && `<span><i class="bi bi-telephone" style="color:var(--clr-accent)"></i> ${Utils.esc(p.phone)}</span>`,
      p.email     && `<a href="mailto:${Utils.esc(p.email)}"><i class="bi bi-envelope" style="color:var(--clr-accent)"></i> ${Utils.esc(p.email)}</a>`,
      p.location  && `<span><i class="bi bi-geo-alt" style="color:var(--clr-accent)"></i> ${Utils.esc(p.location)}</span>`,
      p.linkedin  && `<a href="${Utils.esc(p.linkedin)}" target="_blank"><i class="bi bi-linkedin" style="color:var(--clr-accent)"></i> LinkedIn</a>`,
      p.portfolio && `<a href="${Utils.esc(p.portfolio)}" target="_blank"><i class="bi bi-globe" style="color:var(--clr-accent)"></i> Portfolio</a>`,
    ].filter(Boolean).join('');

    const skillsHtml = s.skills.length
      ? `<div class="rv-section">
          <div class="rv-section-title">Skills</div>
          <div class="rv-skills-list">${s.skills.map(sk => `<span class="rv-skill-pill">${Utils.esc(sk)}</span>`).join('')}</div>
        </div>` : '';

    const expSorted = [...s.experience].reverse();
    const expHtml = expSorted.length
      ? `<div class="rv-section">
          <div class="rv-section-title">Experience</div>
          ${expSorted.map(e => `
            <div class="rv-entry">
              <div class="rv-entry-header">
                <div>
                  <div class="rv-entry-title">${Utils.esc(e.title||'')}${e.company ? ` <span style="color:#8a837c;font-weight:400">@ ${Utils.esc(e.company)}</span>` : ''}</div>
                </div>
                <div class="rv-entry-date">${Utils.dateRange(e.start, e.end, e.current)}</div>
              </div>
              ${e.responsibilities ? `<div class="rv-entry-desc">${Utils.esc(e.responsibilities)}</div>` : ''}
            </div>`).join('')}
        </div>` : '';

    const eduHtml = s.education.length
      ? `<div class="rv-section">
          <div class="rv-section-title">Education</div>
          ${s.education.map(e => `
            <div class="rv-entry">
              <div class="rv-entry-header">
                <div>
                  <div class="rv-entry-title">${Utils.esc(e.degree||'')}${e.institution ? ` <span style="color:#8a837c;font-weight:400">— ${Utils.esc(e.institution)}</span>` : ''}</div>
                  ${e.score ? `<div class="rv-entry-sub">Score: ${Utils.esc(e.score)}</div>` : ''}
                </div>
                <div class="rv-entry-date">${[e.startYear, e.endYear].filter(Boolean).join(' – ')}</div>
              </div>
            </div>`).join('')}
        </div>` : '';

    const projHtml = s.projects.length
      ? `<div class="rv-section">
          <div class="rv-section-title">Projects</div>
          ${s.projects.map(pr => `
            <div class="rv-entry">
              <div class="rv-entry-header">
                <div class="rv-entry-title">${Utils.esc(pr.title||'')}</div>
                <div class="d-flex gap-2">
                  ${pr.liveLink ? `<a href="${Utils.esc(pr.liveLink)}" target="_blank" class="rv-link"><i class="bi bi-box-arrow-up-right"></i> Live</a>` : ''}
                  ${pr.repoLink ? `<a href="${Utils.esc(pr.repoLink)}" target="_blank" class="rv-link"><i class="bi bi-github"></i> Repo</a>` : ''}
                </div>
              </div>
              ${pr.stack ? `<div class="rv-tech-stack"><strong>Stack:</strong> ${Utils.esc(pr.stack)}</div>` : ''}
              ${pr.description ? `<div class="rv-entry-desc">${Utils.esc(pr.description)}</div>` : ''}
            </div>`).join('')}
        </div>` : '';

    const extrasHtml = Renderer._extrasClassic(s);

    out.innerHTML = `
      ${photoHtml}
      <div class="rv-header" style="overflow:auto">
        <div class="rv-name">${Utils.esc(p.fullName) || 'Your Name'}</div>
        ${p.roleTitle ? `<div class="rv-role">${Utils.esc(p.roleTitle)}</div>` : ''}
        <div class="rv-contact">${contactItems}</div>
      </div>
      ${p.summary ? `<div class="rv-section"><div class="rv-section-title">Summary</div><div class="rv-summary-text">${Utils.esc(p.summary)}</div></div>` : ''}
      ${skillsHtml}${expHtml}${projHtml}${eduHtml}${extrasHtml}
    `;
  },

  /* ── MODERN TEMPLATE ── */
  _renderModern: (p, s) => {
    const out = document.getElementById('resumeOutput');
    out.className = 'resume-doc resume-modern';

    const photoHtml = s.photoDataUrl
      ? `<div class="rv-photo-wrap"><img src="${s.photoDataUrl}" class="rv-photo" alt="Profile" /></div>` : '';

    const contactItems = [
      p.phone     && `<span><i class="bi bi-telephone me-1"></i>${Utils.esc(p.phone)}</span>`,
      p.email     && `<a href="mailto:${Utils.esc(p.email)}"><i class="bi bi-envelope me-1"></i>${Utils.esc(p.email)}</a>`,
      p.location  && `<span><i class="bi bi-geo-alt me-1"></i>${Utils.esc(p.location)}</span>`,
      p.linkedin  && `<a href="${Utils.esc(p.linkedin)}" target="_blank"><i class="bi bi-linkedin me-1"></i>LinkedIn</a>`,
      p.portfolio && `<a href="${Utils.esc(p.portfolio)}" target="_blank"><i class="bi bi-globe me-1"></i>Portfolio</a>`,
    ].filter(Boolean).join('');

    const sidebar = `
      <div class="rv-sidebar">
        ${photoHtml}
        <div class="rv-name">${Utils.esc(p.fullName) || 'Your Name'}</div>
        ${p.roleTitle ? `<div class="rv-role">${Utils.esc(p.roleTitle)}</div>` : ''}

        <div class="rv-section-title">Contact</div>
        <div class="rv-contact">${contactItems}</div>

        ${s.skills.length ? `
          <div class="rv-section-title">Skills</div>
          <div class="rv-skills-list">${s.skills.map(sk => `<span class="rv-skill-pill">${Utils.esc(sk)}</span>`).join('')}</div>
        ` : ''}

        ${Renderer._extrasSidebar(s)}
      </div>`;

    const expSorted = [...s.experience].reverse();
    const mainCol = `
      <div class="rv-main-col">
        ${p.summary ? `
          <div class="rv-section">
            <div class="rv-section-title">Summary</div>
            <div class="rv-summary-text">${Utils.esc(p.summary)}</div>
          </div>` : ''}

        ${expSorted.length ? `
          <div class="rv-section">
            <div class="rv-section-title">Experience</div>
            ${expSorted.map(e => `
              <div class="rv-entry">
                <div class="rv-entry-header">
                  <div>
                    <div class="rv-entry-title">${Utils.esc(e.title||'')}${e.company ? ` <span style="color:#8a837c;font-weight:400">@ ${Utils.esc(e.company)}</span>` : ''}</div>
                  </div>
                  <div class="rv-entry-date">${Utils.dateRange(e.start, e.end, e.current)}</div>
                </div>
                ${e.responsibilities ? `<div class="rv-entry-desc">${Utils.esc(e.responsibilities)}</div>` : ''}
              </div>`).join('')}
          </div>` : ''}

        ${s.projects.length ? `
          <div class="rv-section">
            <div class="rv-section-title">Projects</div>
            ${s.projects.map(pr => `
              <div class="rv-entry">
                <div class="rv-entry-header">
                  <div class="rv-entry-title">${Utils.esc(pr.title||'')}</div>
                  <div class="d-flex gap-2">
                    ${pr.liveLink ? `<a href="${Utils.esc(pr.liveLink)}" target="_blank" class="rv-link"><i class="bi bi-box-arrow-up-right"></i> Live</a>` : ''}
                    ${pr.repoLink ? `<a href="${Utils.esc(pr.repoLink)}" target="_blank" class="rv-link"><i class="bi bi-github"></i> Repo</a>` : ''}
                  </div>
                </div>
                ${pr.stack ? `<div class="rv-tech-stack"><strong>Stack:</strong> ${Utils.esc(pr.stack)}</div>` : ''}
                ${pr.description ? `<div class="rv-entry-desc">${Utils.esc(pr.description)}</div>` : ''}
              </div>`).join('')}
          </div>` : ''}

        ${s.education.length ? `
          <div class="rv-section">
            <div class="rv-section-title">Education</div>
            ${s.education.map(e => `
              <div class="rv-entry">
                <div class="rv-entry-header">
                  <div>
                    <div class="rv-entry-title">${Utils.esc(e.degree||'')}${e.institution ? ` <span style="color:#8a837c;font-weight:400">— ${Utils.esc(e.institution)}</span>` : ''}</div>
                    ${e.score ? `<div class="rv-entry-sub">Score: ${Utils.esc(e.score)}</div>` : ''}
                  </div>
                  <div class="rv-entry-date">${[e.startYear, e.endYear].filter(Boolean).join(' – ')}</div>
                </div>
              </div>`).join('')}
          </div>` : ''}
      </div>`;

    out.innerHTML = sidebar + mainCol;
  },

  /* ── Extras for classic ── */
  _extrasClassic: (s) => {
    const hobbies = document.getElementById('hobbies').value.trim();
    const parts = [];

    if (s.certifications.length) {
      parts.push(`<div class="rv-section">
        <div class="rv-section-title">Certifications</div>
        <div class="rv-skills-list">${s.certifications.map(c => `<span class="rv-skill-pill">${Utils.esc(c)}</span>`).join('')}</div>
      </div>`);
    }
    if (s.languages.length) {
      parts.push(`<div class="rv-section">
        <div class="rv-section-title">Languages</div>
        <div class="rv-skills-list">${s.languages.map(l => `<span class="rv-skill-pill">${Utils.esc(l)}</span>`).join('')}</div>
      </div>`);
    }
    if (hobbies) {
      parts.push(`<div class="rv-section">
        <div class="rv-section-title">Hobbies & Interests</div>
        <div class="rv-summary-text">${Utils.esc(hobbies)}</div>
      </div>`);
    }

    return parts.join('');
  },

  /* ── Extras for modern sidebar ── */
  _extrasSidebar: (s) => {
    const hobbies = document.getElementById('hobbies').value.trim();
    const parts = [];

    if (s.certifications.length) {
      parts.push(`<div class="rv-section-title">Certifications</div>
        ${s.certifications.map(c => `<div class="rv-extras-item">${Utils.esc(c)}</div>`).join('')}`);
    }
    if (s.languages.length) {
      parts.push(`<div class="rv-section-title">Languages</div>
        ${s.languages.map(l => `<div class="rv-extras-item">${Utils.esc(l)}</div>`).join('')}`);
    }
    if (hobbies) {
      parts.push(`<div class="rv-section-title">Hobbies</div>
        <div class="rv-extras-item">${Utils.esc(hobbies)}</div>`);
    }
    return parts.join('');
  },
};

/* ============================================================
   STORAGE MODULE
   ============================================================ */
const Storage = {
  KEY: 'resumeBuilderData_v2',

  save: () => {
    // Capture current form state first
    const p = FormReader.personal();
    State.set({ personal: p, hobbies: FormReader.hobbies() });
    try {
      localStorage.setItem(Storage.KEY, State.serialize());
      Utils.toast('Saved to browser storage ✓');
    } catch (e) {
      Utils.toast('Save failed — storage may be full', 'danger');
    }
  },

  load: () => {
    const raw = localStorage.getItem(Storage.KEY);
    if (!raw) return false;
    const ok = State.hydrate(raw);
    if (!ok) return false;

    const s = State.get();
    // Restore form fields
    if (s.personal) FormWriter.personal(s.personal);
    FormWriter.hobbies(s.hobbies || '');

    // Restore dynamic sections
    SkillsModule.renderAll('skillsContainer', 'skills');
    SkillsModule.renderAll('certsContainer', 'certifications');
    SkillsModule.renderAll('langsContainer', 'languages');
    ExperienceModule.renderAll();
    EducationModule.renderAll();
    ProjectsModule.renderAll();

    // Restore photo
    if (s.photoDataUrl) {
      document.getElementById('photoPreview').src = s.photoDataUrl;
      document.getElementById('photoPreview').classList.remove('d-none');
      document.getElementById('photoPlaceholder').classList.add('d-none');
      document.getElementById('photoRemove').classList.remove('d-none');
    }

    // Restore template
    document.getElementById('templateToggle').checked = s.template === 'modern';

    // Restore theme
    if (s.theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('themeIcon').className = 'bi bi-sun-fill';
    }

    CharCounter.update();
    return true;
  },

  clear: () => {
    localStorage.removeItem(Storage.KEY);
    State.reset();
    // Clear form fields
    ['fullName','roleTitle','phone','email','location','linkedin','portfolio','summary','hobbies'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    // Clear dynamic sections
    ['experienceContainer','educationContainer','projectsContainer'].forEach(id => {
      document.getElementById(id).innerHTML = '';
    });
    SkillsModule.renderAll('skillsContainer', 'skills');
    SkillsModule.renderAll('certsContainer', 'certifications');
    SkillsModule.renderAll('langsContainer', 'languages');

    // Clear photo
    document.getElementById('photoPreview').src = '';
    document.getElementById('photoPreview').classList.add('d-none');
    document.getElementById('photoPlaceholder').classList.remove('d-none');
    document.getElementById('photoRemove').classList.add('d-none');

    // Reset resume preview
    document.getElementById('resumeOutput').className = 'resume-doc resume-classic';
    document.getElementById('resumeOutput').innerHTML = `
      <div class="resume-empty-state">
        <div class="empty-icon"><i class="bi bi-file-earmark-person"></i></div>
        <h3>Your resume will appear here</h3>
        <p>Fill in the form and click <strong>Generate Resume</strong></p>
      </div>`;

    CharCounter.update();
    Utils.toast('Form cleared', 'secondary');
  },
};

/* ============================================================
   PHOTO MODULE
   ============================================================ */
const PhotoModule = {
  init: () => {
    const area      = document.getElementById('photoUploadArea');
    const input     = document.getElementById('photoInput');
    const preview   = document.getElementById('photoPreview');
    const placeholder = document.getElementById('photoPlaceholder');
    const removeBtn = document.getElementById('photoRemove');

    // Click area → trigger file input
    area.addEventListener('click', (e) => {
      if (e.target === removeBtn || removeBtn.contains(e.target)) return;
      input.click();
    });

    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { Utils.toast('Please select an image file', 'warning'); return; }

      const reader = new FileReader();
      reader.onload = (ev) => {
        const url = ev.target.result;
        State.set({ photoDataUrl: url });
        preview.src = url;
        preview.classList.remove('d-none');
        placeholder.classList.add('d-none');
        removeBtn.classList.remove('d-none');
      };
      reader.readAsDataURL(file);
      input.value = ''; // reset so same file can be re-uploaded
    });

    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      State.set({ photoDataUrl: null });
      preview.src = '';
      preview.classList.add('d-none');
      placeholder.classList.remove('d-none');
      removeBtn.classList.add('d-none');
    });
  },
};

/* ============================================================
   THEME MODULE
   ============================================================ */
const ThemeModule = {
  init: () => {
    document.getElementById('themeToggle').addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const next = isDark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.getElementById('themeIcon').className = isDark ? 'bi bi-moon-stars-fill' : 'bi bi-sun-fill';
      State.set({ theme: next });
    });
  },
};

/* ============================================================
   PDF / PRINT MODULE
   ============================================================ */
const ExportModule = {
  print: () => {
    window.print();
  },

  pdf: () => {
    const el = document.getElementById('resumeOutput');
    if (el.querySelector('.resume-empty-state')) {
      Utils.toast('Generate your resume first!', 'warning');
      return;
    }

    const name = document.getElementById('fullName').value.trim() || 'resume';
    const opt = {
      margin:      [10, 10, 10, 10],
      filename:    `${name.replace(/\s+/g, '_')}_resume.pdf`,
      image:       { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF:       { unit: 'mm', format: 'a4', orientation: 'portrait' },
    };

    Utils.toast('Generating PDF…', 'secondary');
    html2pdf().set(opt).from(el).save().then(() => {
      Utils.toast('PDF downloaded ✓');
    });
  },
};

/* ============================================================
   MAIN APP — bind all events
   ============================================================ */
const App = {
  init: () => {
    // ── Char counter ──
    CharCounter.init();

    // ── Photo ──
    PhotoModule.init();

    // ── Theme ──
    ThemeModule.init();

    // ── Template toggle ──
    document.getElementById('templateToggle').addEventListener('change', (e) => {
      const tpl = e.target.checked ? 'modern' : 'classic';
      State.set({ template: tpl });
      // Re-generate if resume is showing
      if (!document.querySelector('.resume-empty-state')) {
        Renderer.generate();
      }
    });

    // ── Generate buttons ──
    ['btnGenerate', 'btnGenerateBottom'].forEach(id => {
      document.getElementById(id).addEventListener('click', App.handleGenerate);
    });

    // ── Save ──
    document.getElementById('btnSave').addEventListener('click', Storage.save);

    // ── Clear ──
    document.getElementById('btnClear').addEventListener('click', () => {
      if (confirm('Clear all form data?')) Storage.clear();
    });

    // ── Print ──
    document.getElementById('btnPrint').addEventListener('click', ExportModule.print);

    // ── Download PDF ──
    document.getElementById('btnDownload').addEventListener('click', ExportModule.pdf);

    // ── Skills ──
    document.getElementById('btnAddSkill').addEventListener('click', () => {
      SkillsModule.addAndRender('skillInput', 'skillsContainer', 'skills');
    });
    document.getElementById('skillInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); SkillsModule.addAndRender('skillInput', 'skillsContainer', 'skills'); }
    });

    // ── Certifications ──
    document.getElementById('btnAddCert').addEventListener('click', () => {
      SkillsModule.addAndRender('certInput', 'certsContainer', 'certifications');
    });
    document.getElementById('certInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); SkillsModule.addAndRender('certInput', 'certsContainer', 'certifications'); }
    });

    // ── Languages ──
    document.getElementById('btnAddLang').addEventListener('click', () => {
      SkillsModule.addAndRender('langInput', 'langsContainer', 'languages');
    });
    document.getElementById('langInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); SkillsModule.addAndRender('langInput', 'langsContainer', 'languages'); }
    });

    // ── Experience ──
    document.getElementById('btnAddExp').addEventListener('click', ExperienceModule.addNew);

    // ── Education ──
    document.getElementById('btnAddEdu').addEventListener('click', EducationModule.addNew);

    // ── Projects ──
    document.getElementById('btnAddProject').addEventListener('click', ProjectsModule.addNew);

    // ── Clear validation on input ──
    document.querySelectorAll('.custom-input').forEach(el => {
      el.addEventListener('input', () => {
        el.classList.remove('is-invalid');
      });
    });

    // ── Load from localStorage on start ──
    const loaded = Storage.load();
    if (loaded) {
      Utils.toast('Previous resume loaded ✓');
    }
  },

  handleGenerate: () => {
    if (!Validators.personal()) {
      Utils.toast('Please fix the highlighted errors', 'danger');
      // Scroll to form
      document.getElementById('sectionPersonal').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    Renderer.generate();

    // Scroll to preview on mobile
    if (window.innerWidth < 1200) {
      document.getElementById('resumeOutput').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    Utils.toast('Resume generated ✓');
  },
};

/* ── Bootstrap ── */
document.addEventListener('DOMContentLoaded', App.init);
