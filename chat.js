// SeWa AI chat (ChatGPT-like) — frontend logic
(function () {
  const overlay = document.getElementById('sewa-chat');
  const openBtn = document.getElementById('sewa-open');
  const closeBtn = document.getElementById('sewa-close');
  const newChatBtn = document.getElementById('sewa-new');
  const form = document.getElementById('sewa-form');
  const input = document.getElementById('sewa-input');
  const messages = document.getElementById('sewa-messages');
  const sidebar = document.getElementById('sewa-sidebar');
  const sidebarList = document.getElementById('sewa-sidebar-list');
  const settingsBtn = document.getElementById('sewa-settings');
  const settingsPanel = document.getElementById('sewa-settings-panel');
  const apiKeyInput = document.getElementById('sewa-apikey');
  const saveKeyBtn = document.getElementById('sewa-savekey');

  if (!overlay) return;

  let chats = [];
  let current = null;

  function open() {
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (!current) newChat();
    setTimeout(() => input.focus(), 200);
  }
  function close() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function newChat() {
    const chat = { id: Date.now(), title: 'Новий чат', msgs: [] };
    chats.unshift(chat);
    current = chat;
    renderSidebar();
    renderMessages();
    input.value = '';
    input.focus();
  }

  function renderSidebar() {
    sidebarList.innerHTML = '';
    chats.forEach(c => {
      const li = document.createElement('button');
      li.className = 'sewa-chat-item' + (c === current ? ' active' : '');
      li.textContent = c.title;
      li.addEventListener('click', () => { current = c; renderSidebar(); renderMessages(); });
      sidebarList.appendChild(li);
    });
  }

  function renderMessages() {
    messages.innerHTML = '';
    if (!current || !current.msgs.length) {
      const empty = document.createElement('div');
      empty.className = 'sewa-empty';
      empty.innerHTML = '<div class="sewa-empty-title">SeWa AI</div><p>Задайте будь-яке питання — я відповім.</p>';
      messages.appendChild(empty);
      return;
    }
    current.msgs.forEach(m => appendMsg(m, false));
    messages.scrollTop = messages.scrollHeight;
  }

  function appendMsg(m, scroll) {
    const row = document.createElement('div');
    row.className = 'sewa-msg ' + m.role;
    const avatar = document.createElement('div');
    avatar.className = 'sewa-avatar';
    avatar.textContent = m.role === 'user' ? 'Ви' : 'AI';
    const bubble = document.createElement('div');
    bubble.className = 'sewa-bubble';
    bubble.textContent = m.text;
    row.appendChild(avatar);
    row.appendChild(bubble);
    messages.appendChild(row);
    if (scroll) messages.scrollTop = messages.scrollHeight;
  }

  function typing() {
    const row = document.createElement('div');
    row.className = 'sewa-msg assistant';
    row.id = 'sewa-typing';
    const avatar = document.createElement('div');
    avatar.className = 'sewa-avatar';
    avatar.textContent = 'AI';
    const bubble = document.createElement('div');
    bubble.className = 'sewa-bubble sewa-typing';
    bubble.innerHTML = '<span></span><span></span><span></span>';
    row.appendChild(avatar);
    row.appendChild(bubble);
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
  }
  function stopTyping() {
    const t = document.getElementById('sewa-typing');
    if (t) t.remove();
  }

  const STORAGE_KEY = 'sewa_groq_key';
  let apiKey = localStorage.getItem(STORAGE_KEY) || '';

  function getKey() { return apiKey; }
  function setKey(k) { apiKey = k.trim(); try { localStorage.setItem(STORAGE_KEY, apiKey); } catch (e) {} }

  async function callGroq(text) {
    const key = getKey();
    if (!key) return null;
    const history = current.msgs.slice(-10).map(m => ({ role: m.role, content: m.text }));
    history.push({ role: 'user', content: text });
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'system', content: 'Ти SeWa AI — помічник InterPool 11-ФМ. Відповідай українською, лаконічно і дружньо.' }].concat(history),
        temperature: 0.7,
        max_tokens: 1024
      })
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error('Groq ' + res.status + ': ' + err.slice(0, 200));
    }
    const data = await res.json();
    return data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  }

  function respond(text) {
    typing();
    callGroq(text).then(reply => {
      stopTyping();
      let finalReply = reply;
      if (!finalReply) {
        if (!getKey()) {
          finalReply = 'Щоб отримати реальні відповіді від AI, додайте безкоштовний Groq API-ключ: натисніть ⚙ у верхньому правому куті. Отримати ключ: console.groq.com. Поки що — демо: ' + demoReply(text);
        } else {
          finalReply = demoReply(text);
        }
      }
      current.msgs.push({ role: 'assistant', text: finalReply });
      if (current.title === 'Новий чат') {
        current.title = text.slice(0, 40) || 'Новий чат';
        renderSidebar();
      }
      appendMsg({ role: 'assistant', text: finalReply }, true);
    }).catch(err => {
      stopTyping();
      const msg = 'Помилка: ' + err.message + '\n(Перевірте API-ключ у налаштуваннях ⚙)';
      current.msgs.push({ role: 'assistant', text: msg });
      appendMsg({ role: 'assistant', text: msg }, true);
    });
  }

  function demoReply(q) {
    const lower = q.toLowerCase();
    if (lower.includes('привіт') || lower.includes('hello') || lower.includes('hi')) {
      return 'Привіт! Я SeWa AI — віртуальний помічник InterPool 11-ФМ. Чим можу допомогти?';
    }
    if (lower.includes('хто ти') || lower.includes('who are you')) {
      return 'Я SeWa AI, інтелектуальний помічник, створений для InterPool 11-ФМ. Можу відповідати на питання, допомагати з текстами та пояснювати матеріали.';
    }
    return 'Це демо-відповідь. Щоб підключити реальну модель, додайте API-ключ у налаштуваннях (іконка ⚙). Поки що я можу підтвердити, що отримав ваше повідомлення: «' + q + '».';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    current.msgs.push({ role: 'user', text });
    appendMsg({ role: 'user', text }, true);
    input.value = '';
    if (current.title === 'Новий чат') {
      current.title = text.slice(0, 40);
      renderSidebar();
    }
    respond(text);
  });

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  newChatBtn.addEventListener('click', newChat);
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      settingsPanel.style.display = settingsPanel.style.display === 'none' ? 'block' : 'none';
      if (apiKeyInput) apiKeyInput.value = getKey();
    });
  }
  if (saveKeyBtn) {
    saveKeyBtn.addEventListener('click', () => {
      setKey(apiKeyInput.value);
      settingsPanel.style.display = 'none';
      const note = document.createElement('div');
      note.className = 'sewa-msg assistant';
      const b = document.createElement('div'); b.className='sewa-bubble'; b.textContent = 'Ключ збережено. Тепер відповіді будуть від Groq (llama-3.3-70b).';
      note.appendChild(document.createElement('div')).className='sewa-avatar';
      note.lastChild.textContent='AI';
      note.appendChild(b);
      messages.appendChild(note);
      messages.scrollTop = messages.scrollHeight;
    });
  }
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) close();
  });
})();
