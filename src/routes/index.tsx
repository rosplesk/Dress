import { createFileRoute } from "@tanstack/react-router";
import { ManegeApp } from "@/components/manege-app";
import { MOVEMENTS } from "@/data/movements";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => {
    const e = typeof search.e === "string" && MOVEMENTS.some((item) => item.id === search.e) ? search.e : undefined;
    const d = search.d === "right" ? "right" : search.d === "left" ? "left" : undefined;
    return { e, d };
  },
  component: ManegeApp,
});
