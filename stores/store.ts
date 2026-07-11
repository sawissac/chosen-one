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
import { setupListeners } from "@reduxjs/toolkit/query";

import { promptApi } from "@/stores/services/promptApi";
import { promptEditorReducer } from "@/stores/slices/promptEditorSlice";

/** Build a new store instance. */
export const makeStore = () => {
  const store = configureStore({
    reducer: {
      promptEditor: promptEditorReducer,
      [promptApi.reducerPath]: promptApi.reducer,
    },
    middleware: (getDefault) => getDefault().concat(promptApi.middleware),
  });

  // Feeds RTK Query the browser's focus/online state. No endpoint sets
  // `refetchOnFocus`, so this changes nothing on its own — it is what makes
  // `skipPollingIfUnfocused` real (see `hooks/useDocuments.ts`, which polls a
  // background summary job). A no-op on the server, where there is no window.
  setupListeners(store.dispatch);

  return store;
};

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
