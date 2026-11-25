const MEDIBOT_API_URL =
  import.meta.env.VITE_MEDIBOT_API_URL || 'http://127.0.0.1:8000/api/v1/chat';

export const MAX_QUESTION_LENGTH = 1000;

function completedHistory(messages) {
  const history = [];
  let pendingQuestion;
  for (const { role, content, i18nKey } of messages) {
    if (role === 'user') {
      pendingQuestion = content.trim();
    } else if (role === 'assistant' && pendingQuestion) {
      if (!i18nKey && content.trim()) {
        history.push(
          { role: 'user', content: pendingQuestion },
          { role: 'assistant', content },
        );
      }
      pendingQuestion = undefined;
    }
  }
  return history;
}

export async function sendMessageToMediBot(question, messages = [], locale = 'en') {
  const response = await fetch(MEDIBOT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: question.trim(),
      history: completedHistory(messages),
      locale,
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success || typeof data?.data?.answer !== 'string') {
    const error = new Error('MediBot API error: ' + response.status);
    error.code = data?.detail?.code;
    throw error;
  }

  return data.data.answer;
}
