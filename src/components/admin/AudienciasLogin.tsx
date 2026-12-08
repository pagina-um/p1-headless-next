"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AudienciasLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/audiencias/entrar/autenticar", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ username, password }),
      });
      if (!response.headers.get("content-type")?.includes("application/json")) {
        throw new Error("Invalid authentication response");
      }
      const result = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || result.ok !== true) {
        setError(
          typeof result.message === "string" && result.message
            ? result.message
            : response.status === 429
              ? "Foram efectuadas várias tentativas. Aguarda alguns minutos antes de tentar novamente."
              : response.status === 401
                ? "O utilizador ou a palavra-passe não estão correctos. Confere os dados e tenta novamente."
                : "Não foi possível iniciar a sessão. Tenta novamente dentro de instantes."
        );
        setLoading(false);
        return;
      }
      setPassword("");
      window.location.replace("/audiencias");
    } catch {
      setError(
        "Não foi possível ligar ao serviço de autenticação. Confere a ligação e volta a tentar."
      );
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-md px-4 py-10 text-stone-900 sm:px-6 sm:py-16">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-600 hover:text-primary"
      >
        PÁGINA UM
      </Link>
      <div className="mt-8 border-t-2 border-stone-900 pt-6">
        <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-stone-500">
          <LockKeyhole className="h-3.5 w-3.5" />
          Acesso privado
        </p>
        <h1 className="mt-3 font-serif text-4xl font-bold">Audiências</h1>
        <p className="mt-4 text-sm leading-relaxed text-stone-600">
          Entra com o acesso de administração do PÁGINA UM para consultar o
          tráfego do jornal.
        </p>
      </div>

      <form
        method="post"
        action="/audiencias/entrar/autenticar"
        onSubmit={signIn}
        aria-busy={loading}
        className="mt-7 rounded-md border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <label className="block" htmlFor="audiencias-username">
          <span className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-stone-500">
            Utilizador
          </span>
        </label>
        <Input
          id="audiencias-username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={loading}
          aria-describedby={error ? "audiencias-login-error" : undefined}
          className="min-w-0 border-gray-300"
        />
        <label className="mt-5 block" htmlFor="audiencias-password">
          <span className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-stone-500">
            Palavra-passe
          </span>
        </label>
        <Input
          id="audiencias-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={loading}
          aria-describedby={error ? "audiencias-login-error" : undefined}
          className="min-w-0 border-gray-300"
        />
        {error && (
          <p
            id="audiencias-login-error"
            role="alert"
            className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-primary-dark"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </p>
        )}
        <Button
          type="submit"
          disabled={loading}
          className="mt-6 w-full bg-primary text-white hover:bg-primary-dark"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
          {loading ? "A iniciar sessão…" : "Entrar no painel"}
        </Button>
        <p className="mt-4 text-xs leading-relaxed text-stone-500">
          A sessão termina ao fim de oito horas. Usa o botão Sair quando
          terminares a consulta.
        </p>
      </form>

      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Voltar ao jornal
      </Link>
    </div>
  );
}
