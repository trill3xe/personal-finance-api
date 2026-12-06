const TOKEN_KEY = 'moneo.token';
const USER_KEY = 'moneo.user';
const form = document.querySelector('#profile-form');
const feedback = document.querySelector('#profile-feedback');
const submitButton = document.querySelector('#profile-submit');

function showFeedback(message, type = 'error') {
  feedback.textContent = message;
  feedback.className = `profile-feedback ${type}`;
  feedback.hidden = false;
}

async function api(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    window.location.replace('/');
    throw new Error('Войдите в аккаунт, чтобы открыть профиль.');
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.location.replace('/');
    }
    const details = result.errors && typeof result.errors === 'object'
      ? Object.values(result.errors).join('. ')
      : '';
    throw new Error([result.message || `Ошибка запроса (${response.status})`, details].filter(Boolean).join('. '));
  }

  return result.data;
}

async function loadProfile() {
  try {
    const { user } = await api('/api/auth/profile');
    form.elements.name.value = user.name;
    form.elements.email.value = user.email;
  } catch (error) {
    showFeedback(error.message || 'Не удалось загрузить профиль.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  feedback.hidden = true;

  const formData = new FormData(form);
  const currentPassword = formData.get('currentPassword');
  const newPassword = formData.get('newPassword');
  const confirmPassword = formData.get('confirmPassword');

  if (newPassword && newPassword !== confirmPassword) {
    showFeedback('Новые пароли не совпадают.');
    return;
  }

  const payload = {
    name: formData.get('name'),
    email: formData.get('email'),
  };
  if (newPassword) {
    payload.currentPassword = currentPassword;
    payload.newPassword = newPassword;
  }

  submitButton.disabled = true;
  submitButton.textContent = 'Сохраняем…';
  try {
    const { user, token } = await api('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    form.elements.currentPassword.value = '';
    form.elements.newPassword.value = '';
    form.elements.confirmPassword.value = '';
    showFeedback('Профиль обновлён.', 'success');
  } catch (error) {
    showFeedback(error.message || 'Не удалось сохранить профиль.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Сохранить изменения';
  }
});

loadProfile();
