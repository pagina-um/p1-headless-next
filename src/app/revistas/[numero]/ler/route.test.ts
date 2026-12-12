jest.mock("@/revistas/store",()=>({getRevista:jest.fn()}));
jest.mock("@/revistas/analytics-store",()=>({recordOpening:jest.fn()}));
import {GET,HEAD} from "./route";
import {getRevista} from "@/revistas/store";
import {recordOpening} from "@/revistas/analytics-store";
const pdf="https://p1-media-uploads.s3-accelerate.amazonaws.com/2026%2F12%2FPagina_UM_Revista_Semanal_001.pdf";
const props={params:Promise.resolve({numero:"001"})};
const request=(headers:Record<string,string>={},method="GET")=>new Request("https://paginaum.pt/revistas/001/ler?origem=homepage",{method,headers:{"user-agent":"Mozilla/5.0 (iPhone) Safari/604.1",...headers}});
const oldEnv=process.env.VERCEL_ENV;
beforeEach(()=>{jest.resetAllMocks();process.env.VERCEL_ENV="production";(getRevista as jest.Mock).mockResolvedValue({number:1,pdfUrl:pdf});});
afterAll(()=>{if(oldEnv===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=oldEnv;});
test("records eligible opening, redirects without caching",async()=>{
  const r=await GET(request(),props);
  expect(r.status).toBe(302);expect(r.headers.get("location")).toBe(pdf);
  expect(r.headers.get("cache-control")).toContain("no-store");
  expect(recordOpening).toHaveBeenCalledWith(1,"homepage","telemovel");
});
test("HEAD, prefetch and preview do not increment",async()=>{
  expect((await HEAD(request({},"HEAD"),props)).status).toBe(302);
  await GET(request({"sec-purpose":"prefetch"}),props);
  process.env.VERCEL_ENV="preview";await GET(request(),props);
  expect(recordOpening).not.toHaveBeenCalled();
});
test("a counter failure never blocks the PDF",async()=>{
  (recordOpening as jest.Mock).mockRejectedValue(Error("offline"));
  const spy=jest.spyOn(console,"error").mockImplementation(()=>{});
  try{expect((await GET(request(),props)).headers.get("location")).toBe(pdf);}finally{spy.mockRestore();}
});
test("rejects unknown editions and invalid destination",async()=>{
  (getRevista as jest.Mock).mockResolvedValueOnce(undefined).mockResolvedValueOnce({number:1,pdfUrl:"https://other.invalid/file.pdf"});
  expect((await GET(request(),props)).status).toBe(404);
  expect((await GET(request(),props)).status).toBe(404);
  expect(recordOpening).not.toHaveBeenCalled();
});
