/* ============================================================================
   Analytica 3D Physics Lab — Reusable Welcome Modal, Guided Tour & Mode Switcher
   Shared across all Practical Labs (P-01 to P-08).
   Requires core/analytica-theme.css for shared layout & theme-aware styles.
   ============================================================================ */

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value) {
  return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)]);
}

function resolveHighlightElements(spec) {
  const raw = typeof spec === 'function' ? spec() : spec;
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const resolved = [];
  for (const item of items) {
    if (!item) continue;
    if (typeof item === 'string') {
      document.querySelectorAll(item).forEach((el) => resolved.push(el));
    } else if (item instanceof Element) {
      resolved.push(item);
    }
  }
  return resolved;
}

function normalizeTip(tipSpec) {
  const raw = typeof tipSpec === 'function' ? tipSpec() : tipSpec;
  if (!raw) return null;
  if (typeof raw === 'string') {
    return { text: raw, kind: 'is-info' };
  }
  if (typeof raw === 'object' && raw.text) {
    let kindClass = '';
    if (raw.kind === 'warn') kindClass = 'is-warn';
    else if (raw.kind === 'info') kindClass = 'is-info';
    else if (raw.kind && raw.kind.startsWith('is-')) kindClass = raw.kind;
    return { text: raw.text, kind: kindClass };
  }
  return null;
}

/**
 * Initializes the standard Analytica Practical Lab guided experience:
 * - Welcome Modal ("ধাপে ধাপে শিখো" / "নিজে করো")
 * - Non-blocking floating step-by-step guide card with live dynamic text & highlights
 * - Mode Switcher ("সিমুলেশন শিখো" / "প্র্যাকটিক্যাল সম্পন্ন করো") & Replay Guide button
 *
 * @param {object} config
 * @returns {object} controller API
 */
