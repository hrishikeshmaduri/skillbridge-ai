const API_ROOT = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.detail || "The request could not be completed.");
  }
  return data;
}

export function apiPost(path, body = {}) {
  return request(path, { method: "POST", body: JSON.stringify(body) });
}

export function apiGet(path) {
  return request(path);
}

export function saveUser(user) {
  localStorage.setItem("role", user.role);
  localStorage.setItem("name", user.name);
}

export function getUser() {
  return {
    role: localStorage.getItem("role"),
    name: localStorage.getItem("name"),
  };
}

export function clearUser() {
  localStorage.removeItem("role");
  localStorage.removeItem("name");
}

