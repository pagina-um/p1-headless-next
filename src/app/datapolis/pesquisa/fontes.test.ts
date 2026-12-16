import { records } from "./fontes";
const slug = "o-estado-compra",
  version = "a".repeat(64);
const index = {
  n: 1,
  v: 3600,
  version,
  manifest: {
    slug,
    sha256: version,
    validationPassed: true,
    recordCount: 1,
    cents: 3600,
  },
  methods: [{ k: "Consulta prévia" }],
  regions: [{ k: "Braga" }],
  years: [{ k: "2025" }],
  b: [{ name: "Município de Braga", k: "123456789" }],
  s: [{ name: "Fornecedor de teste" }],
  internal: "Dado excluído",
};
afterEach(() => {
  jest.restoreAllMocks();
});
test("indexes only the public purchase dimensions and names", async () => {
  const fetchIndex = jest
    .spyOn(global, "fetch")
    .mockResolvedValue(Response.json(index));
  const data = await records(slug, new AbortController().signal);
  expect(data.partial).toBe(false);
  expect(data.raw).toContain("Consulta prévia");
  expect(data.raw).toContain("Município de Braga");
  expect(data.raw).toContain("Fornecedor de teste");
  expect(data.raw).toContain("Contratos públicos publicados em 2025");
  expect(data.raw).not.toMatch(/123456789|Dado excluído/);
  expect(fetchIndex).toHaveBeenCalledWith(
    "https://o-estado-compra.pav-1969.chatgpt.site/data/index",
    expect.objectContaining({ redirect: "error" })
  );
});
test("a missing or inconsistent edition remains visible as a reading failure", async () => {
  jest
    .spyOn(global, "fetch")
    .mockResolvedValueOnce(Response.json({ ...index, n: 2 }))
    .mockResolvedValueOnce(Response.json({ ...index, regions: [] }));
  for (let i = 0; i < 2; i++)
    expect((await records(slug, new AbortController().signal)).partial).toBe(
      true
    );
});
