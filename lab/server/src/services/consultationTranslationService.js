const LANGUAGE_CODES = new Set([
  'en', 'gu', 'hi', 'mr', 'ta', 'te', 'kn', 'ml', 'bn', 'pa',
]);

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = Number(process.env.CONSULTATION_TRANSLATION_TIMEOUT_MS || 30000);

class ConsultationTranslationError extends Error {
  constructor(message, code = 'CONSULTATION_TRANSLATION_FAILED') {
    super(message);
    this.name = 'ConsultationTranslationError';
    this.code = code;
  }
}

function normalizeLanguage(value) {
  const language = String(value || '').trim().toLowerCase().replace('_', '-').split('-', 1)[0];
  return LANGUAGE_CODES.has(language) ? language : null;
}

function speechEncodingFor(mimeType) {
  const mime = String(mimeType || '').toLowerCase().split(';', 1)[0].trim();
  if (mime === 'audio/webm') return 'WEBM_OPUS';
  if (mime === 'audio/ogg') return 'OGG_OPUS';
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return 'LINEAR16';
  // MediaRecorder in the supported browser path produces WebM/Opus or Ogg/Opus.
  // MP4/M4A is intentionally rejected here because Speech-to-Text does not
  // accept it as a direct encoding without an audio conversion step.
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') return 'MP3';
  throw new ConsultationTranslationError('Unsupported consultation audio format.', 'CONSULTATION_AUDIO_TYPE_UNSUPPORTED');
}

async function googleRequest(url, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload.error?.message || 'Google consultation service request failed.';
      throw new ConsultationTranslationError(message, 'CONSULTATION_PROVIDER_FAILED');
    }
    return payload;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ConsultationTranslationError('Consultation translation timed out. Please retry.', 'CONSULTATION_TRANSLATION_TIMEOUT');
    }
    if (error instanceof ConsultationTranslationError) throw error;
    throw new ConsultationTranslationError('Consultation translation service is unavailable.', 'CONSULTATION_PROVIDER_FAILED');
  } finally {
    clearTimeout(timeout);
  }
}

function requireApiKey() {
  const key = process.env.GOOGLE_CONSULTATION_API_KEY;
  if (!key) {
    throw new ConsultationTranslationError(
      'Multilingual consultation is not configured on the server.',
      'CONSULTATION_TRANSLATION_UNAVAILABLE',
    );
  }
  return key;
}

async function transcribeAudio(audioBuffer, mimeType, sourceLanguage, apiKey) {
  const payload = await googleRequest(
    `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(apiKey)}`,
    {
      config: {
        encoding: speechEncodingFor(mimeType),
        languageCode: sourceLanguage,
        enableAutomaticPunctuation: true,
        model: 'latest_long',
      },
      audio: { content: audioBuffer.toString('base64') },
    },
  );

  const results = Array.isArray(payload.results) ? payload.results : [];
  const transcript = results
    .map((result) => result.alternatives?.[0])
    .filter(Boolean)
    .map((alternative) => alternative.transcript || '')
    .join(' ')
    .trim();
  if (!transcript) {
    throw new ConsultationTranslationError('No clear speech was detected. Please try again.', 'CONSULTATION_EMPTY_SPEECH');
  }

  const confidences = results
    .map((result) => Number(result.alternatives?.[0]?.confidence))
    .filter(Number.isFinite);
  const confidence = confidences.length
    ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length
    : 0;
  return { transcript, confidence: Math.max(0, Math.min(1, confidence)) };
}

async function translateText(text, sourceLanguage, targetLanguage, apiKey) {
  if (sourceLanguage === targetLanguage) return text;
  const payload = await googleRequest(
    `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
    { q: text, source: sourceLanguage, target: targetLanguage, format: 'text' },
  );
  const translated = payload.data?.translations?.[0]?.translatedText;
  if (typeof translated !== 'string' || !translated.trim()) {
    throw new ConsultationTranslationError('The translation service returned no translated speech.', 'CONSULTATION_EMPTY_TRANSLATION');
  }
  return translated.trim();
}

async function synthesizeSpeech(text, targetLanguage, apiKey) {
  const payload = await googleRequest(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
    {
      input: { text },
      voice: { languageCode: targetLanguage, ssmlGender: 'NEUTRAL' },
      audioConfig: { audioEncoding: 'MP3' },
    },
  );
  if (typeof payload.audioContent !== 'string' || !payload.audioContent) {
    throw new ConsultationTranslationError('The speech service returned no audio.', 'CONSULTATION_EMPTY_AUDIO');
  }
  return payload.audioContent;
}

async function translateConsultationAudio({ audioBuffer, mimeType, sourceLanguage, targetLanguage }) {
  if (!Buffer.isBuffer(audioBuffer) || audioBuffer.length === 0) {
    throw new ConsultationTranslationError('Consultation audio is empty.', 'CONSULTATION_AUDIO_REQUIRED');
  }
  if (audioBuffer.length > MAX_AUDIO_BYTES) {
    throw new ConsultationTranslationError('Consultation audio exceeds the 10 MB limit.', 'CONSULTATION_AUDIO_TOO_LARGE');
  }

  const normalizedSource = normalizeLanguage(sourceLanguage);
  const normalizedTarget = normalizeLanguage(targetLanguage);
  if (!normalizedSource || !normalizedTarget) {
    throw new ConsultationTranslationError('Both consultation languages must be supported.', 'CONSULTATION_LANGUAGE_UNSUPPORTED');
  }

  const apiKey = requireApiKey();
  const transcription = await transcribeAudio(audioBuffer, mimeType, normalizedSource, apiKey);
  const translatedText = await translateText(transcription.transcript, normalizedSource, normalizedTarget, apiKey);
  const audioContent = await synthesizeSpeech(translatedText, normalizedTarget, apiKey);

  return {
    source_language: normalizedSource,
    target_language: normalizedTarget,
    original_text: transcription.transcript,
    translated_text: translatedText,
    transcription_confidence: transcription.confidence,
    audio_content: audioContent,
    audio_content_type: 'audio/mpeg',
  };
}

module.exports = {
  MAX_AUDIO_BYTES,
  ConsultationTranslationError,
  normalizeLanguage,
  translateConsultationAudio,
};
