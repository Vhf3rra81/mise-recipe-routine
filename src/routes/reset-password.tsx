import { createFileRoute } from "@tanstack/react-router";
import { ResetPassword } from "@/features/mise/reset-password";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Recuperar palavra-passe · Mise" },
    { name: "description", content: "Defina uma nova palavra-passe para a sua conta Mise." },
    { property: "og:title", content: "Recuperar palavra-passe · Mise" },
    { property: "og:description", content: "Recupere o acesso à sua conta Mise." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ResetPassword,
});