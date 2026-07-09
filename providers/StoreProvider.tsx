"use client";

/**
 * Redux store provider. Creates a single store instance per client via a lazy
 * `useState` initializer so the store is stable across re-renders and never
 * shared between SSR requests. Composed in `providers/AppProviders`.
 */
import { useState } from "react";
import { Provider } from "react-redux";

import { makeStore } from "@/stores/store";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);
  return <Provider store={store}>{children}</Provider>;
}
