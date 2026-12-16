export const BASE_URL = import.meta.env.VITE_API_URL || "";

export const apiUrl = (path) => {
  if (/^https?:\/\//.test(path)) return path;
  return `${BASE_URL}${path}`;
};
