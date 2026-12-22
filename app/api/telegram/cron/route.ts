import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const BASE_URL = 'https://kau-affiliate-center.vercel.app';
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function buildPromoText(p: any, source = 'wa') {
  const link = `${BASE_URL}/go/${encodeURIComponent(p.id)}?src=${encodeURIComponent(source)}`;
  if (p.ai_caption?.trim()) {
    const hookPart = p.ai_hook?.trim() ? `${p.ai_hook.trim()}\n\n` : '';
    return `${hookPart}${p.ai_caption.trim()}\n\nLihat foto & harga promonya:\n${link}`;
  }
  const nama = p.name || `Produk ${p.id}`;
  const toko = p.marketplace || 'Shopee';
  const harga = p.price && Number(p.price) > 0 ? `\nKisaran harga: Rp ${Number(p.price).toLocaleString('id-ID')}` : '';
  return `Rekomendasi ${toko}: ${nama}${harga}\n\nLihat foto & harga promonya:\n${link}`;
}

export async function GET() {
  const { data: users } = await supabase
    .from('user_settings')
    .select('user_id, telegram_chat_id')
    .eq('bot_active', true)
    .not('telegram_chat_id', 'is', null);

  if (!users || users.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  let sent = 0;
  for (const user of users) {
    const { data: products } = await supabase
      .from('products')
      .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption')
      .eq('user_id', user.user_id)
      .order('id', { ascending: false })
      .limit(5);

    if (!products || products.length === 0) continue;

    const chosen = products[Math.floor(Math.random() * products.length)];
    const link = `${BASE_URL}/go/${encodeURIComponent(chosen.id)}?src=wa`;

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: user.telegram_chat_id,
        text: `⏰ Jadwal Promosi Otomatis\nSiap salin & sebar ke Status WA / FB:\n\n${buildPromoText(chosen, 'wa')}`,
        disable_web_page_preview: false,
        reply_markup: { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] },
      }),
    });
    sent++;
  }

  return NextResponse.json({ ok: true, sent });
}