chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

async function updateBadge() {
  const { state } = await chrome.storage.local.get('state');
  const now = Date.now();
  const n = [...(state?.cards ?? []), ...(state?.fixes ?? []), ...(state?.endings ?? [])].filter((c) => c.due <= now).length;
  await chrome.action.setBadgeText({ text: n ? String(n) : '' });
  return n;
}

// get-then-create: re-creating on every service-worker wake would keep resetting the daily timer
for (const [name, periodInMinutes] of [['badge', 30], ['remind', 24 * 60]]) {
  chrome.alarms.get(name).then((a) => a || chrome.alarms.create(name, { periodInMinutes }));
}

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  const n = await updateBadge();
  if (name === 'remind' && n) {
    chrome.notifications.create('remind', {
      type: 'basic',
      iconUrl: 'icon128.png',
      title: 'Chessic',
      message: `${n} positions are due for review.`,
    });
  }
});

chrome.storage.onChanged.addListener(updateBadge);
chrome.runtime.onStartup.addListener(updateBadge);
