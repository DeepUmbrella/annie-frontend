import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { isAxiosError } from 'axios';
import { setAuthProvider, type AuthProvider } from '../service/api';
import { getAuthProvider, getCurrentUser, login, register } from '../service/authService';
import type { AuthUser, UserProfile } from '../service/authService';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  provider: AuthProvider | null;
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  token: null,
  provider: null,
  status: 'idle',
  loading: false,
  error: null,
};

export const loginAsync = createAsyncThunk(
  'auth/login',
  async ({ email, password }: { email: string; password: string }) => {
    const response = await login({
      email,
      password,
    });
    localStorage.setItem('token', response.data.token);
    return response.data;
  },
);

export const registerAsync = createAsyncThunk(
  'auth/register',
  async ({ username, email, password }: { username: string; email: string; password: string }) => {
    const response = await register({
      username,
      email,
      password,
    });
    localStorage.setItem('token', response.data.token);
    return response.data;
  },
);

export const initializeAuthAsync = createAsyncThunk<
  { provider: AuthProvider; token: string | null; user: AuthUser | null },
  void,
  { state: { auth: AuthState } }
>(
  'auth/initialize',
  async () => {
    const provider = await getAuthProvider();
    setAuthProvider(provider);
    const token = provider === 'legacy' ? localStorage.getItem('token') : null;
    if (provider === 'legacy' && !token) return { provider, token: null, user: null };

    try {
      const response = await getCurrentUser();
      return { provider, token, user: response.data.user };
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) throw error;
      if (token) localStorage.removeItem('token');
      return { provider, token: null, user: null };
    }
  },
  {
    condition: (_, { getState }) => {
      const { status } = getState().auth;
      return status === 'idle' || status === 'unavailable';
    },
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.error = null;
      localStorage.removeItem('token');
    },
    clearError: (state) => {
      state.error = null;
    },
    profileUpdated: (state, action: PayloadAction<UserProfile | null>) => {
      if (state.user) state.user.profile = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(loginAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '登录失败';
      })
      .addCase(registerAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(registerAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '注册失败';
      })
      .addCase(initializeAuthAsync.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(initializeAuthAsync.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.provider = payload.provider;
        state.token = payload.token;
        state.user = payload.user;
      })
      .addCase(initializeAuthAsync.rejected, (state) => {
        state.status = 'unavailable';
      });
  },
});

export const { logout, clearError, profileUpdated } = authSlice.actions;
export default authSlice.reducer;
