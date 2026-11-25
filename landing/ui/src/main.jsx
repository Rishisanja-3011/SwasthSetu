import { translationsReady } from './i18n';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { LandingApp } from './LandingApp';
import './landing.css';
await translationsReady;

createRoot(document.getElementById('root')).render(<LandingApp />);
