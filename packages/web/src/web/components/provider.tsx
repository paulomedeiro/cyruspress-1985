import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { getPersonaId, setPersonaId } from "../lib/api";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: false } },
});

type Theme = "light" | "dark";

interface AppState {
  theme: Theme;
  toggleTheme: () => void;
  personaId: string | null;
  setPersona: (id: string) => void;
}

const AppContext = createContext<AppState | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within Provider");
  return ctx;
}

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof localStorage === "undefined") return "light";
    return (localStorage.getItem("cyrus-theme") as Theme) ?? "light";
  });
  const [personaId, setPersonaState] = useState<string | null>(() => getPersonaId());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    localStorage.setItem("cyrus-theme", theme);
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);

  const setPersona = useCallback(
    (id: string) => {
      setPersonaId(id);
      setPersonaState(id);
      qc.clear();
    },
    [qc],
  );

  return (
    <AppContext.Provider value={{ theme, toggleTheme, personaId, setPersona }}>
      {children}
    </AppContext.Provider>
  );
}

export function Provider({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AppStateProvider>{children}</AppStateProvider>
    </QueryClientProvider>
  );
}
