import { Suspense, type ReactElement } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

interface GoPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ src?: string }>;
}

async function RedirectWorker({
  params,
  searchParams,
}: GoPageProps): Promise<ReactElement> {
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const source = (resolvedSearch?.src || "direct").toLowerCase();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    redirect("/");
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data: product, error } = await supabase
    .from("products")
    .select("id, affiliate_url, click_count")
    .eq("id", id)
    .single();

  if (error || !product || !product.affiliate_url) {
    notFound();
  }

  await supabase.from("click_logs").insert([
    {
      product_id: product.id,
      source,
    },
  ]);

  const nextClicks = Number(product.click_count ?? 0) + 1;
  await supabase
    .from("products")
    .update({ click_count: nextClicks })
    .eq("id", product.id);

  const targetUrl = product.affiliate_url.startsWith("http")
    ? product.affiliate_url
    : `https://${product.affiliate_url}`;

  redirect(targetUrl);
}

export default function GoRedirectPage({
  params,
  searchParams,
}: GoPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#020617] text-slate-200 flex items-center justify-center p-6 text-sm">
          Mengalihkan ke tautan produk...
        </main>
      }
    >
      <RedirectWorker params={params} searchParams={searchParams} />
    </Suspense>
  );
}