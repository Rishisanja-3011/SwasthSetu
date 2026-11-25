import { useTranslation } from 'react-i18next';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FaPaperPlane } from 'react-icons/fa';
import { Bot, FileText, Activity, Heart, Utensils } from 'lucide-react';

import { usePatient } from '../context/PatientContext';
import { MAX_QUESTION_LENGTH, sendMessageToMediBot } from '../services/mediBotApi';
import './AssistantScreen.css';

/* Load the previous conversation from browser storage. */
const loadSavedMessages = (storageKey) => {
  try {
    const saved = localStorage.getItem(storageKey);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string'
    );
  } catch (error) {
    console.error('Unable to load saved MediBot conversation:', error);
    return [];
  }
};

/* Convert common malformed pipe-separated tables into readable lists. */
const formatAssistantResponse = (content) => {
  if (typeof content !== 'string') return '';

  return content
    .split('\n')
    .map((line) => {
      if (!line.includes('|') || !/-{3,}/.test(line)) {
        return line;
      }

      const cells = line
        .split('|')
        .map((cell) => cell.trim())
        .filter(Boolean);

      const separatorIndex = cells.findIndex((cell) =>
        /^:?-{3,}:?$/.test(cell.replace(/\s/g, ''))
      );

      if (separatorIndex < 1) return line;

      const headers = cells.slice(0, separatorIndex);
      const dataCells = cells
        .slice(separatorIndex + 1)
        .filter((cell) => !/^:?-{3,}:?$/.test(cell));

      if (headers.length < 2 || dataCells.length < headers.length) {
        return line;
      }

      const formattedRows = [];

      for (let i = 0; i < dataCells.length; i += headers.length) {
        const row = dataCells.slice(i, i + headers.length);

        if (row.length !== headers.length) {
          formattedRows.push(`- ${row.join(' — ')}`);
          continue;
        }

        formattedRows.push(
          `- **${row[0]}:** ${row
            .slice(1)
            .map(
              (value, index) => `${headers[index + 1]}: ${value}`
            )
            .join('; ')}`
        );
      }

      return `**${headers.join(' / ')}**\n\n${formattedRows.join('\n')}`;
    })
    .join('\n');
};

