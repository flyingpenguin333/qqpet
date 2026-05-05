import type { QqpetApi } from "../preload/index";

declare global {
  interface Window {
    qqpet: QqpetApi;
  }
}
