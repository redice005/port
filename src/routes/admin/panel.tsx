import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Lock,
  LogOut,
  Package,
  ShieldCheck,
  Users,
  Upload,
  X,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { verifyAdminPassword } from "@/lib/admin-gate.functions";
import {
  deleteProduct,
  getMyRole,
  listAllOrders,
  listAllProducts,
  listTeam,
  removeRole,
  saveProduct,
  setUserRole,
  updateOrderStatus,
} from "@/lib/admin.functions";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/admin/panel")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Staff panel — Portlink Kenya" },
      { name: "description", content: "Internal Portlink Kenya operations panel." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPanel,
});

const GATE_KEY = "portlink-admin-gate";
const STATUSES = [
  "Booked",
  "Processing",
  "Shipped",
  "In Transit",
  "Delivered",
  "Cancelled",
] as const;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-secondary/40">
      <div className="mx-auto max-w-6xl px-4 py-10">{children}</div>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function AdminPanel() {
  const qc = useQueryClient();
  const { user, loading } = useAuth();
  const roleFn = useServerFn(getMyRole);
  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);

  // Restore the "unlocked" flag so a refresh doesn't re-prompt for the access code.
  useEffect(() => {
    setUnlocked(sessionStorage.getItem(GATE_KEY) === "1");
    setChecked(true);
  }, []);

  const { data: role, isLoading: roleLoading } = useQuery({
    queryKey: ["admin", "role", user?.id],
    queryFn: () => roleFn({}),
    enabled: !!user,
  });

  function unlock() {
    sessionStorage.setItem(GATE_KEY, "1");
    setUnlocked(true);
  }

  function lock() {
    sessionStorage.removeItem(GATE_KEY);
    setUnlocked(false);
  }

  async function signOut() {
    sessionStorage.removeItem(GATE_KEY);
    setUnlocked(false);
    await supabase.auth.signOut();
    qc.removeQueries({ queryKey: ["admin"] });
  }

  if (!checked || loading)
    return (
      <Shell>
        <Notice>Loading…</Notice>
      </Shell>
    );

  // 1. Not signed in → full staff login (email + password + access code)
  if (!user)
    return (
      <Shell>
        <StaffLogin onUnlock={unlock} />
      </Shell>
    );

  if (roleLoading)
    return (
      <Shell>
        <Notice>Checking access…</Notice>
      </Shell>
    );

  // 2. Signed in as a customer → offer to switch accounts
  if (!role?.isStaff)
    return (
      <Shell>
        <div className="mx-auto max-w-sm rounded-xl border border-border bg-background p-6 text-center shadow-sm">
          <div className="mx-auto grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Lock className="size-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">Staff access only</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{user.email}</span>{" "}
            (Customer account)
          </p>
          <Button className="mt-5 w-full" onClick={signOut}>
            Switch to staff account
          </Button>
        </div>
      </Shell>
    );

  // 3. Staff account, but the access code hasn't been entered this session
  if (!unlocked)
    return (
      <Shell>
        <StaffLogin existingEmail={user.email ?? ""} onUnlock={unlock} onSwitch={signOut} />
      </Shell>
    );

  // 4. Staff + unlocked → dashboard
  return (
    <Shell>
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <div className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Portlink staff panel</h1>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={lock}>
            <Lock className="size-4" /> Lock
          </Button>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </header>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="products">Products</TabsTrigger>
          {role.isAdmin && <TabsTrigger value="team">Team</TabsTrigger>}
        </TabsList>
        <TabsContent value="orders" className="mt-4">
          <OrdersTab />
        </TabsContent>
        <TabsContent value="products" className="mt-4">
          <ProductsTab />
        </TabsContent>
        {role.isAdmin && (
          <TabsContent value="team" className="mt-4">
            <TeamTab />
          </TabsContent>
        )}
      </Tabs>
    </Shell>
  );
}

