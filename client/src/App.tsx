import { useEffect, useRef, useState } from 'react';

type Message = {
  role: 'user' | 'assistant';
  text: string;
  time: string;
};

type ProviderKey = 'local' | 'openai' | 'openrouter';

const providerLabels: Record<ProviderKey, string> = {
  local: 'Local fallback',
  openai: 'OpenAI',
  openrouter: 'OpenRouter'
};

const suggestedPrompts = [
  'Summarize this paragraph in three bullet points',
  'Draft a professional follow-up email',
  'Compare the pros and cons of two options',
  'Create a step-by-step plan for my day'
];

const recognitionLanguages = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Español' },
  { code: 'fr-FR', label: 'Français' },
  { code: 'de-DE', label: 'Deutsch' }
];

const providerIcons: Record<string, string> = {
  local: 'Local',
  openai: 'OpenAI',
  openrouter: 'OpenRouter'
};

function App() {
  const recognitionRef = useRef<SpeechRecognitionEvent | null>(null);
  const [input, setInput] = useState('');
  const [provider, setProvider] = useState<ProviderKey>('local');
  const [messages, setMessages] = useState<Message[]>(() => {
    if (typeof window === 'undefined') {
      return [];
    }

    try {
      const stored = window.localStorage.getItem('saintai-chat');
      return stored ? JSON.parse(stored) as Message[] : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState('');
  const [recognitionLanguage, setRecognitionLanguage] = useState('en-US');
  const [readingResponses, setReadingResponses] = useState(true);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(false);
  const [speechSynthesisSupported, setSpeechSynthesisSupported] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [compactMode, setCompactMode] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('saintai-compact') === 'true';
    } catch {
      return false;
    }
  });

  const [phoneExpanded, setPhoneExpanded] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const compactRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem('saintai-compact', compactMode ? 'true' : 'false');
    } catch {}
  }, [compactMode]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('saintai-chat', JSON.stringify(messages));
    }
  }, [messages]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const recognitionAvailable = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    const synthesisAvailable = 'speechSynthesis' in window;
    setSpeechRecognitionSupported(recognitionAvailable);
    setSpeechSynthesisSupported(synthesisAvailable);

    if (synthesisAvailable) {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length) {
        setAvailableVoices(voices);
        setSelectedVoiceName((prev) => prev || voices[0].name);
      }

      const handleVoicesChanged = () => {
        const updatedVoices = window.speechSynthesis.getVoices();
        setAvailableVoices(updatedVoices);
        setSelectedVoiceName((prev) => prev || updatedVoices[0]?.name || '');
      };

      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
      };
    }
  }, []);

  useEffect(() => {
    if (!speechRecognitionSupported && !speechSynthesisSupported) {
      setVoiceError('Voice features are unavailable in this browser.');
    } else {
      setVoiceError('');
    }
  }, [speechRecognitionSupported, speechSynthesisSupported]);

  const sendMessage = async (explicit?: string) => {
    const trimmed = (explicit ?? input).trim();
    console.log('[sendMessage] called with:', { trimmed, provider, explicit, input });
    if (!trimmed) {
      console.warn('[sendMessage] empty input, returning');
      return;
    }

    const userMessage: Message = {
      role: 'user',
      text: trimmed,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setPhoneInput('');
    setPhoneExpanded(false);
    setLoading(true);
    console.log('[sendMessage] added user message, sending to backend...');

    try {
      const requestBody = { query: trimmed, provider };
      console.log('[sendMessage] fetch request:', { url: '/api/assistant', body: requestBody });
      
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      console.log('[sendMessage] response received:', { status: response.status, ok: response.ok });

      if (!response.ok) {
        console.error(`[sendMessage] API error: HTTP ${response.status}`);
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json() as { answer?: string };
      console.log('[sendMessage] response data:', data);
      
      const assistantText = data.answer ?? 'The assistant is temporarily unavailable.';
      const assistantMessage: Message = {
        role: 'assistant',
        text: assistantText,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, assistantMessage]);
      console.log('[sendMessage] added assistant response');
      
      if (speechSynthesisSupported && readingResponses) {
        speak(assistantText);
      }
    } catch (error) {
      console.error('[sendMessage] Fetch error:', error);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        text: 'The assistant is temporarily unavailable.',
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
      console.log('[sendMessage] finished');
    }
  };

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !speechSynthesisSupported || !readingResponses) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const chosenVoice = availableVoices.find((candidate) => candidate.name === selectedVoiceName) || availableVoices[0];

    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };

  const startListening = () => {
    if (typeof window === 'undefined') {
      return;
    }

    const SpeechRecognitionCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setVoiceError('Speech recognition is not supported in this browser.');
      return;
    }

    setVoiceError('');
    const recognition = new SpeechRecognitionCtor();
    recognitionRef.current = recognition;
    recognition.lang = recognitionLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      setIsListening(false);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      setVoiceError(`Voice input error: ${event.error}`);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const clearChat = () => {
    setMessages([]);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('saintai-chat');
    }
  };

  const handlePromptSelect = (prompt: string) => {
    setInput(prompt);
  };

  const statusMessage = loading
    ? `Thinking with ${providerLabels[provider]}`
    : `Using ${providerLabels[provider]}`;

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
            <h1>Personal AI Studio</h1>
            <p className="subtext">A modern assistant workspace for smarter planning, voice control, and refined interaction.</p>
          </div>
        </div>
 
        <div className="workspace">
          <div className="input-panel">
            <div className="panel-heading">
              <span className="panel-title">Request Studio</span>
              <span className="panel-tag">Live</span>
            </div>
            <div className="panel-info-row">
              <div className="provider-card">
                <span className="icon-label">Provider</span>
                <select id="providerSelect" value={provider} onChange={(event) => setProvider(event.target.value as ProviderKey)}>
                  <option value="local">Local</option>
                  <option value="openai">OpenAI</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
              </div>
              <div className="status-card">
                <span className="icon-label">Status</span>
                <span>{loading ? 'Processing...' : 'Ready for advanced requests'}</span>
              </div>
            </div>
            <div className="voice-grid">
              <div className="voice-panel voice-panel-compact">
                <div className="voice-panel-heading">
                  <span className="voice-panel-title">Speech input</span>
                  <span className="voice-panel-pill">{speechRecognitionSupported ? 'Ready' : 'Browser dependent'}</span>
                </div>
                <div className="voice-row">
                  <button type="button" className="secondary-btn" onClick={startListening} disabled={loading || isListening || !speechRecognitionSupported}>
                    {isListening ? 'Listening…' : 'Start listening'}
                  </button>
                  <label className="voice-select-wrap">
                    <span>Language</span>
                    <select value={recognitionLanguage} onChange={(event) => setRecognitionLanguage(event.target.value)} disabled={!speechRecognitionSupported}>
                      {recognitionLanguages.map((option) => (
                        <option key={option.code} value={option.code}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="voice-hint">{speechRecognitionSupported ? 'Tap the mic and speak your request.' : 'Speech-to-text requires Chrome or Edge.'}</p>
              </div>
              <div className="voice-panel voice-panel-compact">
                <div className="voice-panel-heading">
                  <span className="voice-panel-title">Spoken replies</span>
                  <span className="voice-panel-pill">{speechSynthesisSupported ? 'Ready' : 'Unavailable'}</span>
                </div>
                <div className="voice-row">
                  <label className="voice-select-wrap">
                    <span>Voice</span>
                    <select value={selectedVoiceName} onChange={(event) => setSelectedVoiceName(event.target.value)} disabled={!speechSynthesisSupported || availableVoices.length === 0}>
                      {availableVoices.length > 0 ? (
                        availableVoices.map((voiceOption) => (
                          <option key={voiceOption.name} value={voiceOption.name}>
                            {voiceOption.name} ({voiceOption.lang})
                          </option>
                        ))
                      ) : (
                        <option value="">No voices available</option>
                      )}
                    </select>
                  </label>
                </div>
                <button type="button" className="secondary-btn" onClick={() => setReadingResponses((prev) => !prev)} disabled={!speechSynthesisSupported}>
                  {readingResponses ? 'Read responses aloud' : 'Mute responses'}
                </button>
                <p className="voice-hint">{speechSynthesisSupported ? 'Choose your TTS voice for assistant responses.' : 'Voice output requires browser support.'}</p>
              </div>
            </div>
            {voiceError ? <p className="voice-error">{voiceError}</p> : null}
            <div className="prompt-row">
              {suggestedPrompts.map((prompt) => (
                <button key={prompt} type="button" className="prompt-chip" onClick={() => handlePromptSelect(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
            <textarea
              ref={compactRef}
              readOnly={compactMode}
              className={compactMode ? 'compact-textarea' : ''}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onFocus={() => {
                if (compactMode) {
                  setPhoneInput(input);
                  setPhoneExpanded(true);
                  // blur compact textarea so focus is in the modal
                  setTimeout(() => compactRef.current?.blur(), 0);
                }
              }}
              placeholder="Try: summarize text, draft an email, compare options, or plan my day"
            />
            <div className="actions">
              <button onClick={() => sendMessage()} disabled={loading}>
                {loading ? 'Thinking...' : 'Send request'}
              </button>
              <button type="button" className="secondary-btn" onClick={clearChat}>
                Reset
              </button>
              <button type="button" className="secondary-btn" onClick={() => setCompactMode((v) => !v)} title="Toggle compact input">
                {compactMode ? 'Compact: On' : 'Compact: Off'}
              </button>
              <p className="hint">Modern assistant workflows for planning, writing, and voice-driven tasks.</p>
            </div>
          </div>

          <aside className="preview-panel">
            <div className="preview-header">
              <div className={`status-pill ${loading ? 'loading' : ''}`}>
                <span className="status-dot" />
                <span>{statusMessage}</span>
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

        {/* Phone-style expanded editor modal */}
        {phoneExpanded ? (
          <div className="phone-overlay" onClick={() => setPhoneExpanded(false)}>
            <div className="phone-editor" onClick={(e) => e.stopPropagation()}>
              <textarea
                className="phone-editor-textarea"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Type your message"
              />
              <div className="phone-editor-actions">
                <button onClick={() => { setPhoneExpanded(false); }}>Close</button>
                <button onClick={() => { if (phoneInput.trim()) { sendMessage(phoneInput.trim()); } }}>Send</button>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
 
export default App;
