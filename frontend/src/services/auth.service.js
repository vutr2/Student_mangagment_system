export async function login(credentials) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Đăng nhập thất bại');
  return json;
}

export async function signup(payload) {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Đăng ký thất bại');
  return json;
}

export async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
}
