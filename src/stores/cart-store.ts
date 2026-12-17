"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartDto, OrderDto } from "@/shared/dto";
import { MAX_ITEM_QUANTITY } from "@/shared/lib/limits";
import type { CartLineInput } from "@/shared/schemas/cart";
import {
  EMPTY_CART,
  addLine,
  parseStoredLines,
  removeLine,
  setLineQuantity,
  toCartLines,
} from "@/shared/lib/cart";
import { api, errorMessage } from "@/lib/api-client";

export type CartMode = "guest" | "user";
export type AddResult = { ok: true } | { ok: false; message: string };
export type CheckoutResult = { ok: true; orderId: number } | { ok: false; message: string };

interface CartState {
  /** guest — корзина в localStorage, user — на сервере (API корзины). */
  mode: CartMode;
  /** Гостевая корзина: в localStorage уходит только это, без цен. */
  guestLines: CartLineInput[];
  /** То, что показываем: позиции, цены и итог от сервера. */
  cart: CartDto;
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  /** Сообщения у конкретных позиций (например, не хватает остатка). */
  lineErrors: Record<number, string>;
  /** variantId позиций, по которым идёт запрос. */
  busy: number[];

  /** Загрузить корзину. Для вошедшего гостевая корзина сливается с серверной. */
  init: (mode: CartMode) => Promise<void>;
  add: (variantId: number, quantity?: number) => Promise<AddResult>;
  setQuantity: (variantId: number, quantity: number) => Promise<void>;
  remove: (variantId: number) => Promise<void>;
  refresh: () => Promise<void>;
  /** «Оплатить»: заказ paid из серверной корзины (только для вошедшего). */
  checkout: () => Promise<CheckoutResult>;
}

const CART_API = "/api/cart";
const PREVIEW_API = "/api/cart/preview";
const ORDERS_API = "/api/orders";
const itemApi = (id: number) => `/api/cart/items/${id}`;

const previewGuest = (items: CartLineInput[]) =>
  items.length === 0
    ? Promise.resolve(EMPTY_CART)
    : api<CartDto>(PREVIEW_API, { method: "POST", body: { items } });

