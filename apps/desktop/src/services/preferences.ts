export function preference(key: string) {
  try {
    return localStorage.getItem("kinetik." + key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem("kinetik." + key, value);
    return true;
  } catch {
    return false;
  }
}
