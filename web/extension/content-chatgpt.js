/* ForgePilot Content Script — ChatGPT Injection */
(function() {
  'use strict';

  function findInput() {
    // ChatGPT uses a contenteditable div or textarea
    const selectors = [
      '#prompt-textarea',                    // Main textarea
      'textarea[placeholder*="Message"]',    // Alternative
      '[contenteditable="true"]',            // Contenteditable mode
      'div[id="prompt-textarea"]',           // Div mode
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function findSendButton() {
    const selectors = [
      'button[data-testid="send-button"]',
      'button[aria-label="Send prompt"]',
      'form button:last-of-type',
      'button:has(svg[viewBox="0 0 24 24"])',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function injectText(text) {
    const input = findInput();
    if (!input) return { success: false, error: 'ChatGPT input not found. Make sure you are on chat.openai.com or chatgpt.com' };

    try {
      // Clear existing content
      input.focus();
      input.value = '';

      // For textarea
      if (input.tagName === 'TEXTAREA') {
        // Use native input setter to trigger React state
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        nativeInputValueSetter.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      // For contenteditable
      else if (input.contentEditable === 'true') {
        input.innerHTML = '';
        const p = document.createElement('p');
        p.textContent = text;
        input.appendChild(p);
        input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      }

      return { success: true };
    } catch (e) {
      return { success: false, error: `Injection failed: ${e.message}` };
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
      const result = injectText(message.text);
      if (result.success) {
        // Auto-send after a small delay
        setTimeout(() => autoSend(), 300);
        sendResponse({ success: true, provider: 'chatgpt' });
      } else {
        sendResponse(result);
      }
    }
    return true;
  });

  // Expose for debugging
  window.__forgepilot_inject = (text) => {
    const result = injectText(text);
    if (result.success) setTimeout(() => autoSend(), 300);
    return result;
  };

  console.log('[ForgePilot] ChatGPT content script loaded');
})();
