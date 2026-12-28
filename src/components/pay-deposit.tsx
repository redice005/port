import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkDepositStatus, payDeposit } from "@/lib/orders.functions";

export function PayDeposit({ orderId, defaultPhone, status }: { orderId: string; defaultPhone?: string | undefined; status?: string | undefined }) {
  const [phone, setPhone] = useState(defaultPhone ?? "");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(status === "pending");
  const pay = useServerFn(payDeposit);
  const check = useServerFn(checkDepositStatus);
  const qc = useQueryClient();

  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const t = setInterval(async () => {
      tries++;
      try {
        const s = await check({ data: { id: orderId } });
        if (s === "paid") {
          toast.success("Deposit received — thank you!");
          setWaiting(false);
          qc.invalidateQueries();
        } else if (s === "failed") {
          toast.error("Payment was not completed. You can try again.");
          setWaiting(false);
          qc.invalidateQueries();
        }
      } catch {
        /* keep waiting */
      }
      if (tries > 30) setWaiting(false);
    }, 5000);
    return () => clearInterval(t);
  }, [waiting, orderId, check, qc]);

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await pay({ data: { id: orderId, phone } });
          toast.success(`Check your phone and enter your M-Pesa PIN to pay KSh ${r.amount.toLocaleString()}`);
          setWaiting(true);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Could not start payment");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="07XX XXX XXX"
        className="h-9 w-40"
        required
      />
      <Button type="submit" size="sm" className="rounded-full" disabled={busy || waiting}>
        {waiting ? "Waiting for M-Pesa…" : busy ? "Sending…" : "Pay 40% deposit via M-Pesa"}
      </Button>
    </form>
  );
}
