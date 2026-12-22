jest.mock("server-only", () => ({}), {virtual:true});
jest.mock("@/services/config",()=>({ADMIN_USERNAME:"editor",ADMIN_PASSWORD:"test-password",ADMIN_CULTURA_USERNAME:"culture",ADMIN_CULTURA_PASSWORD:"test-culture"}));
jest.mock("@/revistas/store",()=>({listRevistas:jest.fn()}));
jest.mock("@/revistas/analytics-store",()=>({readStatistics:jest.fn()}));
import { GET as cultureGET } from "@/app/admin-cultura/estatisticas/csv/route";
import {GET} from "./route";
import {listRevistas} from "@/revistas/store";
import {readStatistics} from "@/revistas/analytics-store";
import {decodeStats} from "@/revistas/analytics-core";
const base="https://paginaum.pt/admin/revistas/estatisticas/csv";
const request=(auth=false,query="")=>new Request(base+query,{headers:auth?{authorization:"Basic "+Buffer.from("editor:test-password").toString("base64")}:{}});
beforeEach(()=>{jest.resetAllMocks();(listRevistas as jest.Mock).mockResolvedValue([{number:1,from:"2026-12-05",to:"2026-12-11"}]);(readStatistics as jest.Mock).mockResolvedValue([decodeStats(1,[])]);});
test("anonymous users cannot read data",async()=>{
  const r=await GET(request());expect(r.status).toBe(401);expect(r.headers.get("cache-control")).toContain("no-store");expect(listRevistas).not.toHaveBeenCalled();
});
test("authenticated CSV has explicit metric and private cache",async()=>{
  const r=await GET(request(true,"?edicao=1"));expect(r.status).toBe(200);expect(r.headers.get("content-type")).toContain("text/csv");expect(r.headers.get("cache-control")).toContain("no-store");
  expect(await r.text()).toContain('"total";"todos";"0"');expect(readStatistics).toHaveBeenCalledWith([1],"semanal");
});
test("does not export fictitious zeros on failure",async()=>{
  (readStatistics as jest.Mock).mockRejectedValue(Error("offline"));expect((await GET(request(true))).status).toBe(503);
});

test("Cultura uses its own credentials, catalogue and counters", async () => {
  expect((await cultureGET(request(true))).status).toBe(401);
  expect(listRevistas).not.toHaveBeenCalled();
  const cultureRequest = new Request("https://paginaum.pt/admin-cultura/estatisticas/csv", {
    headers:{authorization:"Basic "+Buffer.from("culture:test-culture").toString("base64")}
  });
  const result = await cultureGET(cultureRequest);
  expect(result.status).toBe(200);
  expect(listRevistas).toHaveBeenCalledWith(true,true);
  expect(readStatistics).toHaveBeenCalledWith([1],"cultura");
  expect(result.headers.get("content-disposition")).toContain("audiencias-cultura-");
  expect((await GET(cultureRequest)).status).toBe(401);
});