/**
 * Unified staff login.
 * - No existingEmail: email + account password + access code.
 * - With existingEmail (already signed in as staff, e.g. after "Lock"): access code only.
 */
function StaffLogin({
  existingEmail,
  onUnlock,
  onSwitch,
}: {
  existingEmail?: string;
  onUnlock: () => void;
  onSwitch?: () => void;
}) {
  const qc = useQueryClient();
  const verify = useServerFn(verifyAdminPassword);
  const roleFn = useServerFn(getMyRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // 1. Access code (checked server-side, trimmed + case-insensitive)
      const gate = await verify({ data: { password: code } });
      if (!gate.ok) {
        setError("Incorrect access code");
        return;
      }

      // 2. Account sign-in (skipped if already signed in as staff)
      if (!existingEmail) {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError || !data.user) {
          setError(authError?.message ?? "Sign in failed");
          return;
        }

        // 3. Re-fetch the role for the freshly signed-in user
        const freshRole = await roleFn({});
        if (!freshRole.isStaff) {
          await supabase.auth.signOut();
          setError("This account doesn't have staff access.");
          return;
        }
        qc.setQueryData(["admin", "role", data.user.id], freshRole);
      }

      onUnlock();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm rounded-xl border border-border bg-background p-6 shadow-sm">
      <div className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Lock className="size-5" />
      </div>
      <h1 className="mt-4 text-lg font-semibold">Staff login</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {existingEmail
          ? "Enter the access code to continue."
          : "Sign in with your staff account and the access code."}
      </p>

      <form onSubmit={submit} className="mt-5 space-y-3">
        {!existingEmail && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">Staff email</Label>
              <Input
                id="staff-email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-password">Account password</Label>
              <Input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="staff-code">Staff access code</Label>
          <Input
            id="staff-code"
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy || !code.trim()}>
          {busy ? "Signing in…" : existingEmail ? "Unlock" : "Sign in"}
        </Button>
        {existingEmail && onSwitch && (
          <Button type="button" variant="ghost" className="w-full" onClick={onSwitch}>
            Switch to a different account
          </Button>
        )}
      </form>
    </div>
  );
}

