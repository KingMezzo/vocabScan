import { createContext, useContext } from "react";
import type { Snapshot, Settings } from "../domain/models";
import type { Session } from "../domain/learning";
export interface AppContextValue {
  now: number;
  data: Snapshot;
  settings: Settings;
  session?: Session;
  route: string;
  busy: boolean;
  navigate: (path: string) => void;
  run: <T>(work: () => Promise<T>, message?: string) => Promise<T | undefined>;
  notify: (message: string) => void;
}
export const AppContext = createContext<AppContextValue | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("App-Kontext fehlt");
  return value;
}
