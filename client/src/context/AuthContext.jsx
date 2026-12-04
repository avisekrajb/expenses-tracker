import React, { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../services/auth";
import { getToken, clearToken } from "../services/api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

// One shared login form. Admin accounts always land in the console; everyone
// else lands on the dashboard, even if they opened the form from /admin.
const afterLoginPath = (user) => (user?.isAdmin ? "/admin" : "/#/home");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    authApi.me().then(setUser).catch(() => clearToken()).finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener("auth:logout", out);
    return () => window.removeEventListener("auth:logout", out);
  }, []);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);
    setUser(data.user);
    window.history.replaceState(null, "", afterLoginPath(data.user));
    window.dispatchEvent(new Event("routechange"));
    return data.user;
  };

  const signup = (name, email, password) => authApi.signup(name, email, password);
  const logout = () => {
    authApi.logout();
    setUser(null);
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new Event("routechange"));
  };

  return (
    <Ctx.Provider value={{ user, setUser, ready, login, signup, logout }}>
      {children}
    </Ctx.Provider>
  );
}
