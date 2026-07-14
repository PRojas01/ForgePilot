/* ForgePilot Extension — Background Service Worker */

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'testConnection') {
    testConnection(message.serverUrl)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ connected: false, error: err.message }));
    return true; // Keep channel open for async response
  }

  if (message.action === 'fetchPrompts') {
    fetchPrompts(message.serverUrl)
      .then(prompts => sendResponse({ success: true, prompts }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.action === 'injectToTab') {
    chrome.tabs.sendMessage(message.tabId, {
      action: 'inject',
      text: message.text,
      title: message.title,
      provider: message.provider
    }, response => {
      sendResponse(response);
    });
    return true;
  }
});

async function testConnection(serverUrl) {
  try {
    const r = await fetch(`${serverUrl}/api/prompts`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000)
    });
    if (r.ok) {
      return { connected: true };
    }
    return { connected: false, error: `HTTP ${r.status}` };
  } catch (e) {
    return { connected: false, error: e.message };
  }
}

async function fetchPrompts(serverUrl) {
  const r = await fetch(`${serverUrl}/api/prompts`, {
    signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  return data.prompts || data || [];
}

// Cache prompts for offline use
let cachedPrompts = [];
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getCachedPrompts(serverUrl) {
  if (Date.now() - cacheTimestamp < CACHE_TTL && cachedPrompts.length > 0) {
    return cachedPrompts;
  }
  try {
    cachedPrompts = await fetchPrompts(serverUrl);
    cacheTimestamp = Date.now();
    return cachedPrompts;
  } catch {
    return cachedPrompts;
  }
}
