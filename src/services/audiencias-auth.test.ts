import { audienciasAuthStatus, isAudienciasPath } from "./audiencias-auth";

const basic = (value: string) => `Basic ${Buffer.from(value, "utf8").toString("base64")}`;

describe("Private audience authentication", () => {
  test("fails closed when either server credential is absent", () => {
    expect(audienciasAuthStatus(null, "", "password")).toBe("unconfigured");
    expect(audienciasAuthStatus(basic("editor:password"), "editor", "")).toBe("unconfigured");
  });
  test("validates the full username and password, including colons and Unicode", () => {
    expect(audienciasAuthStatus(basic("editor:páss:word"), "editor", "páss:word")).toBe("authorised");
    expect(audienciasAuthStatus(basic("editor:páss:wrong"), "editor", "páss:word")).toBe("unauthorised");
    expect(audienciasAuthStatus(basic("another:páss:word"), "editor", "páss:word")).toBe("unauthorised");
  });
  test.each([null, "Bearer something", "Basic ###", "Basic", "Basic ZWRpdG9y", basic("editor:password:extra")])("rejects a malformed or incorrect credential", (value) => {
    expect(audienciasAuthStatus(value, "editor", "password")).toBe("unauthorised");
  });
  test("protects the page and JSON/export descendants without changing unrelated admin paths", () => {
    expect(isAudienciasPath("/audiencias")).toBe(true);
    expect(isAudienciasPath("/audiencias/dados")).toBe(true);
    expect(isAudienciasPath("/audiencias/exportar")).toBe(true);
    expect(isAudienciasPath("/audiencias-publicas")).toBe(false);
    expect(isAudienciasPath("/admin")).toBe(false);
  });
});
