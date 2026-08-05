(() => {
  'use strict';

  /* ---------- Cross-browser viewport height fix ----------
     iOS Safari (and some Android browsers) resize the visual viewport
     as the address bar / toolbar shows or hides, which makes 100vh
     taller than the visible area. We measure the real viewport height
     and expose it as --vh; style.css uses calc(var(--vh, 1vh) * 100)
     as a fallback for browsers that don't yet support 100dvh. */
  function setViewportHeight() {
    document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
  }
  setViewportHeight();
  window.addEventListener('resize', setViewportHeight);
  window.addEventListener('orientationchange', setViewportHeight);

  /* ---------- Element refs ---------- */
  const chatScroll     = document.getElementById('chatScroll');
  const messagesEl     = document.getElementById('messages');
  const welcomeState   = document.getElementById('welcomeState');
  const typingIndicator= document.getElementById('typingIndicator');
  const inputForm      = document.getElementById('inputForm');
  const questionInput  = document.getElementById('questionInput');
  const sendBtn        = document.getElementById('sendBtn');
  const newChatBtn      = document.getElementById('newChatBtn');
  const historyList     = document.getElementById('historyList');
  const historyEmpty    = document.getElementById('historyEmpty');
  const themeToggle     = document.getElementById('themeToggle');
  const themeLabel      = document.getElementById('themeLabel');
  const sidebar         = document.getElementById('sidebar');
  const sidebarCollapse = document.getElementById('sidebarCollapse');
  const sidebarScrim    = document.getElementById('sidebarScrim');
  const suggestionChips = document.querySelectorAll('.suggestion-chip');

  /* Mirrors the ≤767px breakpoint in style.css where the sidebar becomes
     an off-canvas drawer instead of a permanent side-by-side panel. */
  const MOBILE_QUERY = '(max-width: 767px)';
  function isMobileLayout() {
    return window.matchMedia(MOBILE_QUERY).matches;
  }

  /* ---------- State ---------- */
  const STORAGE_THEME   = 'sushrutaAI.theme';
  const STORAGE_SESSIONS= 'sushrutaAI.sessions';

  let sessions = [];       // [{ id, title, messages: [{role, text}] }]
  let activeSessionId = null;

  /* ---------- Init ---------- */
  function init() {
    initTheme();
    loadSessions();
    if (sessions.length === 0) {
      startNewSession(false);
    } else {
      setActiveSession(sessions[0].id);
    }
    renderHistory();
    bindEvents();
    autoResizeTextarea();

    // On phones the sidebar is an overlay drawer, so start with it closed
    // (matching ChatGPT's mobile behavior) instead of covering the chat.
    setSidebarOpen(!isMobileLayout());
  }

  /* ---------- Sidebar open/close (single source of truth) ---------- */
  function setSidebarOpen(isOpen) {
    sidebar.classList.toggle('collapsed', !isOpen);
    sidebarCollapse.classList.toggle('collapsed', !isOpen);
    if (sidebarScrim) {
      sidebarScrim.classList.toggle('visible', isOpen && isMobileLayout());
    }
  }
  function closeSidebarIfMobile() {
    if (isMobileLayout()) setSidebarOpen(false);
  }

  /* ---------- Theme ---------- */
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_THEME);
    const theme = saved || 'light';
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.body.setAttribute('data-theme', theme);
    themeLabel.textContent = theme === 'dark' ? 'Dark Mode' : 'Light Mode';
    localStorage.setItem(STORAGE_THEME, theme);

    const themeColorMeta = document.getElementById('themeColorMeta');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#111827' : '#F5F1E8');
    }
  }

  function toggleTheme() {
    const current = document.body.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  /* ---------- Sessions / History (in-browser only) ---------- */
  function loadSessions() {
    try {
      const raw = sessionStorage.getItem(STORAGE_SESSIONS);
      sessions = raw ? JSON.parse(raw) : [];
    } catch (e) {
      sessions = [];
    }
  }

  function saveSessions() {
    sessionStorage.setItem(STORAGE_SESSIONS, JSON.stringify(sessions));
  }

  function startNewSession(persistCurrent = true) {
    const newSession = {
      id: 'sess_' + Date.now(),
      title: '',
      messages: []
    };
    sessions.unshift(newSession);
    activeSessionId = newSession.id;
    saveSessions();
    renderHistory();
    clearChatUI();
    closeSidebarIfMobile();
  }

  function setActiveSession(id) {
    activeSessionId = id;
    const session = getActiveSession();
    clearChatUI();
    if (session && session.messages.length) {
      session.messages.forEach(m => renderMessage(m.role, m.text, false));
      hideWelcome();
      scrollToBottom();
    }
    renderHistory();
    closeSidebarIfMobile();
  }

  function getActiveSession() {
    return sessions.find(s => s.id === activeSessionId);
  }

  function persistMessage(role, text) {
    const session = getActiveSession();
    if (!session) return;
    session.messages.push({ role, text });
    if (!session.title && role === 'user') {
      session.title = text.length > 42 ? text.slice(0, 42) + '…' : text;
    }
    saveSessions();
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    const withContent = sessions.filter(s => s.messages.length > 0);

    if (withContent.length === 0) {
      historyEmpty.style.display = 'block';
      return;
    }
    historyEmpty.style.display = 'none';

    sessions.forEach(session => {
      if (session.messages.length === 0) return;
      const li = document.createElement('li');
      li.className = 'history-item' + (session.id === activeSessionId ? ' active' : '');
      li.textContent = session.title || 'Untitled conversation';
      li.title = session.title || 'Untitled conversation';
      li.addEventListener('click', () => setActiveSession(session.id));
      historyList.appendChild(li);
    });
  }

  /* ---------- Chat UI ---------- */
  function clearChatUI() {
    messagesEl.innerHTML = '';
    typingIndicator.hidden = true;
    showWelcome();
  }

  function showWelcome() {
    welcomeState.style.display = 'flex';
  }
  function hideWelcome() {
    welcomeState.style.display = 'none';
  }

  function renderMessage(role, text, animate = true) {
    const wrap = document.createElement('div');
    wrap.className = `message ${role}`;
    if (!animate) wrap.style.animation = 'none';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.innerHTML = role === 'user'
      ? '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="8" r="3.4" stroke="currentColor" stroke-width="1.5"/><path d="M5 20c1.2-4 4-6 7-6s5.8 2 7 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C12 2 6 5.5 6 12C6 16.5 8.7 20 12 21.3C15.3 20 18 16.5 18 12C18 5.5 12 2 12 2Z" stroke="currentColor" stroke-width="1.4"/></svg>';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    
    if (role === 'bot') {
      if (typeof window.marked !== 'undefined' && typeof window.marked.parse === 'function') {
        bubble.innerHTML = window.marked.parse(text);
      } else {
        bubble.innerHTML = formatMarkdownFallback(text);
      }
    } else {
      bubble.textContent = text;
    }

    wrap.appendChild(avatar);
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    return wrap;
  }

  function formatMarkdownFallback(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/^######\s*(.*$)/gim, '<h6>$1</h6>')
      .replace(/^#####\s*(.*$)/gim, '<h5>$1</h5>')
      .replace(/^####\s*(.*$)/gim, '<h4>$1</h4>')
      .replace(/^###\s*(.*$)/gim, '<h3>$1</h3>')
      .replace(/^##\s*(.*$)/gim, '<h2>$1</h2>')
      .replace(/^#\s*(.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^\*\s+(.*$)/gim, '• $1')
      .replace(/^-\s+(.*$)/gim, '• $1')
      .replace(/\n\n/g, '<br><br>');
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatScroll.scrollTop = chatScroll.scrollHeight;
    });
  }

  function showTyping() {
    typingIndicator.hidden = false;
    scrollToBottom();
  }
  function hideTyping() {
    typingIndicator.hidden = true;
  }

  /* ---------- Sending questions ---------- */
  async function sendQuestion(question) {
    const trimmed = question.trim();
    if (!trimmed) return;

    hideWelcome();
    renderMessage('user', trimmed);
    persistMessage('user', trimmed);
    scrollToBottom();

    questionInput.value = '';
    autoResizeTextarea();
    setSending(true);
    showTyping();

    try {
      const response = await fetch('/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ question: trimmed })
      });

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = await response.json();
      const answer = data && data.answer
        ? data.answer
        : 'I could not find an answer to that question in the text.';

      hideTyping();
      renderMessage('bot', answer);
      persistMessage('bot', answer);
    } catch (err) {
      hideTyping();
      const errorText = 'The archive could not be reached. Please try again in a moment.';
      renderMessage('bot', errorText);
      persistMessage('bot', errorText);
      console.error('Sushruta AI request error:', err);
    } finally {
      setSending(false);
      scrollToBottom();
    }
  }

  function setSending(isSending) {
    sendBtn.disabled = isSending;
    questionInput.disabled = isSending;
  }

  /* ---------- Textarea auto-resize ---------- */
  function autoResizeTextarea() {
    questionInput.style.height = 'auto';
    questionInput.style.height = Math.min(questionInput.scrollHeight, 140) + 'px';
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    inputForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendQuestion(questionInput.value);
    });

    questionInput.addEventListener('keydown', (e) => {
      // e.isComposing / keyCode 229 guards against IME composition (common on
      // Android/Samsung Internet virtual keyboards) so Enter doesn't submit
      // while the user is still selecting a candidate word.
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        sendQuestion(questionInput.value);
      }
    });

    questionInput.addEventListener('input', autoResizeTextarea);

    newChatBtn.addEventListener('click', () => startNewSession());

    themeToggle.addEventListener('click', toggleTheme);

    sidebarCollapse.addEventListener('click', () => {
      setSidebarOpen(sidebar.classList.contains('collapsed'));
    });

    if (sidebarScrim) {
      sidebarScrim.addEventListener('click', () => setSidebarOpen(false));
    }

    suggestionChips.forEach(chip => {
      chip.addEventListener('click', () => {
        sendQuestion(chip.dataset.q);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(); 