/** Повторный init с тем же режимом не запускает второй запрос (StrictMode, повторный рендер). */
let inflightInit: { mode: CartMode; promise: Promise<void> } | null = null;
/** Номер последней загрузки: результат старой (например, гостевой после входа) не применяется. */
let loadSeq = 0;
/** Номер последней операции по позиции: ответы на устаревшие запросы игнорируются. */
const opSeq = new Map<number, number>();
const nextOp = (variantId: number) => {
  const seq = (opSeq.get(variantId) ?? 0) + 1;
  opSeq.set(variantId, seq);
  return seq;
};
const isLatestOp = (variantId: number, seq: number) => opSeq.get(variantId) === seq;

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => {
      const setBusy = (variantId: number, on: boolean) =>
        set((s) => ({
          busy: on ? [...s.busy, variantId] : s.busy.filter((id) => id !== variantId),
        }));
      const setLineError = (variantId: number, message: string | null) =>
        set((s) => {
          const lineErrors = { ...s.lineErrors };
          if (message) lineErrors[variantId] = message;
          else delete lineErrors[variantId];
          return { lineErrors };
        });
      /** Гость: показанная корзина и localStorage меняются вместе. */
      const setGuestCart = (cart: CartDto) => set({ cart, guestLines: toCartLines(cart) });

      const loadCart = async (mode: CartMode) => {
        const seq = ++loadSeq;
        await useCartStore.persist.rehydrate();
        set({ mode, status: get().status === "ready" ? "ready" : "loading", error: null });
        try {
          const { guestLines } = get();
          if (mode === "user") {
            // Вход выполнен: гостевая корзина переезжает на сервер и очищается в localStorage
            const cart =
              guestLines.length > 0
                ? await api<CartDto>(CART_API, {
                    method: "PUT",
                    body: { items: guestLines, mode: "merge" },
                  })
                : await api<CartDto>(CART_API);
            if (seq === loadSeq) set({ cart, guestLines: [], status: "ready" });
          } else {
            const cart = await previewGuest(guestLines);
            if (seq === loadSeq) {
              setGuestCart(cart);
              set({ status: "ready" });
            }
          }
        } catch (error) {
          if (seq === loadSeq) set({ status: "error", error: errorMessage(error) });
        }
      };

      return {
        mode: "guest",
        guestLines: [],
        cart: EMPTY_CART,
        status: "idle",
        error: null,
        lineErrors: {},
        busy: [],

        init: (mode) => {
          if (inflightInit?.mode === mode) return inflightInit.promise;
          const promise = loadCart(mode).finally(() => {
            if (inflightInit?.promise === promise) inflightInit = null;
          });
          inflightInit = { mode, promise };
          return promise;
        },

        add: async (variantId, quantity = 1) => {
          setBusy(variantId, true);
          setLineError(variantId, null);
          try {
            if (get().mode === "user") {
              set({
                cart: await api<CartDto>(`${CART_API}/items`, {
                  method: "POST",
                  body: { variantId, quantity },
                }),
              });
              return { ok: true };
            }
            const lines = addLine(get().guestLines, variantId, quantity);
            const wanted = lines.find((line) => line.variantId === variantId)?.quantity ?? 0;
            const cart = await previewGuest(lines);
            setGuestCart(cart);
            set({ status: "ready" });
            // Сервер обрезает количество по остатку — сообщаем, если положили меньше, чем просили
            const got = cart.items.find((item) => item.variantId === variantId)?.quantity ?? 0;
            if (got < wanted) {
              return {
                ok: false,
                message:
                  got === 0
                    ? "Этот размер закончился"
                    : `В наличии только ${got} шт. — все уже в корзине`,
              };
            }
            return { ok: true };
          } catch (error) {
            return { ok: false, message: errorMessage(error) };
          } finally {
            setBusy(variantId, false);
          }
        },

        setQuantity: async (variantId, quantity) => {
          const item = get().cart.items.find((i) => i.variantId === variantId);
          if (!item) return;
          const next = Math.max(1, Math.min(quantity, item.stock, MAX_ITEM_QUANTITY));
          if (next === item.quantity) return;

          // Итог пересчитывается сразу, сервер подтверждает следом
          set({ cart: setLineQuantity(get().cart, variantId, next) });
          setLineError(variantId, null);
          if (get().mode === "guest") {
            setGuestCart(get().cart);
            return;
          }

          const seq = nextOp(variantId);
          setBusy(variantId, true);
          try {
            const cart = await api<CartDto>(itemApi(item.id), {
              method: "PATCH",
              body: { quantity: next },
            });
            if (isLatestOp(variantId, seq)) set({ cart });
          } catch (error) {
            if (isLatestOp(variantId, seq)) {
              setLineError(variantId, errorMessage(error));
              await get().refresh();
            }
          } finally {
            setBusy(variantId, false);
          }
        },

        remove: async (variantId) => {
          const item = get().cart.items.find((i) => i.variantId === variantId);
          if (!item) return;
          set({ cart: removeLine(get().cart, variantId) });
          setLineError(variantId, null);
          if (get().mode === "guest") {
            setGuestCart(get().cart);
            return;
          }

          const seq = nextOp(variantId);
          try {
            const cart = await api<CartDto>(itemApi(item.id), { method: "DELETE" });
            if (isLatestOp(variantId, seq)) set({ cart });
          } catch (error) {
            set({ error: errorMessage(error) });
            await get().refresh();
          }
        },

        refresh: async () => {
          try {
            if (get().mode === "user") set({ cart: await api<CartDto>(CART_API) });
            else setGuestCart(await previewGuest(get().guestLines));
          } catch (error) {
            set({ error: errorMessage(error) });
          }
        },

        checkout: async () => {
          if (get().mode !== "user") return { ok: false, message: "Войдите, чтобы оформить заказ" };
          set({ error: null });
          try {
            // Сервер сам берёт корзину и цены из БД; после заказа корзина на сервере пуста.
            // Локальную не очищаем: следом идёт полная загрузка страницы «Спасибо за заказ».
            const order = await api<OrderDto>(ORDERS_API, { method: "POST" });
            return { ok: true, orderId: order.id };
          } catch (error) {
            // Например, остаток кончился: показываем актуальное состояние корзины
            await get().refresh();
            return { ok: false, message: errorMessage(error) };
          }
        },
      };
    },
    {
      name: "seam-cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ guestLines: state.guestLines }),
      // localStorage можно отредактировать руками — берём только валидные строки
      merge: (persisted, current) => ({
        ...current,
        guestLines: parseStoredLines(
          (persisted as { guestLines?: unknown } | undefined)?.guestLines,
        ),
      }),
      // Гидрация вручную в init(): сервер рендерит пустую корзину, без расхождений при гидрации
      skipHydration: true,
    },
  ),
);
