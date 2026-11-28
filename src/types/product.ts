export interface Product {
  id: number | string;
  name: string;
  category?: string | null;
  marketplace?: string | null;
  affiliate_url: string;
  image_url?: string | null;
  description?: string | null;
  status?: string | null;
  click_count?: number | null;
  commission_note?: string | null;
  demand_level?: string | null;
  created_at?: string | null;
}