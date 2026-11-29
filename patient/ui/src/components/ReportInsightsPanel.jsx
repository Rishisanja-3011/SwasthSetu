import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { patientApi } from '../services/patientApi';
import { MAX_QUESTION_LENGTH } from '../services/mediBotApi';
import { observationLabel, statusLabel } from '../utils/patientLabels';
import { StatusBadge } from './StatusBadge';
import './ReportInsightsPanel.css';

const STARTER_TOPICS = ['overview', 'food', 'doctor'];

export function ReportInsightsPanel({ report }) {
  const { t, i18n } = useTranslation();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const requestRef = useRef(null);
  const { insights } = report;
  const observations = new Map((report.observations || []).map((item) => [String(item._id), item]));
  const guidance = new Map((insights?.focus || []).map((item) => [item.observation_id, item.guidance]));

  useEffect(() => () => requestRef.current?.abort(), []);

  if (!insights) return null;

  const summary = () => t(insights.counts.UNKNOWN ? 'reportInsights.counts' : 'reportInsights.countsKnown', {
    low: insights.counts.LOW, high: insights.counts.HIGH,
    normal: insights.counts.NORMAL, unknown: insights.counts.UNKNOWN,
  });

  const markerName = (observation) => observationLabel(t, observation.test_name_normalized);

  function renderReadings(ids, includeGuidance) {
    if (!ids.length) return null;
    return (
      <ul>
        {ids.map((id) => {
          const item = observations.get(id);
          if (!item) return null;
          return (
            <li key={id}>
              <strong>{markerName(item)}</strong> {item.value} {item.unit}{' '}
              {item.flag && <span>({statusLabel(t, item.flag)}) </span>}
              {item.reference_low != null && item.reference_high != null
                ? t('reportInsights.range', { low: item.reference_low, high: item.reference_high, unit: item.unit || '' })
                : t('reportDetailScreen.noRange')}{' '}
              {includeGuidance && guidance.has(id) && t('reportInsights.guidance.' + guidance.get(id))}
            </li>
          );
        })}
      </ul>
    );
  }

  function renderAnswer(answer) {
    if (answer.reply || answer.explanation) {
      return (
        <>
          <p>{answer.reply || t('reportInsights.guidance.' + answer.explanation)}</p>
          {renderReadings(answer.result_ids, false)}
        </>
      );
    }
    switch (answer.topic) {
      case 'overview':
        return (
          <>
            <p>{summary()}</p>
            {insights.focus.length > 0 && (
              <ul>
                {insights.focus.map(({ observation_id: id, flag }) => {
                  const item = observations.get(id);
                  return item && <li key={id}>{markerName(item)} · {statusLabel(t, flag)}</li>;
                })}
              </ul>
            )}
          </>
        );
      case 'doctor':
        return <p>{t('reportInsights.doctorQuestions')}</p>;
      case 'food':
        return <p>{answer.food_guidance.length
          ? t('reportInsights.guidance.' + answer.food_guidance[0])
          : t('reportInsights.noFoodAdvice')}</p>;
      case 'result':
        return renderReadings(answer.result_ids, true);
      case 'clarify':
        return <p>{t('reportInsights.clarify')}</p>;
      default:
        return <p>{t('reportInsights.unavailable')}</p>;
    }
  }

  async function ask(shortcut) {
    const text = question.trim();
    if (requestRef.current || (!shortcut && !text)) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(true);
    setError(false);
    try {
      const previous = messages.at(-1);
      const answer = await patientApi.askAboutReport(report._id, {
        question: shortcut ? undefined : text,
        shortcut,
        previousMarkers: previous?.answer.markers || [],
        previousQuestion: previous?.shortcut ? undefined : previous?.question,
        locale: i18n.resolvedLanguage,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setMessages((current) => [...current, { shortcut, question: text, answer }]);
      if (!shortcut) setQuestion('');
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section className="v-card report-insights">
        <h3>{t('reportInsights.title')}</h3>
        <p className="report-insights-counts">{summary()}</p>
        {insights.patterns.length > 0 && (
          <div className="report-insights-guidance">
            <h4>{t('reportInsights.patterns')}</h4>
            {insights.patterns.map((item) => <p key={item}>{t('reportInsights.guidance.' + item)}</p>)}
          </div>
        )}
        {insights.focus.length > 0 && (
          <ul className="report-insights-findings">
            {insights.focus.map(({ observation_id: id, flag, guidance: advice }) => {
              const item = observations.get(id);
              if (!item) return null;
              return (
                <li key={id}>
                  <div className="report-insights-result">
                    <strong>{markerName(item)}</strong>
                    <StatusBadge status={flag} />
                  </div>
                  <div className="report-insights-value">
                    <strong>{item.value} {item.unit}</strong>{' '}
                    {t('reportInsights.range', { low: item.reference_low, high: item.reference_high, unit: item.unit || '' })}
                  </div>
                  <p>{t('reportInsights.guidance.' + advice)}</p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="report-insights-guidance">
          <h4>{t('reportInsights.discussSuggestions')}</h4>
          <div className="report-insights-actions">
            <section>
              <h4>{t('reportInsights.whatYouCanDo')}</h4>
              <ul>
                <li>{t(insights.focus.length ? 'reportInsights.followUpSuggestion' : 'reportInsights.reviewSuggestion')}</li>
                {insights.food_guidance.map((item) => <li key={item}>{t('reportInsights.guidance.' + item)}</li>)}
              </ul>
            </section>
            <section>
              <h4>{t('reportInsights.whatToAvoid')}</h4>
              <ul>
                <li>{t('reportInsights.avoidTreatmentChanges')}</li>
                {insights.food_guidance.length > 0 && <li>{t('reportInsights.avoidAssumingIronDeficiency')}</li>}
              </ul>
            </section>
          </div>
        </div>
        <p className="report-insights-notice">{t('reportInsights.consultDoctor')}</p>
        <details className="report-insights-chat">
          <summary>
            <span><MessageCircle size={16} aria-hidden="true" /> {t('reportInsights.ask')}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <p>{t('reportInsights.chatIntro')}</p>
          <div className="report-insights-prompts">
            {STARTER_TOPICS.map((topic) => (
              <button key={topic} type="button" className="btn btn-secondary" onClick={() => ask(topic)} disabled={pending}>
                {t('reportInsights.prompts.' + topic)}
              </button>
            ))}
          </div>
          <div role="log" aria-label={t('reportInsights.ask')} className="report-insights-messages">
            {messages.map(({ shortcut, question: text, answer }, index) => (
              <div key={index} className="report-insights-turn">
                <strong>{shortcut ? t('reportInsights.prompts.' + shortcut) : text}</strong>
                {renderAnswer(answer)}
                {Boolean(answer.missing_markers?.length) && (
                  <p>{t('reportInsights.missingResults', { tests: answer.missing_markers.map((marker) => observationLabel(t, marker)).join(', ') })}</p>
                )}
              </div>
            ))}
          </div>
          {pending && <p role="status">{t('reportInsights.thinking')}</p>}
          {error && <p role="alert">{t('reportInsights.error')}</p>}
          <form onSubmit={(event) => { event.preventDefault(); ask(); }}>
            <input
              aria-label={t('reportInsights.question')}
              placeholder={t('reportInsights.question')}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              disabled={pending}
            />
            <button type="submit" className="btn btn-primary" aria-label={t('floatingMediBot.send')} disabled={pending || !question.trim()}>
              <Send size={16} aria-hidden="true" />
            </button>
          </form>
        </details>
    </section>
  );
}
