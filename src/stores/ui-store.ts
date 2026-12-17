"use client";

import { create } from "zustand";
import type { PendingVerificationDto } from "@/shared/dto";

export type UiModal = "cart" | "auth" | "filters";
/** Шаги окна входа: две вкладки и ввод кода из письма. */
export type AuthStep = "login" | "register" | "verify";
export type AuthFormStep = Exclude<AuthStep, "verify">;

/** Почта, ждущая подтверждения. Пароль здесь не хранится. */
export interface PendingVerification {
  email: string;
  /** Когда можно запросить код ещё раз (Date.now() в мс). */
  resendAvailableAt: number;
  /** Куда вернёт «Изменить почту». */
  returnStep: AuthFormStep;
}

interface UiState {
  /** Какое модальное окно открыто; одновременно не больше одного. */
  modal: UiModal | null;
  /** Окна, которые уже открывали: их код загружается лениво, при первом открытии. */
  opened: Partial<Record<UiModal, true>>;
  /** Активный шаг окна входа. */
  authStep: AuthStep;
  pendingVerification: PendingVerification | null;
  /** Куда вернуться после входа (например, гость нажал «Оплатить» в корзине). */
  authReturnTo: UiModal | null;
  openModal: (modal: UiModal) => void;
  closeModal: () => void;
  /** Для onOpenChange у Sheet/Drawer: открывает или закрывает конкретное окно. */
  setModalOpen: (modal: UiModal, open: boolean) => void;
  /** Окно входа; returnTo откроется после успешного входа. */
  openAuth: (options?: { step?: AuthFormStep; returnTo?: UiModal }) => void;
  setAuthStep: (step: AuthFormStep) => void;
  /** Код отправлен: окно переходит на шаг ввода кода. */
  startVerification: (pending: PendingVerificationDto, from: AuthFormStep) => void;
  /** Новый отсчёт до повторной отправки (после отправки или ответа 429). */
  setResendIn: (seconds: number) => void;
  /** «Изменить почту»: назад к форме, с которой пришли. */
  cancelVerification: () => void;
  /** После входа: открыть окно, откуда пришли (например, корзину), или просто закрыть. */
  finishAuth: () => void;
}

/** Состояние «открыто окно modal» с пометкой, что его код уже нужен. */
const show = (state: UiState, modal: UiModal | null) => ({
  modal,
  opened: modal && !state.opened[modal] ? { ...state.opened, [modal]: true } : state.opened,
});

const secondsFromNow = (seconds: number) => Date.now() + seconds * 1000;

export const useUiStore = create<UiState>()((set) => ({
  modal: null,
  opened: {},
  authStep: "login",
  pendingVerification: null,
  authReturnTo: null,
  openModal: (modal) => set((state) => show(state, modal)),
  closeModal: () => set({ modal: null }),
  setModalOpen: (modal, open) =>
    set((state) =>
      open ? show(state, modal) : { modal: state.modal === modal ? null : state.modal },
    ),
  openAuth: ({ step = "login", returnTo } = {}) =>
    set((state) => ({
      ...show(state, "auth"),
      authStep: step,
      pendingVerification: null,
      authReturnTo: returnTo ?? null,
    })),
  setAuthStep: (authStep) => set({ authStep }),
  startVerification: ({ email, resendInSec }, from) =>
    set({
      authStep: "verify",
      pendingVerification: {
        email,
        resendAvailableAt: secondsFromNow(resendInSec),
        returnStep: from,
      },
    }),
  setResendIn: (seconds) =>
    set((state) =>
      state.pendingVerification
        ? {
            pendingVerification: {
              ...state.pendingVerification,
              resendAvailableAt: secondsFromNow(seconds),
            },
          }
        : {},
    ),
  cancelVerification: () =>
    set((state) => ({
      authStep: state.pendingVerification?.returnStep ?? "register",
      pendingVerification: null,
    })),
  finishAuth: () =>
    set((state) => ({
      ...show(state, state.authReturnTo),
      authReturnTo: null,
      authStep: "login",
      pendingVerification: null,
    })),
}));
