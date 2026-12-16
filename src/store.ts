import { setupListeners } from '@reduxjs/toolkit/query';
import { feedbackApi } from './service/feedbackService';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    feedback: feedbackApi.reducer,
  },
  middleware: defaults => defaults().concat(feedbackApi.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
