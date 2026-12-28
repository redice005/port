ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS payment_tx_id text,
  ADD COLUMN IF NOT EXISTS mpesa_receipt text,
  ADD COLUMN IF NOT EXISTS deposit_kes numeric,
  ADD COLUMN IF NOT EXISTS deposit_paid_at timestamptz;
CREATE INDEX IF NOT EXISTS orders_payment_tx_id_idx ON public.orders(payment_tx_id);