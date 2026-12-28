import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { applyTransaction, getTransaction } from "@/lib/palpluss.server";

const Body = z.object({ transaction: z.object({ id: z.string().min(1).max(100) }) });

export const Route = createFileRoute("/api/public/palpluss-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const parsed = Body.safeParse(await request.json());
          if (!parsed.success) return new Response("ok");
          // PalPluss callbacks are unsigned: re-fetch the transaction from the API to verify it.
          const tx = await getTransaction(parsed.data.transaction.id);
          if (tx) await applyTransaction(tx);
        } catch (e) {
          console.error("palpluss webhook", e);
        }
        return new Response("ok");
      },
    },
  },
});
