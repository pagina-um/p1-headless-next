import Link from "next/link";
import Image from "next/image";
import { InstitutionalPortrait } from "./InstitutionalPortrait.client";
import { BASE, PROTOTYPE } from "../_lib/archive";
import type { Person, Portrait as PortraitData, Source } from "../_lib/types";

export const control =
  "min-w-0 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
export function SourceLink({ source }: { source: Source }) {
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-words text-primary underline underline-offset-4"
    >
      {source.label}
    </a>
  );
}
export function ContextNote() {
  return (
    <p className="max-w-3xl text-sm text-stone-600">
      Uma acusação não é prova de culpa. As contagens descrevem os casos
      catalogados, com cobertura parcial, e incluem decisões sem trânsito em
      julgado confirmado. O resultado de cada pessoa consta da respectiva ficha.
    </p>
  );
}
export function Downloads({ query = "" }: { query?: string }) {
  const suffix = query ? `&${query}` : "";
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      <Link
        prefetch={false}
        download
        href={`${BASE}/dados?formato=json${suffix}`}
        className="text-primary underline underline-offset-4"
      >
        Descarregar JSON
      </Link>
      <Link
        prefetch={false}
        download
        href={`${BASE}/dados?formato=csv${suffix}`}
        className="text-primary underline underline-offset-4"
      >
        Descarregar CSV
      </Link>
    </div>
  );
}
export function PortraitCredit({ portrait }: { portrait: PortraitData }) {
  if (!portrait.governmentPortalCredit) return <>{portrait.credit}</>;
  return (
    <a
      href="https://www.historico.portugal.gov.pt/"
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline"
    >
      <Image
        src="/projectos/casos-de-politica/logotipos/portal-historico-governo.jpg"
        alt="Portal Histórico do Governo"
        width={148}
        height={32}
        className="block h-auto max-w-full"
        unoptimized
      />
      {portrait.credit}
    </a>
  );
}
function PortraitSources({ source }: { source: NonNullable<Person["portraitSource"]> }) {
  return (
    <>
      <SourceLink source={source} />
      {source.additionalSource && (
        <span className="block"><SourceLink source={source.additionalSource} /></span>
      )}
    </>
  );
}

export function PortraitAttribution({ person }: { person: Person }) {
  const photo = person.portrait;
  if (photo) {
    return (
      <div className="text-xs text-stone-500">
        {photo.caption && <span className="block">{photo.caption}</span>}
        Foto: <PortraitCredit portrait={photo} /> · créditos e licença na ficha
      </div>
    );
  }
  return person.portraitSource ? (
    <div className="mt-1 text-xs">
      <PortraitSources source={person.portraitSource} />
    </div>
  ) : null;
}

export function Portrait({
  person,
  compact = false,
}: {
  person: Person;
  compact?: boolean;
}) {
  const p = person.portrait;
  return (
    <figure className={compact ? "w-20 shrink-0" : "w-40 shrink-0"}>
      {p ? (
        <Image
          src={p.src}
          alt={p.caption || `Retrato de ${person.name}`}
          width={160}
          height={192}
          className={`aspect-[5/6] w-full rounded-md ${p.license.includes("BY-ND") ? "object-contain" : "object-cover"}`}
          style={{ objectPosition: `50% ${p.position}%` }}
          unoptimized
        />
      ) : (
        <div
          className="relative flex aspect-[5/6] items-center justify-center overflow-hidden rounded-md bg-gray-100 font-serif text-3xl text-stone-500"
        >
          <span aria-hidden="true">
            {person.name
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)
              .join("")}
          </span>
          {person.portraitSource?.imageUrl && (
            <InstitutionalPortrait
              localSrc={person.portraitSource.localSrc}
              src={person.portraitSource.imageUrl}
              archiveSrc={person.portraitSource.archiveImageUrl}
              name={person.name}
            />
          )}
        </div>
      )}
      {!compact && (
        <figcaption className="mt-2 text-xs text-stone-600">
          {p ? (
            <>
              {p.caption && <span className="block">{p.caption}</span>}
              <PortraitCredit portrait={p} /> ·{" "}
              {p.licenseUrl ? (
                <a
                  href={p.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {p.license}
                </a>
              ) : (
                p.license
              )}
              {p.source && (
                <>
                  {" "}
                  · <SourceLink source={p.source} />
                </>
              )}
            </>
          ) : person.portraitSource ? (
            <PortraitSources source={person.portraitSource} />
          ) : (
            "Fotografia por acrescentar"
          )}
          <br />
          <a
            className="text-primary underline"
            href={`${PROTOTYPE}/#fotografias?person=${encodeURIComponent(person.id)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Sugerir fotografia
          </a>
        </figcaption>
      )}
    </figure>
  );
}
