const $ = (id) => document.getElementById(id);

const toggles = {
  'enable-funnel': 'enabled',
  'auto-delete-spam': 'autoDeleteSpam',
  'check-deadlines': 'checkDeadlines',
  'move-informal': 'moveInformal',
  'star-important': 'starImportant'
};

function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload });
}

function formatLastRun(ts) {
  if (!ts) return 'never';
  const d = new Date(ts);
  return d.toLocaleString();
}

async function loadUI() {
  const status = await send('GET_STATUS');
  const { config, stats, connected, authStatus, lastError } = status;

  const dot = $('status-dot');
  const statusText = $('status-text');
  const statusMeta = $('status-meta');

  dot.className = 'status-dot';
  if (connected) {
    dot.classList.add('connected');
    statusText.textContent = 'Gmail connected';
    statusMeta.textContent = config.enabled ? 'Auto funnel is on' : 'Auto funnel is paused';
    $('btn-sign-in').classList.add('hidden');
    $('btn-sign-out').classList.remove('hidden');
  } else if (authStatus === 'error') {
    dot.classList.add('error');
    statusText.textContent = 'Connection error';
    statusMeta.textContent = lastError || 'Sign in to continue';
  } else {
    dot.classList.add('pending');
    statusText.textContent = 'Not connected';
    statusMeta.textContent = 'Connect Gmail to start';
  }

  Object.entries(toggles).forEach(([elId, configKey]) => {
    const el = $(elId);
    if (el) el.checked = Boolean(config[configKey]);
  });

  $('spam-count').textContent = stats.spamDeleted || 0;
  $('deadline-count').textContent = stats.deadlinesFound || 0;
  $('starred-count').textContent = stats.starredCount || 0;
  $('informal-count').textContent = stats.informalMoved || 0;
  $('last-run').textContent = `Last run: ${formatLastRun(stats.lastRun)}`;
}

async function saveToggle(elId, checked) {
  const key = toggles[elId];
  if (!key) return;
  await send('SAVE_CONFIG', { config: { [key]: checked } });
}

Object.keys(toggles).forEach((elId) => {
  $(elId)?.addEventListener('change', (e) => saveToggle(elId, e.target.checked));
});

$('btn-sign-in')?.addEventListener('click', async () => {
  $('btn-sign-in').disabled = true;
  try {
    await send('SIGN_IN');
    await loadUI();
  } catch (e) {
    $('status-text').textContent = 'Sign-in failed';
    $('status-meta').textContent = e.message;
  }
  $('btn-sign-in').disabled = false;
});

$('btn-sign-out')?.addEventListener('click', async () => {
  await send('SIGN_OUT');
  await loadUI();
});

$('refresh-emails')?.addEventListener('click', async () => {
  const btn = $('refresh-emails');
  btn.disabled = true;
  btn.textContent = 'Running…';
  const result = await send('RUN_FUNNEL');
  btn.textContent = 'Run funnel now';
  btn.disabled = false;
  if (result?.ok) {
    $('status-meta').textContent = `Processed ${result.processed || 0} message(s)`;
  } else if (result?.error) {
    $('status-meta').textContent = result.error;
  }
  await loadUI();
});

document.addEventListener('DOMContentLoaded', loadUI);