const createMessageId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function AssistantScreen() {
  const { t, i18n } = useTranslation();
  const { patient } = usePatient();
  const storageKey = useMemo(
    () => `swasthsetu-medibot-messages-${patient?.patient_identifier || 'patient'}`,
    [patient?.patient_identifier],
  );

  /*
   * Initialize messages from localStorage.
   * The previous conversation is restored on page refresh.
   */
  const [messages, setMessages] = useState(() => loadSavedMessages(storageKey));
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef(null);
  const questionRef = useRef(null);

  useEffect(() => {
    setMessages(loadSavedMessages(storageKey));
  }, [storageKey]);

  /* Save user and assistant messages whenever the conversation changes. */
  useEffect(() => {
    try {
      const messagesToSave = messages.filter(
        (message) =>
          message.role === 'user' ||
          message.role === 'assistant'
      );

      localStorage.setItem(storageKey, JSON.stringify(messagesToSave));
    } catch (error) {
      console.error('Unable to save MediBot conversation:', error);
    }
  }, [messages, storageKey]);

  /* Scroll to the latest message. */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages, loading]);

  const handleSend = async () => {
    const currentQuestion = question.trim();
    if (!currentQuestion || loading) return;

    const userMessage = {
      id: createMessageId(),
      role: 'user',
      content: currentQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);
    setQuestion('');
    setError('');
    setLoading(true);

    try {
      const answer = await sendMessageToMediBot(currentQuestion, messages, i18n.resolvedLanguage);
      setMessages((previous) => [
        ...previous,
        { id: createMessageId(), role: 'assistant', content: answer },
      ]);
    } catch (error) {
      console.error('Error sending message to MediBot:', error);
      setMessages((previous) => previous.filter((message) => message.id !== userMessage.id));
      setQuestion(currentQuestion);
      setError(error.code === 'MEDIBOT_UNAVAILABLE' ? 'assistantScreen.unavailable' : 'assistantScreen.failed');
    } finally {
      setLoading(false);
    }
  };

  /* Enter sends the message. */
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  };

  /*
   * New Chat clears the current conversation from both the UI
   * and localStorage through the messages persistence effect.
   */
  const handleNewChat = () => {
    if (loading) return;

    setMessages([]);
    setQuestion('');
    setError('');
  };

  const patientFirstName =
    patient?.name?.split(' ')[0] || 'there';

  return (
    <div className="medibot-page">
      {/* Header */}
      <header className="medibot-header">
        <div className="medibot-header-info">
          <div className="medibot-bot-icon"><Bot size={26} /></div>

          <div>
            <h1>MediBot</h1>
            <div className="medibot-status">
              <span className="medibot-status-dot"></span>
              {t('assistantScreen.subtitle')}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="medibot-new-chat"
          onClick={handleNewChat}
          disabled={loading}
        >
          {t('assistantScreen.newChat')}
        </button>
      </header>

      {/* Chat window */}
      <div className="medibot-chat-window">
        {messages.length === 0 ? (
          <div className="medibot-empty-chat">
            <div className="medibot-empty-icon"><Bot size={36} /></div>

            <h2>{t('assistantScreen.welcome')}</h2>

            <p className="medibot-empty-description">
              {t('assistantScreen.greeting', { name: patientFirstName })}
            </p>

            <div className="medibot-suggestion-section">
              <p className="medibot-suggestion-title">
                {t('assistantScreen.topics')}
              </p>

              <div className="medibot-suggestion-list">
                {[
                  [FileText, 'bloodTests', 'cbcQuestion'],
                  [Activity, 'hemoglobin', 'hemoglobinQuestion'],
                  [Utensils, 'nutrition', 'nutritionQuestion'],
                  [Heart, 'everyday', 'everydayQuestion'],
                ].map(([Icon, label, prompt]) => (
                  <button key={label} type="button" className="medibot-suggestion-item" onClick={() => { setQuestion(t('assistantScreen.' + prompt)); questionRef.current?.focus(); }}>
                    <Icon size={20} /> <span>{t('assistantScreen.' + label)}</span>
                  </button>
                ))}
              </div>
            </div>

            <p className="medibot-medical-note">
              {t('assistantScreen.disclaimer')}
            </p>
          </div>
        ) : (
          <div className="medibot-messages" role="log" aria-label={t('assistantScreen.conversation')} aria-live="polite">
            {messages.map((message) => (
                <div
                  key={message.id}
                  className={`medibot-message ${message.role}`}
                >
                  <div className="medibot-message-content">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ children }) => (
                          <div className="medibot-table-wrapper">
                            <table className="medibot-response-table">
                              {children}
                            </table>
                          </div>
                        ),
                      }}
                    >
                      {formatAssistantResponse(message.i18nKey ? t(message.i18nKey) : message.content)}
                    </ReactMarkdown>
                  </div>
                </div>
              ))}

            {/* Single animated thinking indicator. */}
            {loading && (
              <div className="medibot-message thinking">
                <div className="medibot-message-content">
                  <div className="medibot-thinking-indicator">
                    <span>{t('assistantScreen.thinking')}</span>
                    <span className="medibot-thinking-dots">
                      <span>.</span>
                      <span>.</span>
                      <span>.</span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message input */}
      <div className="medibot-input-container">
        <div className="medibot-input-wrapper">
          <input
            ref={questionRef}
            type="text"
            aria-label={t('assistantScreen.question')}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder={t('assistantScreen.ask')}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={loading || !question.trim()}
            title={t('assistantScreen.send')}
            aria-label={t('assistantScreen.send')}
          >
            {loading ? '...' : <FaPaperPlane />}
          </button>
        </div>

        {error && <p className="medibot-input-error" role="alert">{t(error)}</p>}

        <p className="medibot-input-note">
          {t('assistantScreen.footer')}
        </p>
      </div>
    </div>
  );
}

export default AssistantScreen;
