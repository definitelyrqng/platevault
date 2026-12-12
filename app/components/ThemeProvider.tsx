"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";

const ThemeContext = createContext<{
  theme: Theme;
  toggle: () => void;
  accent: string;
  setAccent: (a: string) => void;
}>({ theme: "dark", toggle: () => {}, accent: "green", setAccent: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [accent, setAccentState] = useState("green");

  useEffect(() => {
    // Read from localStorage (inline script already set data-theme, this syncs React state)
    const stored = (localStorage.getItem("pv-theme") as Theme) || "dark";
    setTheme(stored);
    setAccentState(localStorage.getItem("pv-accent") || "green");
  }, []);

  function setAccent(a: string) {
    setAccentState(a);
    try { localStorage.setItem("pv-accent", a); } catch {}
    if (a === "green") document.documentElement.removeAttribute("data-accent");
    else document.documentElement.setAttribute("data-accent", a);
  }

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("pv-theme", next);
    document.documentElement.setAttribute("data-theme", next);
  }

  return (
    <ThemeContext.Provider value={{ theme, toggle, accent, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}
