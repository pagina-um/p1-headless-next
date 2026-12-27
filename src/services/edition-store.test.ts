jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("./edition-db", () => ({ editionDb: jest.fn() }));

import { editionDb } from "./edition-db";
import { acquireLease, discard, increment, saveEntry, saveRevision, entry, fields, sweepExpired } from "./edition-store";
import { save, readDesk } from "@/memoria/store";
import { getTTSMetadata, saveTTSMetadata, getTTSError, setTTSError } from "./tts-cache";
import { randomUUID } from "node:crypto";

const sqlite = (process as unknown as {
  getBuiltinModule: (id: string) => { DatabaseSync: new(path:string) => any }
}).getBuiltinModule("node:sqlite");
const env = process.env;
const original = Object.getOwnPropertyDescriptor(globalThis,"crypto");
let db: any;
beforeEach(() => {
  process.env = { ...env, VERCEL_ENV: "production" };
  Object.defineProperty(globalThis, "crypto", { value: { randomUUID }, configurable: true });
  db = new sqlite.DatabaseSync(":memory:");
  db.exec(`CREATE TABLE p1_store_v1(k TEXT, f TEXT, v TEXT, rev TEXT, previous TEXT,
    baseline TEXT, until_ms INTEGER DEFAULT 0, PRIMARY KEY(k,f));
    CREATE TABLE p1_import_v1(until_ms INTEGER);`);
  (editionDb as jest.Mock).mockReset().mockImplementation(async (...queries:Parameters<typeof editionDb>) =>
    queries.map(q => db.prepare(q.sql).all(...(q.args ?? [])).map((row:object) => Object.values(row)))
  );
});
afterEach(() => {
  db.close();
  process.env = env;
  if (original) Object.defineProperty(globalThis, "crypto", original);
  else Reflect.deleteProperty(globalThis,"crypto");
});

test("Cultura preserves the previous layout and rejects stale revisions", async () => {
  await saveEntry("layout","old");
  const rev = (await entry("layout"))!.revision;
  expect(await saveRevision("layout",rev,"new")).toBeTruthy();
  expect(await saveRevision("layout",rev,"stale")).toBeNull();
  expect((await entry("layout"))?.value).toBe("new");
  expect(db.prepare("SELECT previous FROM p1_store_v1").get().previous).toBe("old");
});
test("Memoria retains draft, archive and published history under competing saves", async () => {
  await saveEntry("memoria:desk:v1",JSON.stringify({
    version:"v1", draft:[], history:[], live:{date:"today",cards:[]}, archive:[],
  }));
  const results=await Promise.all([save("v1",[],true), save("v1",[],true)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await readDesk()).toMatchObject({ draft:[], history:[{ date:"today",cards:[] }], archive:[] });
});
test("video slot counts are independent and an expired rate bucket resets", async () => {
  await saveEntry("clicks","300","a");
  await Promise.all(Array.from({length:10},()=>increment("clicks","a")));
  await increment("clicks","b");
  expect(await fields(["clicks"])).toEqual([[["a","310"],["b","1"]]]);
  expect(await increment("bucket","",1200)).toBe(1);
  expect(await increment("bucket","",1200)).toBe(2);
  db.exec("UPDATE p1_store_v1 SET until_ms=2 WHERE k='bucket'");
  expect(await increment("bucket","",1200)).toBe(1);
});
test("audio metadata, expiry and the exclusive batch lock", async () => {
  const values = { postId:10, blobUrl:"https://example.invalid/a", generatedAt:"now",
    contentHash:"test", durationSeconds:32, chunkCount:2 };
  await saveTTSMetadata(values);
  expect(await getTTSMetadata(10)).toEqual(values);
  expect(await Promise.all([acquireLease("lock",600),acquireLease("lock",600)])).toEqual([true,false]);
  await discard("lock");
  expect(await acquireLease("lock",600)).toBe(true);
  await setTTSError(10,"x".repeat(220));
  expect(await getTTSError(10)).toHaveLength(200);
  db.exec("UPDATE p1_store_v1 SET until_ms=2 WHERE k='tts:error:10'");
  expect(await getTTSError(10)).toBeNull();
  await sweepExpired();
  expect(await getTTSMetadata(10)).toEqual(values);
});
test("preview never writes to the live store",async()=>{
  process.env.VERCEL_ENV="preview";
  await expect(increment("clicks")).rejects.toThrow();
  await expect(saveEntry("x","y")).rejects.toThrow();
  expect(editionDb).not.toHaveBeenCalled();
});
