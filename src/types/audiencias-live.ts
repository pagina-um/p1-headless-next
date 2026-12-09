export type AudienciasLiveWindow = 5 | 15 | 30 | 60;

/** Counts are pageviews received from Vercel, never concurrent readers. */
export interface AudienciasLiveReport {
  ok: true;
  generatedAt: string;
  collectionStartedAt: string | null;
  lastEventAt: string | null;
  lastReceivedAt: string | null;
  windowMinutes: AudienciasLiveWindow;
  currentMinute: { start: string; pageviews: number };
  windows: Record<AudienciasLiveWindow, number>;
  /** One point per minute, including the incomplete current minute. */
  series: Array<{ minute: string; pageviews: number }>;
  pages: Array<{ path: string; label: string; pageviews: number }>;
  referrers: Array<{ referrer: string; pageviews: number }>;
  status: "waiting" | "live" | "delayed";
}

export interface AudienciasLiveError {
  ok: false;
  code:
    | "NOT_CONFIGURED"
    | "UNAUTHORISED"
    | "INVALID_QUERY"
    | "SOURCE_UNAVAILABLE";
  message: string;
}

export type AudienciasLiveResponse = AudienciasLiveReport | AudienciasLiveError;
