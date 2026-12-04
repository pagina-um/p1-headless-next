import { categories, caderno } from "./edition";

function Values({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl>
      {rows.map(({ label, value }) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-3 border-b border-gray-200 py-1.5"
        >
          <dt>{label}</dt>
          <dd className="shrink-0 font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Method() {
  return (
    <div className="space-y-5 text-sm leading-relaxed sm:text-base">
      <div aria-hidden="true" className="flex h-2 gap-0.5">
        <span className="w-[70%] bg-stone-800" />
        <span className="w-[20%] bg-stone-500" />
        <span className="w-[10%] bg-stone-300" />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <div>
          <h4 className="font-serif font-bold">Actividade parlamentar</h4>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-600">
            70 pontos
          </p>
          <Values
            rows={categories
              .slice(0, 4)
              .map(({ label, max }) => ({ label, value: String(max) }))}
          />
          <p className="pt-3">
            Calculam-se os créditos por 100 plenários possíveis. O percentil 90
            de cada rubrica dá a nota máxima. Nas co-autorias, o crédito é
            repartido.
          </p>
        </div>
        <div>
          <h4 className="font-serif font-bold">Plenário</h4>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-600">
            20 pontos
          </p>
          <p>
            A presença, a missão parlamentar e a presença noutro órgão têm o
            mesmo valor.
          </p>
          <p className="pb-1 pt-3 font-semibold">
            Desconto por falta em 100 plenários
          </p>
          <Values
            rows={[
              { label: "Justificada ou sem qualificação", value: "−0,05" },
              { label: "Falta ao quórum de votação", value: "−0,10" },
              { label: "Injustificada", value: "−1,00" },
            ]}
          />
        </div>
        <div>
          <h4 className="font-serif font-bold">Comissões</h4>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-600">
            10 pontos
          </p>
          <p>
            <strong>9,5 pontos.</strong> Presenças e ausências em trabalho
            parlamentar sobre o total de reuniões com registo nominal.
          </p>
          <p className="pt-3">
            <strong>0,5 pontos.</strong> Presenças sobre a soma de presenças e
            faltas registadas em acta.
          </p>
          <p className="pt-3">
            Com 1 a 9 observações, a taxa aproxima-se da mediana. Sem registos,
            usa-se a mediana.
          </p>
        </div>
      </div>
      <dl className="grid gap-3 border-t border-gray-200 pt-4 sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Serviço na Mesa</dt>
          <dd>
            A nota das intervenções pode subir, na proporção do serviço
            prestado, até à mediana dos colegas sem funções na Mesa.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Entrada na classificação</dt>
          <dd>
            Deputados em funções com pelo menos 20 plenários possíveis. Quem
            empata à décima partilha o mesmo lugar.
          </dd>
        </div>
      </dl>
      <a href={`${caderno}#idp/metodologia`}>Consultar a metodologia do IDP</a>
    </div>
  );
}