export function initLabGuide(config = {}) {
  const {
    labName = 'পদার্থবিজ্ঞান',
    welcomeTitle = `${labName} ল্যাবে স্বাগতম`,
    welcomeSubtitle = 'আপনি কীভাবে শুরু করতে চান?',
    stage,
    panel = null,
    learnPane = null,
    practicalPane = null,
    steps = [],
    initialMode = 'learn',
    showWelcomeOnLoad = true,
    createModeSwitcher = true,
    createReplayButton = true,
    learnLabel = 'সিমুলেশন শিখো',
    practicalLabel = 'প্র্যাকটিক্যাল সম্পন্ন করো',
    replayLabel = '📘 ধাপে ধাপে গাইড চালু করুন',
    practicalButtonLabel = 'এবার প্র্যাকটিক্যাল সম্পন্ন করো →',
    onModeChange = null,
    onGuideStart = null,
    onGuideClose = null,
  } = config;

  if (!stage) {
    throw new Error('initLabGuide: `stage` container element is required.');
  }

  let currentMode = initialMode === 'practical' ? 'practical' : 'learn';
  let guideActive = false;
  let activeStepIdx = -1; // 0-based index into `steps`
  let highlightedNodes = [];

  // ---------- 1. Mode Switcher & Replay Button ----------
  let modeBar = null;
  let modeBtnLearn = null;
  let modeBtnPractical = null;
  let replayBtn = null;

  if (createModeSwitcher && panel) {
    modeBar = document.createElement('div');
    modeBar.className = 'lab-mode-bar';
    modeBar.setAttribute('role', 'tablist');
    modeBar.setAttribute('aria-label', 'ল্যাব মোড নির্বাচন');
    modeBar.innerHTML = `
      <button type="button" class="lab-mode-btn is-learn" role="tab" data-mode="learn"></button>
      <button type="button" class="lab-mode-btn is-practical" role="tab" data-mode="practical"></button>
    `;
    modeBtnLearn = modeBar.querySelector('[data-mode="learn"]');
    modeBtnPractical = modeBar.querySelector('[data-mode="practical"]');
    modeBtnLearn.textContent = learnLabel;
    modeBtnPractical.textContent = practicalLabel;
    panel.prepend(modeBar);
  }

  if (createReplayButton && learnPane) {
    replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'lab-reopen-guide-btn';
    replayBtn.textContent = replayLabel;
    learnPane.prepend(replayBtn);
  }

  // ---------- 2. Welcome Modal ----------
  const welcomeModal = document.createElement('div');
  welcomeModal.className = 'lab-modal-backdrop';
  welcomeModal.hidden = !showWelcomeOnLoad;
  welcomeModal.setAttribute('role', 'dialog');
  welcomeModal.setAttribute('aria-modal', 'true');
  welcomeModal.innerHTML = `
    <div class="lab-modal-card">
      <div class="lab-modal-head">
        <h2 class="lab-modal-title"></h2>
        <p class="lab-modal-sub"></p>
      </div>
      <div class="lab-modal-choices">
        <button type="button" class="lab-choice-btn is-primary" data-choice="guided">
          <span class="lab-choice-title">ধাপে ধাপে শিখো</span>
          <span class="lab-choice-desc">প্রথমবার ব্যবহারকারীদের জন্য: প্রতিটি ধাপ বাংলায় ব্যাখ্যাসহ শিখুন।</span>
        </button>
        <button type="button" class="lab-choice-btn is-outline" data-choice="free">
          <span class="lab-choice-title">নিজে করো</span>
          <span class="lab-choice-desc">সরাসরি সিমুলেশনে গিয়ে নিজেই মান বদলে পরীক্ষা করুন।</span>
        </button>
      </div>
    </div>
  `;
  welcomeModal.querySelector('.lab-modal-title').textContent = welcomeTitle;
  welcomeModal.querySelector('.lab-modal-sub').textContent = welcomeSubtitle;
  document.body.appendChild(welcomeModal);

  const btnWelcomeGuided = welcomeModal.querySelector('[data-choice="guided"]');
  const btnWelcomeFree = welcomeModal.querySelector('[data-choice="free"]');

  // ---------- 3. Floating Non-Blocking Guide Card ----------
  const guideCard = document.createElement('aside');
  guideCard.className = 'lab-guide-card';
  guideCard.hidden = true;
  guideCard.setAttribute('aria-label', 'ধাপে ধাপে শেখার গাইড');
  guideCard.innerHTML = `
    <div class="lab-guide-top">
      <span class="lab-guide-step-pill" data-role="pill"></span>
      <button type="button" class="lab-guide-btn is-close" data-role="close">✕ বন্ধ করুন</button>
    </div>
    <h3 class="lab-guide-title" data-role="title"></h3>
    <p class="lab-guide-body" data-role="body"></p>
    <div class="lab-guide-note" data-role="note" hidden></div>
    <div class="lab-guide-actions">
      <div class="lab-guide-nav">
        <button type="button" class="lab-guide-btn" data-role="prev">← পূর্ববর্তী</button>
        <button type="button" class="lab-guide-btn is-next" data-role="next">পরবর্তী →</button>
      </div>
      <button type="button" class="lab-guide-btn is-finish" data-role="finish" hidden></button>
    </div>
  `;
  stage.appendChild(guideCard);

  const pillEl = guideCard.querySelector('[data-role="pill"]');
  const titleEl = guideCard.querySelector('[data-role="title"]');
  const bodyEl = guideCard.querySelector('[data-role="body"]');
  const noteEl = guideCard.querySelector('[data-role="note"]');
  const btnPrev = guideCard.querySelector('[data-role="prev"]');
  const btnNext = guideCard.querySelector('[data-role="next"]');
  const btnClose = guideCard.querySelector('[data-role="close"]');
  const btnFinish = guideCard.querySelector('[data-role="finish"]');
  btnFinish.textContent = practicalButtonLabel;

  // ---------- 4. Internal Helpers ----------
  function clearHighlights() {
    highlightedNodes.forEach((el) => el.classList.remove('guide-highlight'));
    highlightedNodes = [];
  }

  function applyHighlights(nodes) {
    clearHighlights();
    highlightedNodes = nodes;
    highlightedNodes.forEach((el) => el.classList.add('guide-highlight'));
  }

  function scrollFirstHighlightIntoView() {
    if (highlightedNodes.length === 0) return;
    const target = highlightedNodes[0];
    if (window.innerWidth >= 900) {
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      const stageH = stage.getBoundingClientRect().height;
      const absTop = window.scrollY + target.getBoundingClientRect().top;
      const desiredY = Math.max(0, absTop - (52 + stageH + 14));
      window.scrollTo({ top: desiredY, behavior: 'smooth' });
    }
  }

  function syncModeUI() {
    const isLearn = currentMode === 'learn';
    if (modeBtnLearn && modeBtnPractical) {
      modeBtnLearn.classList.toggle('is-active', isLearn);
      modeBtnLearn.setAttribute('aria-selected', String(isLearn));
      modeBtnPractical.classList.toggle('is-active', !isLearn);
      modeBtnPractical.setAttribute('aria-selected', String(!isLearn));
    }
    if (learnPane) learnPane.hidden = !isLearn;
    if (practicalPane) practicalPane.hidden = isLearn;
  }

  function setMode(nextMode, { silent = false } = {}) {
    const normalized = nextMode === 'practical' ? 'practical' : 'learn';
    const changed = currentMode !== normalized;
    if (!changed && !silent) {
      syncModeUI();
      return;
    }

    if (normalized === 'practical' && guideActive) {
      closeGuide({ silent: true });
    }

    currentMode = normalized;
    syncModeUI();

    if (!silent && typeof onModeChange === 'function') {
      onModeChange(currentMode);
    }
  }

  function renderCurrentStep({ shouldScroll = false } = {}) {
    if (!guideActive || activeStepIdx < 0 || activeStepIdx >= steps.length) return;
    const stepCfg = steps[activeStepIdx];
    const total = steps.length;
    const stepNum = activeStepIdx + 1;

    pillEl.textContent = `ধাপ ${toBanglaDigits(stepNum)} / ${toBanglaDigits(total)}`;
    titleEl.textContent = typeof stepCfg.title === 'function' ? stepCfg.title() : (stepCfg.title || '');
    bodyEl.textContent =
      typeof stepCfg.getBody === 'function'
        ? stepCfg.getBody()
        : (stepCfg.body || '');

    const tipData = normalizeTip(stepCfg.getTip ?? stepCfg.tip);
    if (tipData) {
      noteEl.hidden = false;
      noteEl.className = `lab-guide-note ${tipData.kind}`.trim();
      noteEl.textContent = tipData.text;
    } else {
      noteEl.hidden = true;
    }

    btnPrev.disabled = stepNum <= 1;
    btnNext.hidden = stepNum >= total;
    btnFinish.hidden = stepNum < total;

    const nodes = resolveHighlightElements(stepCfg.highlightSelector);
    applyHighlights(nodes);

    if (shouldScroll) {
      scrollFirstHighlightIntoView();
    }
  }

  function goToStep(stepNumber) {
    if (steps.length === 0) return;
    const targetIdx = Math.max(0, Math.min(steps.length - 1, stepNumber - 1));
    const wasActive = guideActive;
    const prevIdx = activeStepIdx;

    if (currentMode !== 'learn') {
      setMode('learn');
    }

    if (wasActive && prevIdx >= 0 && prevIdx !== targetIdx) {
      const prevStep = steps[prevIdx];
      if (typeof prevStep.onExit === 'function') {
        prevStep.onExit({ step: prevIdx + 1, nextStep: targetIdx + 1, closing: false });
      }
    }

    guideActive = true;
    activeStepIdx = targetIdx;
    document.body.classList.add('is-guide-open');
    guideCard.hidden = false;

    if (!wasActive && typeof onGuideStart === 'function') {
      onGuideStart();
    }

    const nextStep = steps[targetIdx];
    if (typeof nextStep.onEnter === 'function') {
      nextStep.onEnter({
        step: targetIdx + 1,
        prevStep: prevIdx >= 0 ? prevIdx + 1 : null,
      });
    }

    renderCurrentStep({ shouldScroll: true });
  }

  function startGuide(stepNumber = 1) {
    closeWelcomeModal();
    goToStep(stepNumber);
  }

  function closeGuide({ silent = false } = {}) {
    if (!guideActive) return;
    const prevIdx = activeStepIdx;
    if (prevIdx >= 0 && steps[prevIdx] && typeof steps[prevIdx].onExit === 'function') {
      steps[prevIdx].onExit({ step: prevIdx + 1, nextStep: null, closing: true });
    }

    guideActive = false;
    activeStepIdx = -1;
    document.body.classList.remove('is-guide-open');
    guideCard.hidden = true;
    clearHighlights();

    if (!silent && typeof onGuideClose === 'function') {
      onGuideClose();
    }
  }

  function refresh() {
    if (guideActive) {
      renderCurrentStep({ shouldScroll: false });
    }
  }

  function openWelcomeModal() {
    welcomeModal.hidden = false;
  }

  function closeWelcomeModal() {
    welcomeModal.hidden = true;
  }

  // ---------- 5. Event Listeners ----------
  const handleFree = () => closeWelcomeModal();
  const handleGuided = () => startGuide(1);
  const handleReplay = () => startGuide(1);
  const handlePrev = () => goToStep(activeStepIdx); // 1-based prev of (activeStepIdx + 1)
  const handleNext = () => goToStep(activeStepIdx + 2);
  const handleClose = () => closeGuide();
  const handleFinish = () => {
    closeGuide({ silent: true });
    setMode('practical');
  };
  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && !welcomeModal.hidden) {
      closeWelcomeModal();
    }
  };
  const handleLearnBtn = () => setMode('learn');
  const handlePracticalBtn = () => setMode('practical');

  btnWelcomeFree.addEventListener('click', handleFree);
  btnWelcomeGuided.addEventListener('click', handleGuided);
  if (replayBtn) replayBtn.addEventListener('click', handleReplay);
  btnPrev.addEventListener('click', handlePrev);
  btnNext.addEventListener('click', handleNext);
  btnClose.addEventListener('click', handleClose);
  btnFinish.addEventListener('click', handleFinish);
  window.addEventListener('keydown', handleKeyDown);
  if (modeBtnLearn) modeBtnLearn.addEventListener('click', handleLearnBtn);
  if (modeBtnPractical) modeBtnPractical.addEventListener('click', handlePracticalBtn);

  syncModeUI();

  function dispose() {
    btnWelcomeFree.removeEventListener('click', handleFree);
    btnWelcomeGuided.removeEventListener('click', handleGuided);
    if (replayBtn) replayBtn.removeEventListener('click', handleReplay);
    btnPrev.removeEventListener('click', handlePrev);
    btnNext.removeEventListener('click', handleNext);
    btnClose.removeEventListener('click', handleClose);
    btnFinish.removeEventListener('click', handleFinish);
    window.removeEventListener('keydown', handleKeyDown);
    if (modeBtnLearn) modeBtnLearn.removeEventListener('click', handleLearnBtn);
    if (modeBtnPractical) modeBtnPractical.removeEventListener('click', handlePracticalBtn);
    clearHighlights();
    document.body.classList.remove('is-guide-open');
    welcomeModal.remove();
    guideCard.remove();
    if (modeBar) modeBar.remove();
    if (replayBtn) replayBtn.remove();
  }

  return {
    startGuide,
    goToStep,
    closeGuide,
    refresh,
    setMode,
    getMode: () => currentMode,
    isGuideActive: () => guideActive,
    getCurrentStep: () => (guideActive ? activeStepIdx + 1 : 0),
    openWelcomeModal,
    closeWelcomeModal,
    elements: {
      welcomeModal,
      guideCard,
      modeBar,
      modeBtnLearn,
      modeBtnPractical,
      replayBtn,
    },
    dispose,
  };
}

