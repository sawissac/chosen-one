/**
 * Typed Redux hooks. Prefer the domain access hooks in `hooks/` over these in
 * feature components; these are the low-level primitives those hooks build on.
 */
import { useDispatch, useSelector, useStore } from "react-redux";

import type { AppDispatch, AppStore, RootState } from "@/stores/store";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();
