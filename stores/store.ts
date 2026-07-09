/**
 * Redux Toolkit store factory.
 *
 * A fresh store is created per client (via `makeStore` in `StoreProvider`) so
 * server rendering never shares mutable state between requests. Combines the
 * UI-state slice with the RTK Query `promptApi` service (reducer + middleware).
 * Components must not import the store directly — they read state through hooks
 * in `hooks/` per the project's state-access rule.
 */
import { configureStore } from "@reduxjs/toolkit";

import { promptApi } from "@/stores/services/promptApi";
import { promptEditorReducer } from "@/stores/slices/promptEditorSlice";

/** Build a new store instance. */
export const makeStore = () =>
  configureStore({
    reducer: {
      promptEditor: promptEditorReducer,
      [promptApi.reducerPath]: promptApi.reducer,
    },
    middleware: (getDefault) => getDefault().concat(promptApi.middleware),
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
