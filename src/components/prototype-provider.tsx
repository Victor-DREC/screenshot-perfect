import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  initialData,
  migrateStoredData,
  mockLogin,
  type DataStore,
  type User,
} from "@/lib/mock-data";
import { reconcileDataStore } from "@/lib/status-manager";

type StoreContext = {
  data: DataStore;
  user: User | null;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  update: (next: DataStore, message?: string) => void;
};

const STORAGE_KEY = "tp-prototype-data";
const SESSION_KEY = "tp-prototype-session";
const CHANNEL_NAME = "transpeninsula-prototype";

const Context = createContext<StoreContext | null>(null);

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DataStore>(() => reconcileDataStore(initialData));
  const [user, setUser] = useState<User | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const migrated = migrateStoredData(JSON.parse(saved) as DataStore);
        setData(migrated);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      }
      const session = sessionStorage.getItem(SESSION_KEY);
      if (session) setUser(JSON.parse(session) as User);
    } catch {
      /* Use initial data if local browser storage is unavailable. */
    }

    const bc = new BroadcastChannel(CHANNEL_NAME);
    channel.current = bc;
    bc.onmessage = (event) => {
      if (event.data?.type === "update" && event.data?.data) {
        const reconciled = migrateStoredData(event.data.data as DataStore);
        setData(reconciled);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(reconciled));
        } catch {
          /* Ignore storage write failure in restricted contexts. */
        }
        toast.info(event.data.message ?? "La información de tu viaje se ha actualizado");
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          setData(migrateStoredData(JSON.parse(event.newValue) as DataStore));
        } catch {
          /* Ignore malformed external storage payloads. */
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      bc.close();
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const update = (next: DataStore, message = "Información actualizada") => {
    const reconciled = reconcileDataStore(next);
    setData(reconciled);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reconciled));
    } catch {
      /* Ignore storage write failure in restricted contexts. */
    }
    channel.current?.postMessage({ type: "update", data: reconciled, message });
    toast.success(message);
  };

  const login = (email: string, password: string) => {
    const found = mockLogin(email.trim().toLowerCase(), password);
    if (!found) return false;
    setUser(found);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(found));
    } catch {
      /* Ignore session storage error in restricted contexts. */
    }
    return true;
  };

  const logout = () => {
    setUser(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* Ignore session storage error in restricted contexts. */
    }
  };

  return (
    <Context.Provider value={{ data, user, login, logout, update }}>{children}</Context.Provider>
  );
}

export function usePrototype() {
  const context = useContext(Context);
  if (!context) throw new Error("PrototypeProvider is required");
  return context;
}
