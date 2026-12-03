import Link from "next/link";
import { base, edition } from "../archive";

export function MethodNote() {
  return (
    <aside
      aria-labelledby="nota-titulo"
      className="my-6 border-l-4 border-gray-300 bg-white px-4 py-3"
    >
      <h3 id="nota-titulo">Nota metodológica</h3>
      <p>
        A pesquisa abrange o Natal e a passagem de ano de {edition}. O filtro
        «Ano de celebração» usa a data da assinatura. Incluímos contratos
        assinados em anos anteriores quando os documentos confirmam que abrangem
        esta quadra.
      </p>
      <p>
        O total da pesquisa soma os valores globais dos contratos indexados.
        Quando um contrato abrange outras edições ou eventos, a ficha indica a
        parcela documentada. Nos contratos natalícios sem preço por edição,
        dividimos o montante aplicável pelo número de edições e identificamos o
        resultado como média estimada.{" "}
        <Link href={`${base}/metodo`}>Metodologia e fontes</Link>
      </p>
    </aside>
  );
}
