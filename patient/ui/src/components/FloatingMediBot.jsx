import { useTranslation } from 'react-i18next';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { X, Send, Minimize2 } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { MAX_QUESTION_LENGTH, sendMessageToMediBot } from '../services/mediBotApi';
import './FloatingMediBot.css';

const ROBOT_IMAGE = '/images/medibot-avatar.jpg';

const createId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const loadMessages = (storageKey) => {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [];

    const parsed = JSON.parse(saved);

    return Array.isArray(parsed)
      ? parsed.filter(
          (message) =>
            message &&
            ['user', 'assistant'].includes(message.role) &&
            typeof message.content === 'string'
        )
      : [];
  } catch {
    return [];
  }
};

export default function FloatingMediBot() {
  const { t, i18n } = useTranslation();
  const { patient } = usePatient();
  const [isOpen, setIsOpen] = useState(false);
  const storageKey = useMemo(
    () => `swasthsetu-dashboard-medibot-chat-${patient?.patient_identifier || 'patient'}`,
    [patient?.patient_identifier],
  );
  const [messages, setMessages] = useState(() => loadMessages(storageKey));
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setMessages(loadMessages(storageKey));
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch (err) {
      console.warn('Could not save dashboard MediBot chat:', err);
    }
  }, [messages, storageKey]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [isOpen, messages, loading, error]);

  const handleNewChat = () => {
    if (loading) return;
    setMessages([]);
    setQuestion('');
    setError('');
  };

  const handleSend = async (event) => {
    event?.preventDefault();

    const currentQuestion = question.trim();

    if (!currentQuestion || loading) return;

    setQuestion('');
    setError('');

    const userMessage = {
      id: createId(),
      role: 'user',
      content: currentQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);
    setLoading(true);

    try {
      const answer = await sendMessageToMediBot(
        currentQuestion,
        messages,
        i18n.resolvedLanguage,
      );

      setMessages((previous) => [
        ...previous,
        {
          id: createId(),
          role: 'assistant',
          content: answer,
        },
      ]);
    } catch (err) {
      console.error('Dashboard MediBot error:', err);
      setMessages((previous) => previous.filter((message) => message.id !== userMessage.id));
      setQuestion(currentQuestion);
      setError(err.code === 'MEDIBOT_UNAVAILABLE' ? 'assistantScreen.unavailable' : 'floatingMediBot.failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="floating-medibot">
      {isOpen && (
        <section
          className="floating-medibot-panel"
          aria-label={t('floatingMediBot.chat')}
        >
          <header className="floating-medibot-header">
            <div className="floating-medibot-heading">
              <span className="floating-medibot-avatar">
                <img
                  src={ROBOT_IMAGE}
                  alt={t('floatingMediBot.avatar')}
                  className="floating-medibot-robot"
                />
              </span>

              <div>
                <strong>MediBot</strong>
                <span className="floating-medibot-online">
                  <span />
                  {t('floatingMediBot.subtitle')}
                </span>
              </div>
            </div>

            <div className="floating-medibot-header-actions">
              <button
                type="button"
                onClick={handleNewChat}
                disabled={loading}
                title={t('floatingMediBot.newChat')}
                aria-label={t('floatingMediBot.newChat')}
                className="floating-medibot-icon-button"
              >
                <Minimize2 size={17} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title={t('floatingMediBot.close')}
                aria-label={t('floatingMediBot.closeBot')}
                className="floating-medibot-icon-button"
              >
                <X size={20} />
              </button>
            </div>
          </header>

          <div className="floating-medibot-messages">
            {messages.length === 0 && (
              <div className="floating-medibot-welcome">
                <span className="floating-medibot-welcome-icon">
                  <img
                    src={ROBOT_IMAGE}
                    alt={t('floatingMediBot.avatar')}
                    className="floating-medibot-robot"
                  />
                </span>

                <h3>{t('floatingMediBot.welcome')}</h3>
                <p>
                  {t('floatingMediBot.help')}
                </p>

                <button
                  type="button"
                  onClick={() => setQuestion(t('floatingMediBot.hemoglobin'))}
                >
                  {t('floatingMediBot.hemoglobin')}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setQuestion(t('assistantScreen.cbcQuestion'))
                  }
                >
                  {t('floatingMediBot.cbc')}
                </button>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`floating-medibot-message ${message.role}`}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {message.i18nKey ? t(message.i18nKey) : message.content}
                </ReactMarkdown>
              </div>
            ))}

            {loading && (
              <div className="floating-medibot-message assistant">
                <span className="floating-medibot-dots">
                  {t('floatingMediBot.thinking')}{' '}<span>•••</span>
                </span>
              </div>
            )}

            {error && (
              <div className="floating-medibot-error" role="alert">
                {t(error)}
                <button type="button" onClick={() => setError('')}>
                  {t('floatingMediBot.dismiss')}
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            className="floating-medibot-input-area"
            onSubmit={handleSend}
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={t('floatingMediBot.ask')}
              aria-label={t('floatingMediBot.askQuestion')}
              maxLength={MAX_QUESTION_LENGTH}
              disabled={loading}
            />

            <button
              type="submit"
              disabled={loading || !question.trim()}
              aria-label={t('floatingMediBot.send')}
              title={t('floatingMediBot.send')}
            >
              <Send size={18} />
            </button>
          </form>

          <p className="floating-medibot-disclaimer">
            {t('floatingMediBot.disclaimer')}
          </p>
        </section>
      )}

      <button
        type="button"
        className="floating-medibot-launcher"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label={isOpen ? t('floatingMediBot.closeChat') : t('floatingMediBot.openChat')}
        aria-expanded={isOpen}
        title={t('floatingMediBot.chatWith')}
      >
        {isOpen ? (
          <X size={27} />
        ) : (
          <img
            src={ROBOT_IMAGE}
            alt="MediBot"
            className="floating-medibot-robot"
          />
        )}

        {!isOpen && (
          <span className="floating-medibot-badge">1</span>
        )}
      </button>
    </div>
  );
}
