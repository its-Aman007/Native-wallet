
import { API_URL } from "../constants/api";

export async function apiRequest(getToken, path, options = {}) {
  const token = await getToken();

  const url = `${API_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;

  console.log("API REQUEST:", options.method || "GET", url);

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const body = await response.text();

  let data = null;

  try {
    data = body ? JSON.parse(body) : null;
  } catch {
    throw new Error(
      `Invalid backend response: HTTP ${response.status}`
    );
  }

  console.log("API RESPONSE:", response.status, data);

  if (!response.ok) {
    const error = new Error(
      data?.message ||
      data?.error ||
      `Request failed: HTTP ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}
