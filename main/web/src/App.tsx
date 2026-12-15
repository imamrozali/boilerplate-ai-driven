import { useEffect } from 'react';
import './App.css';

const App = () => {
  useEffect(() => {
    const saved = window.localStorage.getItem('app-theme');
    const isDark =
      saved === 'dark'
        ? true
        : saved === 'light'
          ? false
          : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);

    const root = document.documentElement;
    root.lang = 'id';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('light', !isDark);
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    root.style.colorScheme = isDark ? 'dark' : 'light';
  }, []);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center text-foreground focus:outline-none"
      >
        <h1 className="text-4xl font-semibold tracking-tight">App Starter</h1>
        <p className="mt-2 max-w-md text-base text-muted">
          Pondasi aplikasi siap digunakan. Seluruh fitur dirancang agar nyaman diakses melalui
          keyboard maupun pembaca layar.
        </p>
      </main>
    </>
  );
};

export default App;
