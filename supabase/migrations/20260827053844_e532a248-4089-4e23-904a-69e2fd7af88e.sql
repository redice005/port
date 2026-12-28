
CREATE TYPE public.app_role AS ENUM ('admin','staff','customer');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  country text DEFAULT 'Kenya',
  currency text NOT NULL DEFAULT 'KES',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile" ON public.profiles FOR ALL TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
GRANT INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.email)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  brand text NOT NULL,
  category text NOT NULL,
  subcategory text NOT NULL DEFAULT 'Smartphones',
  source_country text NOT NULL,
  country_code text NOT NULL,
  price_usd numeric NOT NULL,
  discount_percent int NOT NULL DEFAULT 0,
  stock int NOT NULL DEFAULT 0,
  images text[] NOT NULL DEFAULT '{}',
  description text NOT NULL DEFAULT '',
  delivery_days int NOT NULL DEFAULT 6,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read products" ON public.products FOR SELECT USING (true);
CREATE POLICY "staff manage products" ON public.products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity int NOT NULL DEFAULT 1,
  unit_price_usd numeric NOT NULL,
  total_usd numeric NOT NULL,
  deposit_usd numeric NOT NULL,
  balance_usd numeric NOT NULL,
  currency text NOT NULL DEFAULT 'KES',
  status text NOT NULL DEFAULT 'Booked',
  delivery_days int NOT NULL DEFAULT 6,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own orders read" ON public.orders FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));
CREATE POLICY "own orders insert" ON public.orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own orders update" ON public.orders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT 'Customer',
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read reviews" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "own reviews write" ON public.reviews FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

INSERT INTO public.products (name, brand, category, subcategory, source_country, country_code, price_usd, discount_percent, stock, images, description, delivery_days) VALUES
('iPhone 16 Pro Max 256GB','Apple','Electronics','Smartphones','United States','us',1199,5,14,ARRAY['/products/phone-flagship.jpg'],'Titanium flagship with A18 Pro chip, 6.9" Super Retina XDR display and a 48MP Fusion camera system. Factory unlocked, works with Safaricom, Airtel and Telkom.',6),
('Samsung Galaxy S25 Ultra 512GB','Samsung','Electronics','Smartphones','South Korea','kr',1299,8,9,ARRAY['/products/phone-android.jpg'],'200MP quad camera, Snapdragon 8 Elite, built-in S Pen and a 6.9" QHD+ 120Hz AMOLED panel. Dual SIM, unlocked.',6),
('Xiaomi Redmi Note 14 Pro 256GB','Xiaomi','Electronics','Smartphones','China','cn',289,10,40,ARRAY['/products/phone-budget.jpg'],'Great value daily driver: 120Hz AMOLED, 5110mAh battery, 45W fast charge and a 200MP main camera.',5),
('Google Pixel 9 Pro 256GB','Google','Electronics','Smartphones','United States','us',999,0,11,ARRAY['/products/phone-android.jpg'],'Tensor G4 with the best computational photography on Android, 7 years of OS updates and a bright 6.3" Actua display.',7),
('MacBook Air M4 13" 16GB/512GB','Apple','Electronics','Laptops','United States','us',1299,4,7,ARRAY['/products/laptop-slim.jpg'],'Fanless M4 laptop with up to 18 hours of battery, Liquid Retina display and 16GB unified memory. Ideal for students and professionals.',7),
('Lenovo ThinkPad E14 Gen 6 i7','Lenovo','Electronics','Laptops','China','cn',849,7,18,ARRAY['/products/laptop-work.jpg'],'Business workhorse with Intel Core Ultra 7, 16GB RAM, 512GB SSD and the legendary ThinkPad keyboard.',6),
('LG OLED evo C4 55" 4K TV','LG','Electronics','TVs','South Korea','kr',1099,12,5,ARRAY['/products/tv-oled.jpg'],'Self-lit OLED evo panel, 144Hz gaming, Dolby Vision and webOS. Ships with a Kenya-compatible power setup.',8),
('Sony WH-1000XM5 Headphones','Sony','Electronics','Audio','Japan','jp',329,10,26,ARRAY['/products/headphones.jpg'],'Industry-leading noise cancelling, 30-hour battery and crystal clear hands-free calling.',5),
('Honda CB500X Adventure 2025','Honda','Motorbikes','Adventure','Japan','jp',7290,3,4,ARRAY['/products/bike-adventure.jpg'],'471cc parallel twin adventure tourer with ABS, long-travel suspension and comfortable upright riding for Kenyan highways and murram roads.',8),
('Yamaha YZF-R3 2025','Yamaha','Motorbikes','Sport','Japan','jp',5799,0,3,ARRAY['/products/bike-sport.jpg'],'321cc twin-cylinder sportbike, 42hp, assist & slipper clutch and full LED lighting. A light, fast and forgiving sport machine.',8),
('Bajaj Boxer 150X','Bajaj','Motorbikes','Commuter','India','in',1290,5,32,ARRAY['/products/bike-commuter.jpg'],'The boda-boda favourite: 150cc, tough rear suspension, high ground clearance and superb fuel economy for daily hire work.',7),
('TVS HLX 150 Heavy Duty','TVS','Motorbikes','Commuter','India','in',1190,8,25,ARRAY['/products/bike-commuter.jpg'],'Built for load carrying with a reinforced frame, 150cc engine and low running costs. Popular with rural transporters.',7),
('Royal Enfield Hunter 350','Royal Enfield','Motorbikes','Cruiser','India','in',2490,0,6,ARRAY['/products/bike-cruiser.jpg'],'349cc retro roadster with modern brakes, easy handling and unmistakable thump. Great city cruiser.',8),
('BMW G 310 GS 2025','BMW','Motorbikes','Adventure','Germany','de',6190,6,2,ARRAY['/products/bike-adventure.jpg'],'313cc single-cylinder adventure bike with ABS, 19" front wheel and premium German build quality.',8),
('CFMOTO 450MT','CFMOTO','Motorbikes','Adventure','China','cn',5290,10,5,ARRAY['/products/bike-sport.jpg'],'449cc twin adventure bike with spoked tubeless wheels, TFT dash and cruise control at an accessible price.',7),
('Dell XPS 14 Ultra 7','Dell','Electronics','Laptops','United States','us',1499,9,4,ARRAY['/products/laptop-slim.jpg'],'Premium 14" OLED creator laptop with Intel Core Ultra 7, 32GB RAM and RTX graphics.',7);
