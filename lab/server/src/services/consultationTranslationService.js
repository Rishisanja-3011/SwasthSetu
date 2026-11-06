const LANGUAGE_CODES = new Set([
  'en', 'gu', 'hi', 'mr', 'ta', 'te', 'kn', 'ml', 'bn', 'pa',
]);

const LANGUAGE_NAMES = {
  en: 'English',
  gu: 'Gujarati',
  hi: 'Hindi',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  bn: 'Bengali',
  pa: 'Punjabi',
};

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

function normalizeAudioMimeType(mimeType) {
  const mime = String(mimeType || '').toLowerCase().split(';', 1)[0].trim();
  if (mime === 'audio/webm') return 'audio/webm';
  if (mime === 'audio/ogg') return 'audio/ogg';
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return 'audio/wav';
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') return 'audio/mp3';
  if (mime === 'audio/aac') return 'audio/aac';
  if (mime === 'audio/flac') return 'audio/flac';
  if (mime === 'audio/mp4' || mime === 'audio/m4a') return 'audio/mp4';
  throw new ConsultationTranslationError('Unsupported consultation audio format.', 'CONSULTATION_AUDIO_TYPE_UNSUPPORTED');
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

function parseInterpreterResponse(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) {
    throw new ConsultationTranslationError('The translation service returned an invalid response.', 'CONSULTATION_PROVIDER_FAILED');
  }

  const rawText = parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();

  if (!rawText) {
    throw new ConsultationTranslationError('No clear speech was detected. Please try again.', 'CONSULTATION_EMPTY_SPEECH');
  }

  let parsed;
  try {
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) parsed = parsed[0] || {};
  } catch {
    throw new ConsultationTranslationError('The translation service returned an unreadable response.', 'CONSULTATION_PROVIDER_FAILED');
  }

  const originalText = String(parsed.original_text || '').trim();
  const translatedText = String(parsed.translated_text || '').trim();
  const rawConfidence = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConfidence) ? Math.max(0, Math.min(1, rawConfidence)) : 0.85;

  if (!originalText) {
    throw new ConsultationTranslationError('No clear speech was detected. Please try again.', 'CONSULTATION_EMPTY_SPEECH');
  }

  if (!translatedText) {
    throw new ConsultationTranslationError('The translation service returned no translated speech.', 'CONSULTATION_EMPTY_TRANSLATION');
  }

  return { originalText, translatedText, confidence };
}

