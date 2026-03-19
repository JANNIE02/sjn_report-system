const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : "http://localhost:4000/api";

const json = (r) => r.json();

export const getStudents   = (params = {}) =>
  fetch(`${BASE}/students?` + new URLSearchParams(params)).then(json);

export const getStudent    = (id) =>
  fetch(`${BASE}/students/${id}`).then(json);

export const createStudent = (data) =>
  fetch(`${BASE}/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }).then(json);

export const updateStudent = (id, data) =>
  fetch(`${BASE}/students/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }).then(json);

export const deleteStudent = (id) =>
  fetch(`${BASE}/students/${id}`, { method: "DELETE" }).then(json);

export const getStats      = () => fetch(`${BASE}/stats`).then(json);
export const getSettings   = () => fetch(`${BASE}/settings`).then(json);
export const updateSettings= (data) =>
  fetch(`${BASE}/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }).then(json);

export const getSubjects   = () => fetch(`${BASE}/subjects`).then(json);
