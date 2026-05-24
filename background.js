/**
 * Email Funnel Pro — background service worker
 */
importScripts(
  'lib/storage.js',
  'lib/gmail-api.js',
  'classifier/spam-detector.js',
  'classifier/deadline-extractor.js',
  'classifier/importance-scoring.js',
  'classifier/formality-detector.js',
  'email-handler.js'
);

const ALARM_NAME = 'email-funnel-poll';

async function runFunnel(manual = false) {
  const config = await Storage.getConfig();
  if (!config.enabled && !manual) {
    return { ok: false, reason: 'disabled' };
  }

  try {
    await GmailApi.getToken(manual);
    await Storage.set({ authStatus: 'authorized' });

    const outcome = await EmailHandler.processInbox(config);
    const stats = await Storage.getStats();
    stats.lastRun = Date.now();
    await Storage.set({ stats });

    if (config.checkDeadlines) {
      await checkOverdueNotifications();
    }

    return { ok: true, ...outcome };
  } catch (err) {
    console.error('Funnel run failed:', err);
    await Storage.set({ authStatus: 'error', lastError: err.message });
    return { ok: false, error: err.message };
  }
}

async function checkOverdueNotifications() {
  const granted = await ensureNotificationPermission();
  if (!granted) return;

  const lastNotify = (await Storage.get('lastOverdueNotify', 0)) || 0;
  if (Date.now() - lastNotify < 3600000) return;

  try {
    const urgentId = await EmailHandler.getLabelId('Funnel/Overdue');
    const params = new URLSearchParams({ labelIds: urgentId, maxResults: '5' });
    const data = await GmailApi.request(`/messages?${params}`);
    const messages = data?.messages || [];

    if (messages.length > 0) {
      const first = await GmailApi.getMessage(messages[0].id, 'metadata');
      const subject = GmailApi.getHeader(first, 'Subject') || '(no subject)';
      chrome.notifications.create('overdue-alert', {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Email Funnel Pro — Overdue',
        message: `${messages.length} overdue item(s). Latest: ${subject}`
      });
      await Storage.set({ lastOverdueNotify: Date.now() });
    }
  } catch (e) {
    console.warn('Overdue notification check failed', e);
    }
}

function ensureNotificationPermission() {
  return new Promise((resolve) => {
    if (!chrome.notifications) {
      resolve(false);
      return;
    }
    resolve(true);
  });
}

function scheduleAlarm(minutes) {
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, { periodInMinutes: Math.max(1, minutes) });
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  const config = await Storage.getConfig();
  scheduleAlarm(config.pollIntervalMinutes || 2);
  await Storage.set({ authStatus: 'pending' });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    runFunnel(false);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    switch (message.type) {
      case 'RUN_FUNNEL':
        return runFunnel(true);
      case 'GET_STATUS': {
        const config = await Storage.getConfig();
        const stats = await Storage.getStats();
        const authStatus = await Storage.get('authStatus', 'pending');
        const lastError = await Storage.get('lastError', null);
        let connected = false;
        try {
          await GmailApi.getToken(false);
          connected = true;
        } catch {
          connected = false;
        }
        return { config, stats, authStatus, lastError, connected };
      }
      case 'SAVE_CONFIG':
        await Storage.set({ config: { ...(await Storage.getConfig()), ...message.config } });
        if (message.config.pollIntervalMinutes) {
          scheduleAlarm(message.config.pollIntervalMinutes);
        }
        return { ok: true };
      case 'SIGN_IN':
        await GmailApi.getToken(true);
        await Storage.set({ authStatus: 'authorized', lastError: null });
        return { ok: true };
      case 'SIGN_OUT': {
        const token = await GmailApi.getToken(false).catch(() => null);
        if (token) await GmailApi.revokeToken(token);
        chrome.identity.clearAllCachedAuthTokens(() => {});
        await Storage.set({ authStatus: 'signed_out' });
        return { ok: true };
      }
      case 'CLASSIFY_PREVIEW': {
        const email = message.email;
        const config = await Storage.getConfig();
        return EmailHandler.classify(email, config);
      }
      default:
        return { error: 'unknown_message_type' };
    }
  };

  handle()
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: err.message }));
  return true;
});
