/* ForgePilot Content Script — Claude Injection */
(function() {
  'use strict';

  function findInput() {
    const selectors = [
      '.ProseMirror',                         // ProseMirror editor
      '[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
      'fieldset .overflow-hidden',            // Claude fieldset
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function findSendButton() {
    const selectors = [
      'button[aria-label="Send Message"]',
      'button[aria-label="Send"]',
      'button:has(svg path[d*="M3"])',
      'fieldset button:last-of-type',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  async function injectText(text) {
    const input = findInput();
    if (!input) return { success: false, error: 'Claude input not found. Make sure you are on claude.ai' };

    try {
      input.focus();

      // Claude uses ProseMirror which requires clipboard-based insertion
      // Write to clipboard, then paste
      await navigator.clipboard.writeText(text);

      // Create and dispatch paste event
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer()
      });
      pasteEvent.clipboardData.setData('text/plain', text);

      // Also try execCommand as fallback
      document.execCommand('insertText', false, text);

      // Dispatch input event
      input.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: text
      }));

      return { success: true };
    } catch (e) {
      // Fallback: try to set innerHTML directly
      try {
        input.innerHTML = `<p>${text}</p>`;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return { success: true };
      } catch (e2) {
        return { success: false, error: `Injection failed: ${e.message}` };
      }
    }
  }

  function autoSend() {
    const btn = findSendButton();
    if (btn && !btn.disabled) {
      btn.click();
      return true;
    }
    return false;
  }

  // Listen for messages from popup/background
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'inject') {
      injectText(message.text).then(result => {
        if (result.success) {
          setTimeout(() => autoSend(), 500);
          sendResponse({ success: true, provider: 'claude' });
        } else {
          sendResponse(result);
        }
      });
      return true;
    }
    return true;
  });

  // Expose for debugging
  window.__forgepilot_inject = async (text) => {
    const result = await injectText(text);
    if (result.success) setTimeout(() => autoSend(), 500);
    return result;
  };

  console.log('[ForgePilot] Claude content script loaded');
})();
