import { create } from 'zustand';
import * as authService from '../services/auth.service';
import type { UserProfile } from '../types/auth';

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  permissions: string[];
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  setToken: (token: string) => void;
  hasPermission: (code: string) => boolean;
  hasAnyPermission: (codes: string[]) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  permissions: [],
  isAuthenticated: false,

  login: async (username: string, password: string) => {
    const result = await authService.login(username, password);
    set({ token: result.accessToken, isAuthenticated: true });
    try {
      const profile = await authService.getProfile();
      set({
        user: profile,
        permissions: profile.permissions.map((p) => p.code),
      });
    } catch {
      set({ token: null, isAuthenticated: false });
      throw new Error('登录成功但获取用户信息失败');
    }
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch {
      // ignore logout errors
    }
    set({
      token: null,
      user: null,
      permissions: [],
      isAuthenticated: false,
    });
  },

  fetchProfile: async () => {
    const profile = await authService.getProfile();
    set({
      user: profile,
      permissions: profile.permissions.map((p) => p.code),
    });
  },

  setToken: (token: string) => {
    set({ token, isAuthenticated: true });
  },

  hasPermission: (code: string) => {
    const { user, permissions } = get();
    if (user?.roles?.some((r: { code: string }) => r.code === 'super_admin')) return true;
    return permissions.includes(code);
  },

  hasAnyPermission: (codes: string[]) => {
    if (codes.length === 0) return true;
    const { user, permissions } = get();
    if (user?.roles?.some((r: { code: string }) => r.code === 'super_admin')) return true;
    return codes.some((code) => permissions.includes(code));
  },
}));
