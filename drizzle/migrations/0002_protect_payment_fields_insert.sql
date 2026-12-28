CREATE OR REPLACE FUNCTION public.protect_order_payment_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.payment_status := 'unpaid';
      NEW.payment_tx_id := NULL;
      NEW.mpesa_receipt := NULL;
      NEW.deposit_kes := NULL;
      NEW.deposit_paid_at := NULL;
    ELSE
      NEW.payment_status := OLD.payment_status;
      NEW.payment_tx_id := OLD.payment_tx_id;
      NEW.mpesa_receipt := OLD.mpesa_receipt;
      NEW.deposit_kes := OLD.deposit_kes;
      NEW.deposit_paid_at := OLD.deposit_paid_at;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS orders_protect_payment_ins ON public.orders;
CREATE TRIGGER orders_protect_payment_ins BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.protect_order_payment_fields();