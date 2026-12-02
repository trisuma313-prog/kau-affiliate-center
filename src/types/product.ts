export interface Product {
  id: number | string;
  name: string;
  category?: string | null;
  category_id?: number | null;
  marketplace?: string | null;
  affiliate_url: string;
  affiliate_link?: string | null;
  source_links?: Record<string, string> | null;
  image_url?: string | null;
  description?: string | null;
  status?: string | null;
  click_count?: number | null;
  price?: number | null;
  commission_rate?: number | null;
  commission_note?: string | null;
  demand_level?: string | null;
  created_at?: string | null;
}