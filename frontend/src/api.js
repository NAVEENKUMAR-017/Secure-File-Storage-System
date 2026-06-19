const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

async function request(path, { method = "GET", body, token, isForm = false } = {}) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body && !isForm) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res;
}

export const api = {
  signup: (email, password, name) =>
    request("/api/auth/signup", { method: "POST", body: { email, password, name } }).then((r) => r.json()),

  login: (email, password) =>
    request("/api/auth/login", { method: "POST", body: { email, password } }).then((r) => r.json()),

  verifyOtp: (email, code) =>
    request("/api/auth/verify-otp", { method: "POST", body: { email, code } }).then((r) => r.json()),

  resendOtp: (email) =>
    request("/api/auth/resend-otp", { method: "POST", body: { email } }).then((r) => r.json()),

  listFiles: (token) => request("/api/files", { token }).then((r) => r.json()),

  uploadFile: (token, file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/api/files", { method: "POST", body: form, token, isForm: true }).then((r) => r.json());
  },

  downloadFile: async (token, fileId, filename) => {
    const res = await request(`/api/files/${fileId}`, { token });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  deleteFile: (token, fileId) =>
    request(`/api/files/${fileId}`, { method: "DELETE", token }).then((r) => r.json()),
};
