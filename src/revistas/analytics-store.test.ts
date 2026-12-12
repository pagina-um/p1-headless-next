jest.mock("server-only",()=>({}),{virtual:true});
import { recordOpening, readStatistics, statsKey, INCREMENT_SCRIPT } from "./analytics-store";
const original=global.fetch;
const mock=jest.fn();
const oldUrl=process.env.KV_REST_API_URL,oldToken=process.env.KV_REST_API_TOKEN;
beforeEach(()=>{mock.mockReset();global.fetch=mock;process.env.KV_REST_API_URL="https://redis.example";process.env.KV_REST_API_TOKEN="test-token";});
afterAll(()=>{global.fetch=original;if(oldUrl===undefined)delete process.env.KV_REST_API_URL;else process.env.KV_REST_API_URL=oldUrl;if(oldToken===undefined)delete process.env.KV_REST_API_TOKEN;else process.env.KV_REST_API_TOKEN=oldToken;});
test("uses one atomic command and does not transmit identifiers",async()=>{
  mock.mockResolvedValue(Response.json({result:1}));
  const at=new Date("2026-12-12T12:00:00Z");
  await recordOpening(1,"homepage","telemovel",at);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual(["EVAL",INCREMENT_SCRIPT,1,statsKey(1),String(at.getTime()),"2026-12-12","homepage","telemovel"]);
});
test("loads snapshots in a batch and preserves zero for missing hashes",async()=>{
  mock.mockResolvedValue(Response.json([{result:[]},{result:["total","1","first","1000","last","1000","day:2026-12-12","1","source:homepage","1","device:telemovel","1"]}]));
  const rows=await readStatistics([1,2]);expect(rows.map(r=>r.total)).toEqual([0,1]);
  expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual([["HGETALL",statsKey(1)],["HGETALL",statsKey(2)]]);
});
test("read failures are not reported as zero",async()=>{
  mock.mockResolvedValue(Response.json([{error:"unavailable"}]));
  await expect(readStatistics([1])).rejects.toThrow();
});
