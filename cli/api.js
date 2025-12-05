import { DEFAULT_BACKEND_URL, loadConfig, saveConfig } from "./config.js";

function getBaseUrl() {
  const cfg = loadConfig();
  return cfg.backendUrl || DEFAULT_BACKEND_URL;
}

function getToken() {
  const cfg = loadConfig();
  return cfg.token || null;
}

function setToken(token, user) {
  const cfg = loadConfig();
  cfg.token = token;
  cfg.user = user;
  saveConfig(cfg);
}

function clearToken() {
  const cfg = loadConfig();
  delete cfg.token;
  delete cfg.user;
  saveConfig(cfg);
}

async function apiFetch(path, options = {}) {
  const base = getBaseUrl();
  const token = getToken();

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${base}${path}`, {
    ...options,
    headers
  });

  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const errMsg = (json && json.error) || res.statusText || "Request failed";
    throw new Error(errMsg);
  }

  return json;
}

export async function login(username) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username })
  });
  setToken(data.token, data.user);
  return data;
}

export async function logout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch {
    // ignore errors; just clear local
  }
  clearToken();
}

export function getCurrentUser() {
  const cfg = loadConfig();
  return cfg.user || null;
}

export async function fetchSecrets() {
  return apiFetch("/secrets");
}

export async function createSecret(payload) {
  return apiFetch("/secrets", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function fetchUsers() {
  return apiFetch("/users");
}

export async function createUser(username, isAdmin = false) {
  return apiFetch("/users", {
    method: "POST",
    body: JSON.stringify({ username, is_admin: isAdmin })
  });
}

export async function promoteUser(userId) {
  return apiFetch("/users/promote", {
    method: "POST",
    body: JSON.stringify({ user_id: userId })
  });
}

export async function fetchTeams() {
  return apiFetch("/teams");
}

export async function createTeam(name) {
  return apiFetch("/teams", {
    method: "POST",
    body: JSON.stringify({ name })
  });
}

export async function addUserToTeam(userId, teamId) {
  return apiFetch("/teams/add-user", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, team_id: teamId })
  });
}
