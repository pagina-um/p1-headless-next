"use client";
import { useState } from "react";

interface Props {
  name: string;
  label: string;
  options: (string | { value: string; label: string })[];
  selected: string[];
  searchable?: boolean;
}

export function Facet({ name, label, options, selected, searchable }: Props) {
  const [picked, setPicked] = useState(selected);
  const [query, setQuery] = useState("");
  const fold = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-PT");
  const choices = options.map((v) =>
    typeof v === "string" ? { value: v, label: v } : v
  );
  const labels = new Map(choices.map((v) => [v.value, v.label]));
  const term = fold(query.trim());
  const empty = !choices.some((v) => fold(v.label).includes(term));
  return (
    <details className="min-w-0 self-start rounded-md border border-gray-300 bg-white p-3">
      <summary className="cursor-pointer break-words font-semibold">
        {label}{" "}
        <span className="font-normal text-stone-600">
          ·{" "}
          {picked.length === 0
            ? "Todas as opções"
            : picked.length === 1
              ? (labels.get(picked[0]) ?? picked[0])
              : picked.length + " opções"}
        </span>
      </summary>
      {searchable && (
        <label className="mt-3 block">
          Filtrar a lista
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2"
          />
        </label>
      )}
      <fieldset className="mt-2 max-h-56 overflow-y-auto">
        <legend className="sr-only">{label}</legend>
        {choices.map(({ value, label: optionLabel }) => (
          <label
            key={value}
            className={
              fold(optionLabel).includes(term)
                ? "flex cursor-pointer items-start gap-2 py-1.5"
                : "hidden"
            }
          >
            <input
              type="checkbox"
              className="mt-1"
              name={name}
              value={value}
              checked={picked.includes(value)}
              onChange={(e) =>
                setPicked(
                  e.target.checked
                    ? [...picked, value]
                    : picked.filter((v) => v !== value)
                )
              }
            />
            {optionLabel}
          </label>
        ))}
        {empty && <span>Nenhum resultado.</span>}
      </fieldset>
      <button
        type="button"
        className="mt-2 text-sm text-primary-dark underline disabled:text-stone-500"
        disabled={!picked.length}
        onClick={() => setPicked([])}
      >
        Limpar selecção
      </button>
    </details>
  );
}
