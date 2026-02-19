import type { EetswaBridge } from '@preload/index';

declare global {
  interface Window {
    eetswa: EetswaBridge;
  }
}

export {};
