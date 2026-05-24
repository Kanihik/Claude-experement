function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload });
}

async function refresh() {
  const status = await send('GET_STATUS');
  const { stats } = status;
  document.getElementById('dash-spam').textContent = stats.spamDeleted || 0;
  document.getElementById('dash-deadline').textContent = stats.deadlinesFound || 0;
  document.getElementById('dash-starred').textContent = stats.starredCount || 0;
  document.getElementById('dash-informal').textContent = stats.informalMoved || 0;
}

document.getElementById('dash-run')?.addEventListener('click', async () => {
  const el = document.getElementById('dash-status');
  el.textContent = 'Running funnel…';
  const result = await send('RUN_FUNNEL');
  if (result?.ok) {
    el.textContent = `Done. Processed ${result.processed || 0} message(s).`;
  } else {
    el.textContent = result?.error || result?.reason || 'Run failed.';
  }
  await refresh();
});

refresh();
