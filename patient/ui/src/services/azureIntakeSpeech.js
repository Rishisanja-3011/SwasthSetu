import { patientApi } from './patientApi';

export async function startAzureIntakeSpeech({ languages, signal, onPartial, onFinal, onFailure }) {
  // Fetch configuration first so manual-mode installations skip the SDK download.
  const { token, endpoint } = await patientApi.requestAzureSpeechToken(signal);
  const sdk = await import('microsoft-cognitiveservices-speech-sdk');
  signal.throwIfAborted();

  const config = sdk.SpeechConfig.fromEndpoint(new URL(endpoint));
  config.authorizationToken = token;
  config.setProperty(sdk.PropertyId.Recognizer_StopTimeoutMs, '5000');
  const detection = sdk.AutoDetectSourceLanguageConfig.fromLanguages(languages);
  detection.mode = sdk.LanguageIdMode.Continuous;
  const recognizer = sdk.SpeechRecognizer.FromConfig(config, detection, sdk.AudioConfig.fromDefaultMicrophoneInput());

  let hasFinalTranscript = false;
  let started = false;
  let stopping = false;
  let closed = false;
  let handleAbort;
  const close = () => {
    if (closed) return;
    closed = true;
    signal.removeEventListener('abort', handleAbort);
    recognizer.close();
  };

  try {
    await new Promise((resolve, reject) => {
      const failed = () => {
        if (closed) return;
        if (started) onFailure(hasFinalTranscript);
        else reject(new Error('Azure Speech could not start'));
      };
      handleAbort = () => {
        reject(signal.reason);
        close();
      };
      signal.addEventListener('abort', handleAbort, { once: true });
      recognizer.sessionStarted = () => {
        started = true;
        resolve();
      };
      recognizer.recognizing = (_sender, event) => {
        if (!closed) onPartial(event.result.text);
      };
      recognizer.recognized = (_sender, event) => {
        if (closed || event.result.reason !== sdk.ResultReason.RecognizedSpeech || !event.result.text.trim()) return;
        hasFinalTranscript = true;
        onFinal(event.result.text, event.result.language);
      };
      recognizer.canceled = (_sender, event) => {
        if (!stopping || event.reason === sdk.CancellationReason.Error) failed();
      };
      recognizer.sessionStopped = () => {
        if (!stopping) failed();
      };
      recognizer.startContinuousRecognitionAsync(undefined, failed);
    });
  } catch (error) {
    close();
    throw error;
  }

  return {
    get hasFinalTranscript() {
      return hasFinalTranscript;
    },
    async stop() {
      stopping = true;
      try {
        await new Promise((resolve, reject) => recognizer.stopContinuousRecognitionAsync(resolve, reject));
        return hasFinalTranscript;
      } finally {
        close();
      }
    },
  };
}
