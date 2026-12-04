import Image from "next/image";
import { ChevronDown } from "lucide-react";
import {
  caderno,
  categories,
  members,
  number,
  partyName,
  type Member,
} from "./edition";

const pointsFormat = new Intl.NumberFormat("pt-PT", {
  maximumFractionDigits: 2,
});
const columnHeading =
  "py-2 text-[11px] font-medium uppercase tracking-wide text-stone-600";

function Deputy({ member }: { member: Member }) {
  return (
    <details className="group min-w-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm py-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-3 [&::-webkit-details-marker]:hidden">
        <Image
          src={`/infografias/idp-dezembro-2026/retratos/${member.id}.webp`}
          alt=""
          width={36}
          height={44}
          unoptimized
          className="h-10 w-8 shrink-0 rounded-sm object-cover sm:h-11 sm:w-9"
        />
        <span className="min-w-0">
          <span className="block font-semibold leading-tight">
            {member.name}
          </span>
          <span className="block pt-1 text-xs font-normal text-stone-600">
            {partyName(member.party)} · {member.district}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          size={14}
          className="ml-auto shrink-0 text-stone-500 group-open:rotate-180 print:hidden"
        />
        <span className="sr-only"> — parcelas do IDP</span>
      </summary>
      <div className="pb-3 pt-2 text-left text-xs font-normal leading-snug sm:pl-12">
        <dl className="space-y-1">
          {categories.map(({ key, label, max }) => (
            <div
              key={key}
              className="flex items-baseline justify-between gap-2"
            >
              <dt>{label}</dt>
              <dd className="shrink-0 tabular-nums">
                {pointsFormat.format(member.points[key])} / {max}
              </dd>
            </div>
          ))}
        </dl>
        <a
          className="mt-3 inline-block"
          href={`${caderno}#deputado/${member.id}/idp`}
        >
          Ficha de {member.name}
        </a>
      </div>
    </details>
  );
}

export function DeputyTable({
  title,
  groups,
}: {
  title: string;
  groups: { title?: string; ids: number[] }[];
}) {
  return (
    <table className="w-full table-fixed border-collapse text-sm sm:text-base">
      <caption className="sr-only">
        {title}. Posição nacional e pontuação final em 100. Seleccione um
        deputado para consultar as seis parcelas.
      </caption>
      <thead>
        <tr className="border-b border-stone-400">
          <th scope="col" className={`${columnHeading} w-12 text-left sm:w-20`}>
            Lugar
          </th>
          <th scope="col" className={`${columnHeading} text-left`}>
            Deputado
          </th>
          <th
            scope="col"
            className={`${columnHeading} w-16 text-right sm:w-24`}
          >
            IDP / 100
          </th>
        </tr>
      </thead>
      {groups.map((group) => (
        <tbody key={group.title ?? "ranking"}>
          {group.title && (
            <tr>
              <th
                colSpan={3}
                scope="rowgroup"
                className="border-b border-gray-200 pb-2 pt-5 text-left font-serif text-base font-bold"
              >
                {group.title}
              </th>
            </tr>
          )}
          {group.ids.map((id) => {
            const member = members.get(id)!;
            return (
              <tr key={id} className="border-b border-gray-200 align-top">
                <td className="py-3 text-stone-600 tabular-nums">
                  {member.rank}.º
                </td>
                <th scope="row" className="py-1 pr-1 sm:pr-3">
                  <Deputy member={member} />
                </th>
                <td className="py-2 text-right">
                  <strong className="text-base tabular-nums sm:text-lg">
                    {number.format(member.score)}
                  </strong>
                  <span
                    aria-hidden="true"
                    className="ml-auto mt-1 block h-1 w-12 bg-gray-200 sm:w-20"
                  >
                    <span
                      className="block h-full bg-stone-600"
                      style={{ width: `${member.score}%` }}
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}
