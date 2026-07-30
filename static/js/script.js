(() => {
  'use strict';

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
  const suggestionChips = document.querySelectorAll('.suggestion-chip');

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
    bubble.textContent = text;

    wrap.appendChild(avatar);
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    return wrap;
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
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendQuestion(questionInput.value);
      }
    });

    questionInput.addEventListener('input', autoResizeTextarea);

    newChatBtn.addEventListener('click', () => startNewSession());

    themeToggle.addEventListener('click', toggleTheme);

    sidebarCollapse.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      sidebarCollapse.classList.toggle('collapsed');
    });

    suggestionChips.forEach(chip => {
      chip.addEventListener('click', () => {
        sendQuestion(chip.dataset.q);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();   