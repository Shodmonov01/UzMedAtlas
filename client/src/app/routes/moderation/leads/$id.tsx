import { createFileRoute, redirect } from "@tanstack/react-router";

/** The address Telegram messages link to: the list with this request open. */
export const Route = createFileRoute("/moderation/leads/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/moderation/leads", search: { lead: params.id }, replace: true });
  },
});
