import api from '@/lib/axios';
import { clearSession, saveSession } from '@/lib/session';
import { LoginInput, RegisterInput, LoginResponse, RegisterResponse } from '@/types/index';

// Login function
export const login = async (data: LoginInput): Promise<LoginResponse> => {
    const res = await api.post<LoginResponse>('/login', data);
    if (res.data.token) saveSession(res.data.token);
    return res.data;
};

// Register function
export const register = async (data: RegisterInput): Promise<RegisterResponse> => {
    const res = await api.post<RegisterResponse>('/register', data);
    return res.data;
};

// Logout function
export const logout = () => {
    clearSession();
    return Promise.resolve();
};
