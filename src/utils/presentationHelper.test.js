import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LASER_IDLE_TIMEOUT_MS,
  PRESENTATION_BACKGROUNDS,
  CLASSROOM_INK_SWATCHES,
  getPresentationBackdropColor,
  enterBrowserFullscreen,
  exitBrowserFullscreen,
  isPresentationShortcut,
} from './presentationHelper.js';

test('presentationHelper exports expected constants and swatches', () => {
  assert.equal(LASER_IDLE_TIMEOUT_MS, 1200);
  assert.equal(PRESENTATION_BACKGROUNDS.length, 3);
  assert.equal(CLASSROOM_INK_SWATCHES.length, 6);
});

test('getPresentationBackdropColor returns matching backdrop hex or null', () => {
  assert.equal(getPresentationBackdropColor('default'), null);
  assert.equal(getPresentationBackdropColor('blackboard'), '#111715');
  assert.equal(getPresentationBackdropColor('deep-green'), '#18251F');
  assert.equal(getPresentationBackdropColor('unknown-id'), null);
});

test('isPresentationShortcut detects Ctrl/Cmd+Shift+P without Alt', () => {
  assert.equal(
    isPresentationShortcut({ ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, key: 'p' }),
    true
  );
  assert.equal(
    isPresentationShortcut({ ctrlKey: false, metaKey: true, shiftKey: true, altKey: false, key: 'P' }),
    true
  );
  assert.equal(
    isPresentationShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, key: 'p' }),
    false
  );
  assert.equal(
    isPresentationShortcut({ ctrlKey: true, metaKey: false, shiftKey: true, altKey: true, key: 'p' }),
    false
  );
  assert.equal(
    isPresentationShortcut({ ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, key: 's' }),
    false
  );
  assert.equal(isPresentationShortcut(null), false);
});

test('enterBrowserFullscreen handles unsupported, rejected, and supported documents', async () => {
  assert.equal(await enterBrowserFullscreen(null), false);
  assert.equal(await enterBrowserFullscreen({ documentElement: {} }), false);

  let called = false;
  const supportedDoc = {
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        called = true;
      },
    },
  };
  assert.equal(await enterBrowserFullscreen(supportedDoc), true);
  assert.equal(called, true);

  const rejectedDoc = {
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        throw new Error('Fullscreen denied');
      },
    },
  };
  assert.equal(await enterBrowserFullscreen(rejectedDoc), false);
});

test('exitBrowserFullscreen exits only when fullscreenElement is active', async () => {
  assert.equal(await exitBrowserFullscreen(null), false);
  assert.equal(await exitBrowserFullscreen({ fullscreenElement: null }), false);

  let exited = false;
  const activeDoc = {
    fullscreenElement: {},
    exitFullscreen: async () => {
      exited = true;
    },
  };
  assert.equal(await exitBrowserFullscreen(activeDoc), true);
  assert.equal(exited, true);

  const failingDoc = {
    fullscreenElement: {},
    exitFullscreen: async () => {
      throw new Error('Exit failed');
    },
  };
  assert.equal(await exitBrowserFullscreen(failingDoc), false);
});