function OrdersTab() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAllOrders);
  const statusFn = useServerFn(updateOrderStatus);
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: () => listFn({}),
  });
  const mutate = useMutation({
    mutationFn: (v: { id: string; status: (typeof STATUSES)[number] }) => statusFn({ data: v }),
    onSuccess: () => {
      toast.success("Order updated");
      void qc.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pendingCancels = orders.filter((o) => o.status === "Cancelled");

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading orders…</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total orders" value={orders.length} />
        <StatCard
          label="Active"
          value={orders.filter((o) => !["Delivered", "Cancelled"].includes(o.status)).length}
        />
        <StatCard label="Cancellations" value={pendingCancels.length} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="bg-secondary/60 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Placed</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-border">
                <td className="px-3 py-2">
                  <div className="font-medium">{o.full_name || "—"}</div>
                  <div className="text-xs text-muted-foreground">{o.phone}</div>
                  <div className="text-xs text-muted-foreground">{o.delivery_location}</div>
                </td>
                <td className="px-3 py-2">
                  {o.product_name ?? o.product_id.slice(0, 8)} × {o.quantity}
                </td>
                <td className="px-3 py-2">
                  ${o.total_usd.toLocaleString()}
                  <div className="text-xs text-muted-foreground">
                    Deposit:{" "}
                    {o.payment_status === "paid"
                      ? `Paid${o.mpesa_receipt ? ` (${o.mpesa_receipt})` : ""}`
                      : o.payment_status ?? "unpaid"}
                  </div>
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {new Date(o.created_at).toLocaleDateString()}
                </td>
                <td className="px-3 py-2">
                  <Select
                    value={o.status}
                    onValueChange={(v) =>
                      mutate.mutate({ id: o.id, status: v as (typeof STATUSES)[number] })
                    }
                  >
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                  No orders yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

const EMPTY_PRODUCT = {
  name: "",
  brand: "",
  category: "Electronics",
  subcategory: "Smartphones",
  source_country: "China",
  country_code: "cn",
  price_usd: 100,
  discount_percent: 0,
  stock: 10,
  description: "",
  delivery_days: 6,
};

function ProductsTab() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAllProducts);
  const saveFn = useServerFn(saveProduct);
  const delFn = useServerFn(deleteProduct);
  const { data: products = [], isLoading } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => listFn({}),
  });
  const [form, setForm] = useState({ ...EMPTY_PRODUCT, id: "" });
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [manualUrl, setManualUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      saveFn({
        data: {
          ...(form.id ? { id: form.id } : {}),
          name: form.name,
          brand: form.brand,
          category: form.category,
          subcategory: form.subcategory,
          source_country: form.source_country,
          country_code: form.country_code.toLowerCase(),
          price_usd: Number(form.price_usd),
          discount_percent: Number(form.discount_percent),
          stock: Number(form.stock),
          images: imageUrls,
          description: form.description,
          delivery_days: Number(form.delivery_days),
        },
      }),
    onSuccess: () => {
      toast.success("Product saved");
      resetForm();
      void qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Product deleted");
      void qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function resetForm() {
    setForm({ ...EMPTY_PRODUCT, id: "" });
    setImageUrls([]);
    setManualUrl("");
  }

  function edit(p: Product) {
    setForm({
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      subcategory: p.subcategory,
      source_country: p.source_country,
      country_code: p.country_code,
      price_usd: p.price_usd,
      discount_percent: p.discount_percent,
      stock: p.stock,
      description: p.description,
      delivery_days: p.delivery_days,
    });
    setImageUrls(p.images ?? []);
    setManualUrl("");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const newUrls: string[] = [];

      for (const file of Array.from(files)) {
        const ext = file.name.split(".").pop() || "jpg";
        const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, "");
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${cleanExt}`;
        const filePath = `products/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          throw new Error(`Upload failed: ${uploadError.message}`);
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("product-images").getPublicUrl(filePath);

        newUrls.push(publicUrl);
      }

      setImageUrls((prev) => [...prev, ...newUrls]);
      toast.success(`Uploaded ${newUrls.length} image${newUrls.length > 1 ? "s" : ""}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addManualUrl() {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    setImageUrls((prev) => [...prev, trimmed]);
    setManualUrl("");
  }

  function removeImage(index: number) {
    setImageUrls((prev) => prev.filter((_, idx) => idx !== index));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="overflow-x-auto rounded-xl border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="bg-secondary/60 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Price</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {products.map((p) => (
              <tr key={p.id} className="border-t border-border">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    {p.images?.[0] ? (
                      <img
                        src={p.images[0]}
                        alt=""
                        className="size-8 rounded object-cover border border-border"
                      />
                    ) : (
                      <div className="grid size-8 place-items-center rounded bg-secondary text-muted-foreground">
                        <ImageIcon className="size-4" />
                      </div>
                    )}
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.brand} · {p.source_country}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">${p.price_usd.toLocaleString()}</td>
                <td className="px-3 py-2">{p.stock}</td>
                <td className="px-3 py-2 text-right">
                  <Button size="sm" variant="outline" onClick={() => edit(p)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-1 text-destructive"
                    onClick={() => remove.mutate(p.id)}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        className="space-y-3 rounded-xl border border-border bg-background p-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="flex items-center gap-2">
          <Package className="size-4" />
          <h2 className="font-semibold">{form.id ? "Edit product" : "New product"}</h2>
        </div>

        {(
          [
            ["name", "Name", "text"],
            ["brand", "Brand", "text"],
            ["category", "Category", "text"],
            ["subcategory", "Subcategory", "text"],
            ["source_country", "Source country", "text"],
            ["country_code", "Country code (2 letters)", "text"],
            ["price_usd", "Price (USD)", "number"],
            ["discount_percent", "Discount %", "number"],
            ["stock", "Stock", "number"],
            ["delivery_days", "Delivery days", "number"],
          ] as const
        ).map(([key, label, type]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`f-${key}`}>{label}</Label>
            <Input
              id={`f-${key}`}
              type={type}
              value={String(form[key])}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              required
            />
          </div>
        ))}

        {/* Product Images Dropzone & Thumbnails */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <Label>Product Images ({imageUrls.length})</Label>
            {imageUrls.length > 0 && (
              <span className="text-xs text-muted-foreground">1st image is cover</span>
            )}
          </div>

          {/* Preview Grid */}
          {imageUrls.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {imageUrls.map((url, i) => (
                <div
                  key={i}
                  className="group relative aspect-square overflow-hidden rounded-md border border-border bg-secondary/30"
                >
                  <img
                    src={url}
                    alt={`Product ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {i === 0 && (
                    <span className="absolute bottom-1 left-1 rounded bg-background/90 px-1 py-0.5 text-[10px] font-medium leading-none shadow">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-destructive shadow transition-opacity hover:bg-background"
                    title="Remove image"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* File Picker */}
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-4 transition-colors hover:border-primary/60 hover:bg-secondary/30">
            {uploading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Uploading image...
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 text-center">
                <Upload className="size-5 text-muted-foreground" />
                <span className="text-xs font-medium">Click to upload photos</span>
                <span className="text-[10px] text-muted-foreground">
                  PNG, JPG, WEBP (multiple allowed)
                </span>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {/* Optional manual URL paste */}
          <div className="flex gap-1.5 pt-1">
            <Input
              type="url"
              placeholder="Or paste image URL"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              className="text-xs h-8"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addManualUrl}
              disabled={!manualUrl.trim()}
              className="h-8 text-xs px-2.5"
            >
              Add
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="f-description">Description</Label>
          <Textarea
            id="f-description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={4}
          />
        </div>

        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={save.isPending || uploading}>
            {save.isPending ? "Saving…" : "Save product"}
          </Button>
          {form.id && (
            <Button type="button" variant="ghost" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function TeamTab() {
  const qc = useQueryClient();
  const listFn = useServerFn(listTeam);
  const setRoleFn = useServerFn(setUserRole);
  const removeFn = useServerFn(removeRole);
  const { data: team = [] } = useQuery({
    queryKey: ["admin", "team"],
    queryFn: () => listFn({}),
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "staff" | "customer">("staff");

  const grant = useMutation({
    mutationFn: () => setRoleFn({ data: { email, role } }),
    onSuccess: () => {
      toast.success("Role granted");
      setEmail("");
      void qc.invalidateQueries({ queryKey: ["admin", "team"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => removeFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Role removed");
      void qc.invalidateQueries({ queryKey: ["admin", "team"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="rounded-xl border border-border bg-background">
        <ul className="divide-y divide-border">
          {team.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div>
                <div className="font-medium">
                  {m.full_name ?? m.email ?? m.user_id.slice(0, 8)}
                </div>
                <div className="text-xs text-muted-foreground">{m.email}</div>
              </div>
              <Badge className="ml-auto capitalize">{m.role}</Badge>
              <Button size="sm" variant="ghost" onClick={() => revoke.mutate(m.id)}>
                Remove
              </Button>
            </li>
          ))}
          {team.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground">
              No roles assigned yet.
            </li>
          )}
        </ul>
      </div>

      <form
        className="space-y-3 rounded-xl border border-border bg-background p-4"
        onSubmit={(e) => {
          e.preventDefault();
          grant.mutate();
        }}
      >
        <div className="flex items-center gap-2">
          <Users className="size-4" />
          <h2 className="font-semibold">Grant a role</h2>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="team-email">Account email</Label>
          <Input
            id="team-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Owner (admin)</SelectItem>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="customer">Customer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={grant.isPending}>
          {grant.isPending ? "Saving…" : "Grant role"}
        </Button>
      </form>
    </div>
  );
}
