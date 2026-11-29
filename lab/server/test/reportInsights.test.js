const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReportInsights, answerReportQuestion } = require('../src/services/reportInsightsService');

function result(marker, value, low, high) {
  return {
    _id: marker, test_name_normalized: marker, value,
    reference_low: low, reference_high: high, validation_status: 'OK',
  };
}

const observations = [
  result('Haemoglobin (Hb)', 10, 12, 16),
  result('mcv', 70, 80, 100),
  result('platelets', 420000, 150000, 400000),
  result('wbc', 5, 4, 11),
  result('rbc', 5, null, null),
];

test('insights compare original lab ranges and include patterns only when the contributing results are present', () => {
  const insights = buildReportInsights(observations);
  assert.deepEqual(insights.counts, { LOW: 2, HIGH: 1, NORMAL: 1, UNKNOWN: 1 });
  assert.deepEqual(insights.patterns, ['lowHemoglobinLowMcv']);
  assert.deepEqual(insights.food_guidance, ['ironIfConfirmed']);
  assert.deepEqual(buildReportInsights(observations.slice(2)).food_guidance, []);
  assert.deepEqual(buildReportInsights(observations.slice(0, 1)).patterns, []);
});

test('report chat can continue a marker-specific question and keeps food guidance conditional', async () => {
  const ask = (question, previousMarkers = []) => answerReportQuestion({ question, previousMarkers, observations });
  const answer = await ask('Can you explain my Hb?');
  assert.equal(answer.topic, 'result');
  assert.deepEqual(answer.result_ids, ['Haemoglobin (Hb)']);
  assert.deepEqual((await ask('What food might help?', answer.markers)).food_guidance, ['ironIfConfirmed']);
  assert.deepEqual((await ask('What foods help my platelets?')).food_guidance, []);
  assert.equal((await ask('Should I change my diet for high sugar?')).topic, 'unavailable');
  assert.equal((await ask('What is my neutrophil count?')).topic, 'unavailable');
});

test('low hemoglobin, RBC and hematocrit are explained together with an in-range MCV', () => {
  const insights = buildReportInsights([
    result('hemoglobin', 11.2, 13, 18),
    result('rbc', 4.1, 4.5, 6.5),
    result('hematocrit', 35, 42, 52),
    result('mcv', 85, 76, 96),
  ]);
  assert.deepEqual(insights.patterns, ['lowRedCellMeasurements']);
  assert.equal(insights.counts.NORMAL, 1);
});

test('report chat answers what to do about a result using its verified marker without a provider reply', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  const currentResults = [result('wbc', 12500, 4000, 11000), result('platelets', 420000, 150000, 400000)];
  const ask = (question, previousMarkers = []) => answerReportQuestion({ question, previousMarkers, observations: currentResults });
  assert.deepEqual(await ask('what can i do to normalize wbc'), {
    topic: 'result', explanation: 'wbcNextSteps', markers: ['wbc'], result_ids: ['wbc'], food_guidance: [],
  });
  assert.equal((await ask('How can I bring it down?', ['wbc'])).explanation, 'wbcNextSteps');
  assert.equal((await ask('How can I lower platelets?')).explanation, 'resultNextSteps');
  assert.equal((await ask('How can I lower glucose?', ['wbc'])).topic, 'unavailable');
});

test('report chat answers severity questions even with a misspelling or an implied result', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  const currentResults = [result('wbc', 12500, 4000, 11000), result('platelets', 420000, 150000, 400000)];
  const ask = (question, previousMarkers = []) => answerReportQuestion({ question, previousMarkers, observations: currentResults });
  assert.deepEqual(await ask('WHAT IF WBC IS HIGH IS IT DNAGERIOUS ??'), {
    topic: 'result', explanation: 'wbcSeriousness', markers: ['wbc'], result_ids: ['wbc'], food_guidance: [],
  });
  assert.equal((await ask('Should I be worried?', ['wbc'])).explanation, 'wbcSeriousness');
  assert.equal((await ask('Is a low WBC dangerous?')).explanation, 'wbcSeriousness');
  assert.equal((await ask('Are high platelets serious?')).explanation, 'resultSeriousness');
  assert.equal((await ask('What does WBC measure?')).explanation, undefined);
});

test('report questions keep their subject through causes, comparisons, and follow-ups without a provider', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  const ask = (question, previousMarkers = []) => answerReportQuestion({ question, previousMarkers, observations });
  assert.equal((await ask('Why might that be low?', ['mcv'])).explanation, 'resultCause');
  const comparison = await ask('Are hemoglobin and MCV related?');
  assert.equal(comparison.explanation, 'compareResults');
  assert.deepEqual(comparison.result_ids, ['Haemoglobin (Hb)', 'mcv']);
  assert.equal((await ask('Has it gone down since my last test?', ['platelets'])).explanation, 'singleReport');
  const partial = await ask('Explain my platelets and neutrophils');
  assert.deepEqual(partial.result_ids, ['platelets']);
  assert.deepEqual(partial.missing_markers, ['neutrophils']);
  assert.equal((await ask('Can you help me?')).topic, 'clarify');
});

