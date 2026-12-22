const form = document.getElementById('bot-form');
const input = document.getElementById('botToken');
const submit = document.getElementById('getInfoBtn');
const status = document.getElementById('bot-status');
const details = document.getElementById('bot-details');

form.addEventListener('submit', async event => {
  event.preventDefault();
  details.hidden = true;
  const token = input.value.trim();
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    status.textContent = 'Проверьте формат токена.';
    return;
  }
  submit.disabled = true;
  status.textContent = 'Запрашиваем информацию…';
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
    });
    const { ok, result } = await response.json();
    if (!response.ok || !ok || !result) {
      status.textContent = 'Telegram не принял запрос. Проверьте токен.';
      return;
    }
    for (const [id, value] of Object.entries({
      botName: result.first_name, botUsername: result.username ? `@${result.username}` : '—',
      botId: result.id, canJoinGroups: result.can_join_groups ? 'Да' : 'Нет',
      canReadMessages: result.can_read_all_group_messages ? 'Да' : 'Нет'
    })) document.getElementById(id).textContent = value ?? '—';
    input.value = '';
    status.textContent = 'Информация получена.';
    details.hidden = false;
  } catch {
    status.textContent = 'Не удалось подключиться к Telegram.';
  } finally {
    submit.disabled = false;
  }
});
