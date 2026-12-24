import { setupListeners } from '@reduxjs/toolkit/query';
import { blogApi } from './service/blogService';
import { feedbackApi } from './service/feedbackService';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    blog: blogApi.reducer,
    feedback: feedbackApi.reducer,
  },
  middleware: defaults => defaults().concat(feedbackApi.middleware, blogApi.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
