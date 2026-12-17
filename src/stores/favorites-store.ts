"use client";

import { create } from "zustand";
import { api, errorMessage } from "@/lib/api-client";

type FavoritesResponse = { productIds: number[] };
const FAVORITES_API = "/api/favorites";

interface FavoritesState {
  /** Избранное есть только у вошедших; у гостя список пуст. */
  mode: "guest" | "user";
  ids: number[];
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  /** Сердечко, нажатое гостем: добавится сразу после входа. */
  pendingId: number | null;
  busy: number[];

  init: (mode: "guest" | "user") => Promise<void>;
  /** Переключить товар. Гостю вернёт "auth-required" — нужно открыть окно входа. */
  toggle: (productId: number) => Promise<"ok" | "auth-required" | "error">;
}

let loadSeq = 0;

export const useFavoritesStore = create<FavoritesState>()((set, get) => ({
  mode: "guest",
  ids: [],
  status: "idle",
  error: null,
  pendingId: null,
  busy: [],

  init: async (mode) => {
    const seq = ++loadSeq;
    if (mode === "guest") {
      set({ mode, ids: [], status: "ready", error: null });
      return;
    }
    set({ mode, status: "loading", error: null });
    try {
      const { pendingId } = get();
      const { productIds } =
        pendingId !== null
          ? await api<FavoritesResponse>(FAVORITES_API, {
              method: "POST",
              body: { productId: pendingId },
            })
          : await api<FavoritesResponse>(FAVORITES_API);
      if (seq === loadSeq) set({ ids: productIds, status: "ready", pendingId: null });
    } catch (error) {
      if (seq === loadSeq) set({ status: "error", error: errorMessage(error) });
    }
  },

  toggle: async (productId) => {
    if (get().mode === "guest") {
      set({ pendingId: productId });
      return "auth-required";
    }
    if (get().busy.includes(productId)) return "ok";

    const before = get().ids;
    const adding = !before.includes(productId);
    // Сердечко меняется сразу, сервер подтверждает следом; при ошибке — откат
    set({
      ids: adding ? [productId, ...before] : before.filter((id) => id !== productId),
      busy: [...get().busy, productId],
      error: null,
    });
    try {
      const { productIds } = adding
        ? await api<FavoritesResponse>(FAVORITES_API, { method: "POST", body: { productId } })
        : await api<FavoritesResponse>(`${FAVORITES_API}?productId=${productId}`, {
            method: "DELETE",
          });
      set({ ids: productIds });
      return "ok";
    } catch (error) {
      set({ ids: before, error: errorMessage(error) });
      return "error";
    } finally {
      set({ busy: get().busy.filter((id) => id !== productId) });
    }
  },
}));