async function requestGeminiInterpretation({ audioBuffer, mimeType, sourceLanguage, targetLanguage, apiKey }) {
  const sourceName = LANGUAGE_NAMES[sourceLanguage] || sourceLanguage;
  const targetName = LANGUAGE_NAMES[targetLanguage] || targetLanguage;
  const isSameLanguage = sourceLanguage === targetLanguage;

  const prompt = isSameLanguage
    ? [
        'You are an expert real-time medical transcription engine assisting in a live doctor-patient consultation.',
        `The speaker spoke in ${sourceName} (${sourceLanguage}).`,
        '',
        'Instructions:',
        `1. Transcribe verbatim what the speaker said in ${sourceName}. Preserve conversational and clinical accuracy.`,
        '2. Provide a confidence score from 0.0 to 1.0 based on audio clarity.',
        '3. If no intelligible speech is heard (only silence, background noise, or clicks), return: {"original_text": "", "translated_text": "", "confidence": 0}',
        '4. Return ONLY a valid JSON object matching this schema:',
        '{"original_text": "verbatim speech", "translated_text": "verbatim speech", "confidence": 0.95}',
      ].join('\n')
    : [
        'You are an expert real-time medical interpreter assisting in a live doctor-patient consultation.',
        `The speaker spoke in ${sourceName} (${sourceLanguage}).`,
        `The listener needs to hear and understand this in ${targetName} (${targetLanguage}).`,
        '',
        'Instructions:',
        `1. Transcribe verbatim what the speaker said in ${sourceName}. Preserve conversational and clinical accuracy.`,
        `2. Translate that transcription accurately and naturally into ${targetName}.`,
        '3. Provide a confidence score from 0.0 to 1.0 based on audio clarity and certainty.',
        '4. If no intelligible speech is heard (only silence, background noise, or clicks), return: {"original_text": "", "translated_text": "", "confidence": 0}',
        '5. Return ONLY a valid JSON object matching this schema:',
        '{"original_text": "verbatim speech in source language", "translated_text": "natural translation in target language", "confidence": 0.95}',
      ].join('\n');

  const configuredModel = process.env.GOOGLE_CONSULTATION_MODEL || process.env.CONSULTATION_TRANSLATION_MODEL;
  const modelsToTry = [
    configuredModel,
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
    'gemini-2.5-flash-lite',
  ];
  const uniqueModels = [...new Set(modelsToTry.filter(Boolean))];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let lastError = null;

  try {
    for (const model of uniqueModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: audioBuffer.toString('base64'),
                  },
                },
                { text: prompt },
              ],
            }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (response.status === 404) {
          continue;
        }

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = payload.error?.message || 'Gemini consultation service request failed.';
          if (response.status === 429 || response.status === 503) {
            lastError = new ConsultationTranslationError(message, 'CONSULTATION_PROVIDER_FAILED');
            continue;
          }
          throw new ConsultationTranslationError(message, 'CONSULTATION_PROVIDER_FAILED');
        }

        return parseInterpreterResponse(payload);
      } catch (err) {
        if (controller.signal.aborted) throw err;
        if (err instanceof ConsultationTranslationError) throw err;
        lastError = err;
      }
    }

    if (lastError instanceof ConsultationTranslationError) throw lastError;
    throw new ConsultationTranslationError('Consultation translation service is unavailable.', 'CONSULTATION_PROVIDER_FAILED');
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

async function synthesizeSpeech(text, targetLanguage) {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new ConsultationTranslationError('The speech service returned no audio.', 'CONSULTATION_EMPTY_AUDIO');
  }

  // Split into chunks of max 180 characters along sentence or word boundaries
  const chunks = [];
  let remaining = cleanText;
  while (remaining.length > 0) {
    if (remaining.length <= 180) {
      chunks.push(remaining);
      break;
    }
    let splitIdx = remaining.lastIndexOf('. ', 180);
    if (splitIdx === -1) splitIdx = remaining.lastIndexOf('। ', 180);
    if (splitIdx === -1) splitIdx = remaining.lastIndexOf(', ', 180);
    if (splitIdx === -1) splitIdx = remaining.lastIndexOf(' ', 180);
    if (splitIdx === -1 || splitIdx < 50) splitIdx = 180;

    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  const audioBuffers = [];
  for (const chunk of chunks) {
    if (!chunk) continue;
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(targetLanguage)}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://translate.google.com/',
      },
    });
    if (!response.ok) {
      throw new ConsultationTranslationError('The speech service returned no audio.', 'CONSULTATION_EMPTY_AUDIO');
    }
    const arrayBuffer = await response.arrayBuffer();
    audioBuffers.push(Buffer.from(arrayBuffer));
  }

  if (audioBuffers.length === 0) {
    throw new ConsultationTranslationError('The speech service returned no audio.', 'CONSULTATION_EMPTY_AUDIO');
  }

  return Buffer.concat(audioBuffers).toString('base64');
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

  const normalizedMimeType = normalizeAudioMimeType(mimeType);
  const apiKey = requireApiKey();

  // 1. Multimodal Gemini STT + Translation
  const { originalText, translatedText, confidence } = await requestGeminiInterpretation({
    audioBuffer,
    mimeType: normalizedMimeType,
    sourceLanguage: normalizedSource,
    targetLanguage: normalizedTarget,
    apiKey,
  });

  // 2. Free Text-to-Speech synthesis
  const audioContent = await synthesizeSpeech(translatedText, normalizedTarget);

  return {
    source_language: normalizedSource,
    target_language: normalizedTarget,
    original_text: originalText,
    translated_text: translatedText,
    transcription_confidence: confidence,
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
