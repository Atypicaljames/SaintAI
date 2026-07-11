import { useState } from 'react';

function App() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMessage = { role: 'user', text: trimmed, time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed })
      });
      const data = await response.json();
      const assistantMessage = { role: 'assistant', text: data.answer, time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'The assistant is temporarily unavailable.', time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="background-glow glow-one" />
      <div className="background-glow glow-two" />
      <div className="background-grid" />
      <section className="hero-card">
        <div className="brand-row">
          <div className="brand-mark">S</div>
          <div>
            <p className="eyebrow">SAINT</p>
            <h1>PERSONAL ASSISTANT</h1>
            <p className="subtext">A stylish, responsive assistant experience with layered intelligence and motion.</p>
          </div>
        </div>

        <div className="workspace">
          <div className="input-panel">
            <div className="panel-heading">
              <span className="panel-title">Request Studio</span>
              <span className="panel-tag">Live</span>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Try: 12 * 7, remind me to call mom, or plan my day"
            />
            <div className="actions">
              <button onClick={sendMessage} disabled={loading}>
                {loading ? 'Thinking...' : 'Send Request'}
              </button>
              <p className="hint">Elegant interaction designed for calculations, reminders, and planning.</p>
            </div>
          </div>

          <aside className="preview-panel">
            <div className="preview-header">
              <div className="status-pill">
                <span className="status-dot" />
                <span>Online</span>
              </div>
              <div className="signal-row">
                <span className="signal-bar" />
                <span className="signal-bar" />
                <span className="signal-bar" />
              </div>
            </div>
            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="message-bubble welcome-bubble">
                  <div className="bubble-badge">AI</div>
                  <strong>Assistant</strong>
                  <p>Ask for calculations, reminders, or tasks and let the interface respond beautifully.</p>
                  <span className="message-time">Ready now</span>
                </div>
              ) : (
                messages.map((message, index) => (
                  <div key={index} className={`message-row ${message.role}`}>
                    <div className={`message-bubble ${message.role === 'assistant' ? 'assistant-card' : ''}`}>
                      <div className="bubble-badge">{message.role === 'user' ? 'U' : 'AI'}</div>
                      <strong>{message.role === 'user' ? 'You' : 'Assistant'}</strong>
                      <p>{message.text}</p>
                      <span className="message-time">{message.time}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

export default App;
