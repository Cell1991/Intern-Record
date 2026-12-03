import { ref, watch } from 'vue';

const THEME_KEY = 'intern-record:theme';

function loadInitialTheme(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark';
  } catch {
    return false;
  }
}

const isDark = ref<boolean>(loadInitialTheme());

function applyTheme(dark: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

applyTheme(isDark.value);

watch(isDark, (dark) => {
  applyTheme(dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {
    // Ignore storage errors
  }
});

export function useTheme() {
  function toggleTheme() {
    isDark.value = !isDark.value;
  }

  return {
    isDark,
    toggleTheme,
  };
}
