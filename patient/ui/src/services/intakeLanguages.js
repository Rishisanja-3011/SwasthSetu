export const intakeLanguages = [
  { code: 'gu', name: 'ગુજરાતી', sample: 'મને ત્રણ દિવસથી ખૂબ જ કમજોરી લાગે છે અને ચક્કર પણ આવે છે.' },
  { code: 'hi', name: 'हिंदी', sample: 'मुझे दो दिन से हल्का बुखार और शरीर में दर्द है।' },
  { code: 'mr', name: 'मराठी', sample: 'मला कालपासून ताप आणि अंगदुखी होत आहे.' },
  { code: 'en', name: 'English', sample: 'I have had weakness and dizziness for the past 3 days.' },
  { code: 'bn', name: 'বাংলা', sample: 'দুই দিন ধরে আমার জ্বর আছে।' },
  { code: 'kn', name: 'ಕನ್ನಡ', sample: 'ಎರಡು ದಿನಗಳಿಂದ ನನಗೆ ಜ್ವರ ಇದೆ.' },
  { code: 'ml', name: 'മലയാളം', sample: 'രണ്ട് ദിവസമായി എനിക്ക് പനിയുണ്ട്.' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', sample: 'ਮੈਨੂੰ ਦੋ ਦਿਨਾਂ ਤੋਂ ਬੁਖਾਰ ਹੈ।' },
  { code: 'ta', name: 'தமிழ்', sample: 'இரண்டு நாட்களாக எனக்குக் காய்ச்சல் இருக்கிறது.' },
  { code: 'te', name: 'తెలుగు', sample: 'రెండు రోజులుగా నాకు జ్వరం ఉంది.' },
].map((language) => ({ ...language, speechCode: `${language.code}-IN` }));

export const intakeLanguageNames = Object.fromEntries(intakeLanguages.map(({ code, name }) => [code, name]));
