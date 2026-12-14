import { lookup } from "./motor";
import { catalog } from "../../admin/datapolis/catalogo";
import { records } from "./fontes";
jest.mock("./fontes", () => ({
  slugs: Object.keys(
    jest.requireActual("../../admin/datapolis/catalogo").catalog
  ),
  records: jest.fn(async (slug: string) => ({
    raw:
      slug === "pareceres-cada"
        ? "Consulta de documentos\nAgricultura e Pescas\nViolência doméstica\nProdução biológica"
        : "Outros temas",
    partial: slug === "atlas-do-futebol",
  })),
}));
test("searches inside every Central project, once per edition", async () => {
  const result = await lookup("AGRICULTURA");
  expect(result.hits).toEqual({ "pareceres-cada": "Agricultura e Pescas" });
  expect(result.unavailable).toEqual(["atlas-do-futebol"]);
  expect(records).toHaveBeenCalledTimes(Object.keys(catalog).length);
  expect((await lookup("violencia domestica")).hits).toEqual({
    "pareceres-cada": "Violência doméstica",
  });
  expect((await lookup("agricultura biológica")).hits).toEqual({});
  expect((await lookup("agricultura e pescas")).hits).toEqual(result.hits);
  expect(records).toHaveBeenCalledTimes(Object.keys(catalog).length);
});
