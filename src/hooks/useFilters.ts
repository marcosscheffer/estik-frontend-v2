import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Guarda filtros e página na URL (?page=2&status=OPEN), assim
 * dá para recarregar, voltar e compartilhar o link sem perder a busca.
 */
export function useFilters<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams();

  const filters = Object.fromEntries(
    Object.keys(defaults).map((k) => [k, params.get(k) ?? defaults[k]]),
  ) as T;
  const page = Number(params.get("page") ?? 0);

  const setFilter = useCallback(
    (key: keyof T, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(String(key), value);
          else next.delete(String(key));
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Troca vários filtros numa navegação só. Chamar setFilter duas vezes seguidas
  // no mesmo evento não funciona: as duas leem o mesmo "prev" e a segunda apaga a primeira.
  const setFilters = useCallback(
    (values: Partial<Record<keyof T, string>>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(values) as [string, string | undefined][]) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setPage = useCallback(
    (p: number) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (p > 0) next.set("page", String(p));
        else next.delete("page");
        return next;
      }),
    [setParams],
  );

  const reset = useCallback(() => setParams({}, { replace: true }), [setParams]);

  return { filters, page, setFilter, setFilters, setPage, reset };
}
