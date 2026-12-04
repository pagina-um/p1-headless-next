import { edition, number, partyName, type Party } from "./edition";

// Each mark uses the same 0–100 scale. The table also gives its exact value.
function Range({ min, mean, max }: { min: number; mean: number; max: number }) {
  return (
    <span aria-hidden="true" className="relative mx-3 block h-px bg-gray-200">
      <span
        className="absolute h-px bg-stone-700"
        style={{ left: `${min}%`, width: `${max - min}%` }}
      />
      {[min, max].map((value) => (
        <span
          key={value}
          className="absolute top-1/2 h-2 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-stone-700"
          style={{ left: `${value}%` }}
        />
      ))}
      <span
        className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-primary-dark"
        style={{ left: `${mean}%` }}
      />
    </span>
  );
}

export function PartyComparison() {
  return (
    <table className="w-full border-collapse text-left text-sm sm:text-base">
      <caption className="sr-only">
        Intervalo e média do IDP nas três maiores bancadas, numa escala de 0 a
        100.
      </caption>
      <thead className="border-b border-stone-400 text-xs text-stone-600">
        <tr>
          <th scope="col" className="py-2">
            Bancada
          </th>
          <th scope="col" className="hidden text-center sm:table-cell">
            Intervalo · 0–100
          </th>
          <th scope="col" className="text-right">
            Mínimo
          </th>
          <th scope="col" className="text-right">
            Média
          </th>
          <th scope="col" className="text-right">
            Máximo
          </th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(edition.parties) as Party[]).map((party) => {
          const stats = edition.parties[party];
          return (
            <tr key={party} className="border-b border-gray-200">
              <th scope="row" className="py-3">
                <span className="block">{partyName(party)}</span>
                <span className="block text-xs font-normal text-stone-600">
                  {stats.seats} deputados
                </span>
              </th>
              <td className="hidden w-1/3 sm:table-cell">
                <Range {...stats} />
              </td>
              <td className="text-right tabular-nums">
                {number.format(stats.min)}
              </td>
              <td className="text-right font-bold tabular-nums">
                {number.format(stats.mean)}
              </td>
              <td className="text-right tabular-nums">
                {number.format(stats.max)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
