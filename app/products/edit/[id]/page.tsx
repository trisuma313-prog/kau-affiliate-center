import type { Metadata } from "next";
import { Suspense } from "react";
import AuthGuard from "../../../../src/components/AuthGuard";
import ControlNav from "../../../../src/components/ControlNav";
import EditProductForm from "../../../../src/components/EditProductForm";

export const metadata: Metadata = {
  title: "Edit Produk",
};

export default function EditProductPage() {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <Suspense
          fallback={
            <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
              <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
                Memuat halaman edit produk...
              </div>
            </main>
          }
        >
          <EditProductForm />
        </Suspense>
      </div>
    </AuthGuard>
  );
}