test('report chat accepts a grounded Groq answer and tries Gemini when Groq output is invalid', async (t) => {
  const oldGroq = process.env.REPORT_CHAT_GROQ_API_KEY;
  const oldGemini = process.env.GEMINI_API_KEY;
  process.env.REPORT_CHAT_GROQ_API_KEY = 'test-groq';
  process.env.GEMINI_API_KEY = 'test-gemini';
  t.after(() => {
    if (oldGroq === undefined) delete process.env.REPORT_CHAT_GROQ_API_KEY;
    else process.env.REPORT_CHAT_GROQ_API_KEY = oldGroq;
    if (oldGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldGemini;
  });
  const providers = [];
  const valid = { answer: 'The measurements describe different features of red blood cells. Review the pattern with your clinician.', markers: ['hemoglobin', 'mcv'] };
  let groqOutput = valid;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const host = new URL(url).hostname;
    providers.push(host);
    const body = JSON.parse(options.body);
    if (host === 'api.groq.com') {
      const input = JSON.parse(body.messages[1].content);
      assert.equal(input.question, 'What story do these two readings tell together?');
      assert.equal(input.results.some((row) => row.patient_id || row.raw_text_content), false);
      assert.deepEqual(input.previous_markers, ['hemoglobin', 'mcv']);
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(groqOutput) } }] }) };
    }
    assert.ok(body.generationConfig.responseJsonSchema);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(valid) }] } }] }) };
  });
  const ask = () => answerReportQuestion({
    question: 'What story do these two readings tell together?', previousMarkers: ['hemoglobin', 'mcv'],
    observations: observations.map((item) => ({ ...item, patient_id: 'private', raw_text_content: 'private' })),
  });
  assert.equal((await ask()).reply, valid.answer);
  assert.deepEqual(providers, ['api.groq.com']);
  groqOutput = { answer: 'Your glucose is low.', markers: ['glucose'] };
  assert.equal((await ask()).reply, valid.answer);
  assert.deepEqual(providers.slice(1), ['api.groq.com', 'generativelanguage.googleapis.com']);
});

test('typed report questions get grounded explanations and rejected AI output uses verified fallbacks', async (t) => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-key';
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  });
  const directAnswer = 'Your RDW is high. It reflects variation in red blood cell size. Ask your clinician to interpret it alongside your low hemoglobin.';
  let selection = { answer: directAnswer, markers: ['rdw', 'hemoglobin'] };
  const rdw = result('rdw', 15.2, 11.6, 14);
  t.mock.method(global, 'fetch', async (_url, options) => {
    const payload = JSON.parse(options.body);
    const input = JSON.parse(payload.contents[0].parts[0].text);
    assert.deepEqual(Object.keys(input).sort(), ['locale', 'previous_markers', 'previous_question', 'question', 'results']);
    assert.equal(input.previous_question, 'What does RDW measure?');
    assert.deepEqual(input.results.find((item) => item.marker === 'rdw'), {
      marker: 'rdw', value: 15.2, reference_low: 11.6, reference_high: 14, flag: 'HIGH',
    });
    return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(selection) }] } }] }),
    };
  });
  const ask = () => answerReportQuestion({
    question: 'Is it dangerous when RDW is low?',
    previousQuestion: 'What does RDW measure?',
    previousMarkers: ['rdw'],
    locale: 'en',
    observations: [...observations, { ...rdw, patient_id: 'private-identity', raw_text_content: 'private document' }],
  });
  const answer = await ask();
  assert.equal(answer.topic, 'answer');
  assert.equal(answer.reply, directAnswer);
  assert.deepEqual(answer.result_ids, ['Haemoglobin (Hb)', 'rdw']);
  selection = { answer: 'Your RDW is 8%.', markers: ['rdw'] };
  assert.deepEqual(await ask(), {
    topic: 'result', explanation: 'rdwSeriousness', markers: ['rdw'], result_ids: ['rdw'], food_guidance: [],
  });
  selection = { answer: 'Check your glucose result.', markers: ['glucose'] };
  assert.equal((await ask()).reply, undefined);
  selection = { answer: 'White blood cells are part of the immune system.', markers: ['wbc'] };
  assert.equal((await ask()).explanation, 'rdwSeriousness');
});
