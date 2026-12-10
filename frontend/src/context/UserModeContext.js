const MODE_KEY = "km-user-mode";

export function loadSavedMode() {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === "farmer" || v === "admin" ? v : "welcome";
  } catch (e) {
    return "welcome";
  }
}

export function saveUserMode(mode) {
  try {
    if (mode === "welcome") localStorage.removeItem(MODE_KEY);
    else localStorage.setItem(MODE_KEY, mode);
  } catch (e) {}
}

export function createModeState() {
  return {
    mode: "welcome", // always show clean role entry first unless explicitly switched in-session
    lastSavedMode: loadSavedMode(),
    farmerTab: "home", // home | field | advice | history
    adminTab: "overview", // overview | sensors | weather | system
    adminPasscode: "",
    adminAuthorised: false,
  };
}
