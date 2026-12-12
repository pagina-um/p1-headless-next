import {shouldCount,source,device,lisbonDay,decodeStats,dailySeries,calendarCount} from "./analytics-core";
const browser="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const req=(h:Record<string,string>={},url="https://paginaum.pt/revistas/001/ler?origem=homepage",method="GET")=>new Request(url,{method,headers:{"user-agent":browser,...h}});
test("counts only eligible production navigations",()=>{
  expect(shouldCount(req(),"production")).toBe(true);
  expect(shouldCount(req(),"preview")).toBe(false);
  expect(shouldCount(req({},undefined,"HEAD"),"production")).toBe(false);
  expect(shouldCount(req({"sec-purpose":"prefetch"}),"production")).toBe(false);
  expect(shouldCount(req({"user-agent":"Googlebot/2.1"}),"production")).toBe(false);
  expect(shouldCount(req({"sec-fetch-mode":"cors"}),"production")).toBe(false);
  expect(shouldCount(req({},"https://preview.example/revistas/001/ler"),"production")).toBe(false);
  expect(shouldCount(req({"range":"bytes=0-100"}),"production")).toBe(false);
});
test("classifies only coarse categories",()=>{
  expect(source(req())).toBe("homepage");
  expect(source(req({referer:"https://paginaum.pt/revistas"}))).toBe("arquivo");
  expect(source(req({referer:"https://m.facebook.com/example"}))).toBe("social");
  expect(source(req({referer:"https://google.pt/search?q=x"}))).toBe("pesquisa");
  expect(source(req({referer:"https://facebook.com.attacker.invalid/a"}))).toBe("externo");
  expect(device(req().headers)).toBe("telemovel");
  expect(device(new Headers({"user-agent":"Mozilla iPad"}))).toBe("tablet");
  expect(device(new Headers({"user-agent":"Mozilla Windows NT"}))).toBe("computador");
});
test("Lisbon calendar honours summer time",()=>{
  expect(lisbonDay(new Date("2026-07-01T23:15:00Z"))).toBe("2026-07-02");
  expect(lisbonDay(new Date("2026-12-01T23:15:00Z"))).toBe("2026-12-01");
});
test("consistent snapshots and calendar aggregation",()=>{
  const a=decodeStats(1,{total:2,first:1000,last:2000,"day:2026-12-12":2,"source:homepage":2,"device:telemovel":2,"window:24h":2});
  const b=decodeStats(2,[]);
  expect(b.total).toBe(0);
  expect(calendarCount([a,b],"2026-12")).toBe(2);
  expect(dailySeries([a,b],"2026-12-13",2)).toEqual([{day:"2026-12-12",count:2},{day:"2026-12-13",count:0}]);
  expect(()=>decodeStats(1,{total:5})).toThrow();
});

test("messaging-app webviews are readers, bare link-preview agents are not",()=>{
  expect(shouldCount(req({"user-agent":browser+" WhatsApp/2.26.1"}),"production")).toBe(true);
  expect(shouldCount(req({"user-agent":browser+" Telegram/12.0"}),"production")).toBe(true);
  expect(shouldCount(req({"user-agent":"WhatsApp/2.26.1"}),"production")).toBe(false);
  expect(shouldCount(req({"user-agent":"TelegramBot (like TwitterBot)"}),"production")).toBe(false);
});
