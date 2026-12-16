import { createContext, useState, useContext, useCallback } from 'react';
import { apiUrl } from '../utils/api';

const AuthContext = createContext();

const isTokenValid = (token) => {
    if (!token) return false;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (payload.exp && payload.exp * 1000 < Date.now()) return false;
        return true;
    } catch {
        return false;
    }
};

const readStoredUser = () => {
    try {
        const stored = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        if (!stored || stored === 'undefined' || !isTokenValid(token)) {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            return null;
        }
        return JSON.parse(stored);
    } catch {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(readStoredUser);
    const loading = false;

    const login = useCallback((userData) => {
        localStorage.setItem('user', JSON.stringify(userData));
        setUser(userData);
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        setUser(null);
    }, []);

    const authFetch = useCallback(async (url, options = {}) => {
        const token = localStorage.getItem('token');
        const res = await fetch(apiUrl(url), {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...options.headers,
            },
        });

        if (res.status === 401) {
            logout();
            window.location.href = '/login';
            return null;
        }

        return res;
    }, [logout]);

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, authFetch }}>
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
