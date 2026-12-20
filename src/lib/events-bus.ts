import { EventEmitter } from "events";

export type LiveEventType = "ticket:updated" | "checkin:recorded" | "availability:updated";

export interface LiveEventPayload {
  type: LiveEventType;
  eventId: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

const globalForBus = globalThis as unknown as {
  hackopsBus: EventEmitter | undefined;
};

const bus = globalForBus.hackopsBus ?? new EventEmitter();
bus.setMaxListeners(100);
if (process.env.NODE_ENV !== "production") {
  globalForBus.hackopsBus = bus;
}

export function emitLiveEvent(payload: Omit<LiveEventPayload, "timestamp">) {
  bus.emit("live", {
    ...payload,
    timestamp: new Date().toISOString(),
  } satisfies LiveEventPayload);
}

export function subscribeLiveEvents(listener: (event: LiveEventPayload) => void) {
  bus.on("live", listener);
  return () => {
    bus.off("live", listener);
  };
}
