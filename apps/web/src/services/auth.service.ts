import request from './request';
import type { LoginResult, UserProfile } from '../types/auth';

export function login(username: string, password: string): Promise<LoginResult> {
  return request.post('/auth/login', { username, password }).then((res) => res.data);
}

export function logout(): Promise<void> {
  return request.post('/auth/logout').then((res) => res.data);
}

export function getProfile(): Promise<UserProfile> {
  return request.get('/auth/profile').then((res) => res.data);
}
