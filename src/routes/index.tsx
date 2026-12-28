import { createFileRoute } from "@tanstack/react-router";
import { ManegeApp } from "@/components/manege-app";

export const Route = createFileRoute("/")({ component: ManegeApp });