/**
 * Displays a reusable Congratulations / Completion Modal after a student
 * passes all strict verification checks in Practical Mode.
 *
 * @param {Object} [options]
 * @param {string} [options.labTitle] - Bangla title of the completed lab
 * @param {string} [options.resultSummary] - Verified measurement summary string
 * @param {string|null} [options.nextLabUrl] - Relative URL to the next lab (falls back to ../../index.html)
 * @param {string} [options.nextLabTitle] - Bangla title of the next lab
 */
export function showCompletionModal({
  labTitle = '',
  resultSummary = '',
  nextLabUrl = null,
  nextLabTitle = '',
} = {}) {
  const existing = document.getElementById('lab-completion-modal');
  if (existing) existing.remove();

  const hasNext = Boolean(nextLabUrl && nextLabTitle);
  const primaryHref = hasNext ? nextLabUrl : '../../index.html';
  const primaryLabel = hasNext
    ? `পরের এক্সপেরিমেন্ট: ${nextLabTitle} →`
    : 'ল্যাব হাবে ফিরুন →';

  const backdrop = document.createElement('div');
  backdrop.id = 'lab-completion-modal';
  backdrop.className = 'lab-modal-backdrop lab-completion-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'lab-completion-title');

  const card = document.createElement('div');
  card.className = 'lab-modal-card lab-completion-card';

  const badgeWrap = document.createElement('div');
  badgeWrap.className = 'lab-completion-badge';
  badgeWrap.setAttribute('aria-hidden', 'true');
  badgeWrap.innerHTML =
    '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

  const head = document.createElement('div');
  head.className = 'lab-completion-head';

  const titleEl = document.createElement('h2');
  titleEl.id = 'lab-completion-title';
  titleEl.className = 'lab-modal-title lab-completion-title';
  titleEl.textContent = 'অভিনন্দন! প্র্যাকটিক্যালটি সফলভাবে সম্পন্ন হয়েছে';
  head.appendChild(titleEl);

  if (labTitle) {
    const subEl = document.createElement('p');
    subEl.className = 'lab-modal-sub lab-completion-sub';
    subEl.textContent = labTitle;
    head.appendChild(subEl);
  }

  card.appendChild(badgeWrap);
  card.appendChild(head);

  if (resultSummary) {
    const summaryBox = document.createElement('div');
    summaryBox.className = 'lab-completion-summary';

    const summaryLbl = document.createElement('span');
    summaryLbl.className = 'lab-completion-summary-label';
    summaryLbl.textContent = 'যাচাইকৃত ফলাফল';

    const summaryVal = document.createElement('div');
    summaryVal.className = 'lab-completion-summary-text';
    summaryVal.textContent = resultSummary;

    summaryBox.appendChild(summaryLbl);
    summaryBox.appendChild(summaryVal);
    card.appendChild(summaryBox);
  }

  const actions = document.createElement('div');
  actions.className = 'lab-completion-actions';

  const primaryLink = document.createElement('a');
  primaryLink.className = 'lab-completion-btn is-primary';
  primaryLink.href = primaryHref;
  primaryLink.textContent = primaryLabel;

  const stayBtn = document.createElement('button');
  stayBtn.type = 'button';
  stayBtn.className = 'lab-completion-btn is-secondary';
  stayBtn.textContent = 'এই ল্যাবেই থাকুন (আরও পাঠ নিন)';

  actions.appendChild(primaryLink);
  actions.appendChild(stayBtn);
  card.appendChild(actions);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  const closeModal = () => {
    window.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeModal();
  };

  stayBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  window.addEventListener('keydown', onKeyDown);

  return { close: closeModal, element: backdrop };
}
