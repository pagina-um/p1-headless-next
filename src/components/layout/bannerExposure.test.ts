import { reportProjectClick } from "./bannerExposure";

it("sends a single plain request per click, without presentation data", () => {
  const original = global.fetch;
  const send = jest.fn().mockResolvedValue({});
  try {
    global.fetch = send;
    reportProjectClick("corpus");
    expect(send.mock.calls).toEqual([[
      "/datapolis/barra/clique?projecto=corpus",
      { method: "POST", credentials: "omit", referrerPolicy: "origin", keepalive: true },
    ]]);
    reportProjectClick("corpus");
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    global.fetch = original;
  }
});
