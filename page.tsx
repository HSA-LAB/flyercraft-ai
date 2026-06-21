// Dashboard. Server Component: reads the user's profile + counts directly
// from Supabase. Shows the metrics the brief lists and the current quota.
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, products, flyers, campaigns] = await Promise.all([
    supabase
      .from("profiles")
      .select("plan, flyers_this_period")
      .eq("id", user!.id)
      .single(),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("flyers").select("download_count"),
    supabase
      .from("campaigns")
      .select("id", { count: "exact", head: true })
      .gte("end_date", new Date().toISOString().slice(0, 10)),
  ]);

  const plan = PLANS[profile?.plan ?? "free"];
  const totalFlyers = flyers.data?.length ?? 0;
  const downloads =
    flyers.data?.reduce((s, f) => s + (f.download_count ?? 0), 0) ?? 0;
  const used = profile?.flyers_this_period ?? 0;
  const limit = plan.monthlyFlyerLimit;

  const stats = [
    { label: "Total flyers", value: totalFlyers },
    { label: "Downloads", value: downloads },
    { label: "Active campaigns", value: campaigns.count ?? 0 },
    { label: "Products", value: products.count ?? 0 },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium">Dashboard</h1>
        <span className="text-sm px-3 py-1 rounded-full border border-black/15">
          {plan.name} plan
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-black/10 p-4">
            <p className="text-xs text-black/50">{s.label}</p>
            <p className="text-2xl font-medium mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-black/10 p-5">
        <p className="text-sm font-medium mb-1">This month</p>
        {limit === null ? (
          <p className="text-sm text-black/60">Unlimited flyers on your {plan.name} plan.</p>
        ) : (
          <>
            <p className="text-sm text-black/60">
              {used} of {limit} free flyers used.
            </p>
            <div className="h-2 bg-black/10 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, (used / limit) * 100)}%`,
                  background: "var(--brand)",
                }}
              />
            </div>
          </>
        )}
      </div>

      <div className="flex gap-3 mt-6">
        <a
          href="/flyers"
          className="px-4 py-2 rounded-lg text-white font-medium"
          style={{ background: "var(--brand)" }}
        >
          Generate all sizes
        </a>
        <a href="/products" className="px-4 py-2 rounded-lg border border-black/15 font-medium">
          Manage products
        </a>
      </div>
    </div>
  );
}
