import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { initialData, mockLogin, type DataStore, type User } from "@/lib/mock-data";
type StoreContext = {
  data: DataStore;
  user: User | null;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  update: (next: DataStore, message?: string) => void;
};
const Context = createContext<StoreContext | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialData);
  const [user, setUser] = useState<User | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tp-prototype-data");
      if (saved) setData(JSON.parse(saved));
      const session = sessionStorage.getItem("tp-prototype-session");
      if (session) setUser(JSON.parse(session));
    } catch {
      /* Use seeded demo data if storage is unavailable. */
    }
    const bc = new BroadcastChannel("transpeninsula-prototype");
    channel.current = bc;
    bc.onmessage = (event) => {
      if (event.data?.type === "update") {
        setData(event.data.data);
        localStorage.setItem("tp-prototype-data", JSON.stringify(event.data.data));
        toast.info(event.data.message ?? "La información de tu viaje se ha actualizado");
      }
    };
    return () => bc.close();
  }, []);
  const update = (next: DataStore, message = "Información actualizada") => {
    setData(next);
    localStorage.setItem("tp-prototype-data", JSON.stringify(next));
    channel.current?.postMessage({ type: "update", data: next, message });
    toast.success(message);
  };
  const login = (email: string, password: string) => {
    const found = mockLogin(email.trim().toLowerCase(), password);
    if (!found) return false;
    setUser(found);
    sessionStorage.setItem("tp-prototype-session", JSON.stringify(found));
    return true;
  };
  const logout = () => {
    setUser(null);
    sessionStorage.removeItem("tp-prototype-session");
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
