ALTER TABLE public.reviews ALTER COLUMN user_id DROP NOT NULL;

INSERT INTO public.reviews (product_id, user_id, author_name, rating, comment, created_at)
SELECT p.id, NULL, v.author, v.rating, v.comment, now() - (v.days || ' days')::interval
FROM public.products p
CROSS JOIN LATERAL (
  VALUES
    ('Wanjiku M., Nairobi', 5, 'Arrived in Nairobi in 6 days exactly as promised. Deposit process was smooth and the balance on delivery gave me confidence.', 4),
    ('Brian Otieno, Kisumu', 4, 'Genuine item, well packed. Rider delivered to my door in Kisumu. Only wish tracking updated a bit faster.', 11),
    ('Faith Chebet, Eldoret', 5, 'Cheaper than the shops in town and original. Customer care answered my WhatsApp fast. Will order again.', 19),
    ('Samuel Kimani, Thika', 5, 'Second order with Portlink. Quality is consistent and the 40% deposit makes it easy to plan.', 27)
) AS v(author, rating, comment, days)
WHERE NOT EXISTS (
  SELECT 1 FROM public.reviews r WHERE r.product_id = p.id AND r.author_name = v.author
);

ALTER TABLE public.reviews REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'reviews'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews';
  END IF;
END $$;