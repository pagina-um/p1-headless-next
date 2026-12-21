import { createExposure, observeExposure } from "./bannerExposure";

it("counts a visible project once, defers hidden tabs and counts a new selection", () => {
  const send = jest.fn().mockResolvedValue({});
  const originalFetch = global.fetch;
  const callbacks: Record<string, () => void> = {};
  const events = {
    addEventListener: (name: string, action: () => void) => {
      callbacks[name] = action;
    },
    removeEventListener: (name: string) => {
      delete callbacks[name];
    },
  };
  const doc = { ...events, visibilityState: "hidden" };
  const win = { ...events, innerHeight: 100, innerWidth: 100 };
  let top = 10;
  const element = {
    getBoundingClientRect: () => ({
      left: 0,
      right: 100,
      top,
      bottom: top + 40,
      width: 100,
      height: 40,
    }),
  } as HTMLAnchorElement;
  const originals = ["document", "window", "crypto"].map(
    (k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const
  );
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: doc,
    });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: win,
    });
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: require("node:crypto").webcrypto,
    });
    global.fetch = send;
    const first = createExposure("corpus");
    observeExposure(element, first);
    expect(send).not.toHaveBeenCalled();
    top = 81;
    doc.visibilityState = "visible";
    callbacks.visibilitychange();
    expect(send).not.toHaveBeenCalled();
    top = 80;
    callbacks.scroll();
    first.visible();
    observeExposure(element, first)();
    expect(send).toHaveBeenCalledTimes(1);
    first.click();
    expect(send.mock.calls[0][1].body).toBe(send.mock.calls[1][1].body);
    const second = createExposure("corpus");
    second.click();
    second.visible();
    expect(send.mock.calls[2][1].body).not.toBe(send.mock.calls[1][1].body);
    expect(send).toHaveBeenCalledTimes(3);
  } finally {
    global.fetch = originalFetch;
    for (const [k, d] of originals)
      if (d) Object.defineProperty(globalThis, k, d);
      else Reflect.deleteProperty(globalThis, k);
  }
});

it("waits for the half-visible threshold and ignores callbacks after cleanup", () => {
  const events = new Map<string, () => void>();
  const doc = {
    visibilityState: "hidden",
    addEventListener: (type: string, cb: () => void) => events.set(type, cb),
    removeEventListener: (type: string) => events.delete(type),
  };
  const original = ["document", "window", "IntersectionObserver"].map(
    (k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const
  );
  let deliver: (
    entries: Partial<IntersectionObserverEntry>[]
  ) => void = () => {};
  const disconnect = jest.fn();
  const project = { visible: jest.fn(), click: jest.fn() };
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: doc,
    });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: doc,
    });
    Object.defineProperty(globalThis, "IntersectionObserver", {
      configurable: true,
      value: class {
        constructor(cb: typeof deliver) {
          deliver = cb;
        }
        observe() {}
        disconnect = disconnect;
      },
    });
    const cleanup = observeExposure({} as HTMLAnchorElement, project);
    const show = (fraction: number) =>
      deliver([{ isIntersecting: true, intersectionRatio: fraction }]);
    show(1);
    show(0.1);
    doc.visibilityState = "visible";
    events.get("visibilitychange")?.();
    show(0.49);
    expect(project.visible).not.toHaveBeenCalled();
    show(0.5);
    expect(disconnect).toHaveBeenCalled();
    show(1);
    cleanup();
    show(1);
    expect(project.visible).toHaveBeenCalledTimes(1);
    expect(events.size).toBe(0);
  } finally {
    for (const [k, d] of original)
      if (d) Object.defineProperty(globalThis, k, d);
      else Reflect.deleteProperty(globalThis, k);
  }
});
