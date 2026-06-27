/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */
// js/services/speechEngine.js
// Wraps the browser Web Speech API for real-time transcription.

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition  = null;
let _listening   = false;
let _onTranscript = null;
let _onCommand    = null;
let _onError      = null;
let _onStatus     = null;

const COMMAND_TRIGGER = 'execute ai generation';

const ERROR_MESSAGES = {
  'not-allowed':       'Microphone access denied. Please allow it in your browser settings.',
  'no-speech':         'No speech detected. Please try again.',
  'network':           'Network error during speech recognition.',
  'service-not-allowed': 'Speech recognition service is not allowed.',
  'audio-capture':     'No microphone found. Please connect one.',
  'aborted':           'Listening stopped.',
  'bad-grammar':       'Could not parse speech grammar.',
};

function buildRecognition() {
  if (!SR) return null;

  const r = new SR();
  r.continuous      = true;
  r.interimResults  = true;
  r.maxAlternatives = 1;
  r.lang            = 'en-US';

  r.onstart = () => {
    _listening = true;
    _onStatus?.('active');
  };

  r.onend = () => {
    _listening = false;
    _onStatus?.('idle');
  };

  r.onresult = (event) => {
    let interim  = '';
    let final    = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        final   += res[0].transcript;
      } else {
        interim += res[0].transcript;
      }
    }

    const transcript = final || interim;
    const isFinal    = !!final;

    _onTranscript?.(transcript, isFinal);

    if (transcript.toLowerCase().includes(COMMAND_TRIGGER)) {
      _onCommand?.('generate');
      stopListening();
    }
  };

  r.onspeechend = () => {
    // Keep listening until stopListening() is called explicitly.
  };

  r.onerror = (event) => {
    _listening = false;
    _onStatus?.('error');
    const msg = ERROR_MESSAGES[event.error] ?? `Speech error: ${event.error}`;
    _onError?.(msg);
  };

  return r;
}

/**
 * Begin listening for speech.
 * @param {{ onTranscript, onCommand, onError, onStatus }} callbacks
 * @returns {boolean} true if started successfully
 */
export function startListening({ onTranscript, onCommand, onError, onStatus } = {}) {
  if (!SR) {
    onError?.('Speech recognition is not supported in this browser. Try Chrome or Edge.');
    return false;
  }
  if (_listening) return true;

  _onTranscript = onTranscript ?? null;
  _onCommand    = onCommand    ?? null;
  _onError      = onError      ?? null;
  _onStatus     = onStatus     ?? null;

  recognition = buildRecognition();
  if (!recognition) return false;

  try {
    recognition.start();
    return true;
  } catch (err) {
    _onError?.('Failed to start microphone: ' + err.message);
    return false;
  }
}

/** Stop listening and release the recognition instance. */
export function stopListening() {
  if (recognition) {
    try { recognition.stop(); } catch (_) { /* ignore */ }
    recognition = null;
  }
  _listening = false;
}

/** @returns {boolean} Whether currently listening. */
export function getIsListening() {
  return _listening;
}

/** @returns {boolean} Whether the browser supports speech recognition. */
export function isSupported() {
  return !!SR;
}
