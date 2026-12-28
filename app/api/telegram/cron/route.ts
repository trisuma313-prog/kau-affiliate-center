import { NextResponse } from 'next/server';
import { timingSafeEquals } from '../../../../src/lib/server-security';

export const dynamic = 'force-dynamic';
import { createClient } from '@supabase/supabase-js';
import { pickRotatedHook } from '@/src/lib/hookRotator';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const BASE_URL = 'https://kau-affiliate-center.vercel.app';
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function buildPromoText(p: any, source = 'wa') {
  const link = `${BASE_URL}/go/${encodeURIComponent(p.id)}?src=${encodeURIComponent(source)}`;
  const hook = pickRotatedHook(p);
  if (p.ai_caption?.trim()) {
    return `${hook}\n\n${p.ai_caption.trim()}\n\nLihat foto & harga promonya:\n${link}`;
  }
  const harga =
    p.price && Number(p.price) > 0
      ? `\nKisaran harga: Rp ${Number(p.price).toLocaleString('id-ID')}`
      : '';
  const desc = (p.ai_description || p.description || '').trim();
  return `${hook}${harga}${desc ? `\n\n${desc}` : ''}\n\nLihat foto & harga promonya:\n${link}`;
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = req.headers.get('authorization') || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const customHeader = req.headers.get('x-cron-secret')?.trim() || '';
    if (!timingSafeEquals(bearer, cronSecret) && !timingSafeEquals(customHeader, cronSecret)) {
      return NextResponse.json({ error: 'Unauthorized cron' }, { status: 401 });
    }
  }
  if (!BOT_TOKEN) {
    return NextResponse.json({ ok: false, error: 'BOT_TOKEN belum dikonfigurasi.' }, { status: 503 });
  }
  const { data: users } = await supabase
    .from('user_settings')
    .select('user_id, telegram_chat_id, distribution_mode')
    .eq('bot_active', true)
    .not('telegram_chat_id', 'is', null);

  if (!users || users.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  let sent = 0;
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  for (const user of users) {
    const mode = user.distribution_mode || 'round_robin';
    let chosen: any = null;

    if (mode === 'random') {
      const { data: products } = await supabase
        .from('products')
        .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption, share_count')
        .eq('user_id', user.user_id)
        .order('id', { ascending: false })
        .limit(20);
      if (products && products.length > 0) {
        chosen = products[Math.floor(Math.random() * products.length)];
      }
    } else {
      // Round-Robin: prioritaskan yang belum pernah disebar (NULL) atau paling lama
      const { data: products } = await supabase
        .from('products')
        .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption, share_count')
        .eq('user_id', user.user_id)
        .order('last_shared_at', { ascending: true, nullsFirst: true })
        .order('id', { ascending: true })
        .limit(1);
      if (products && products.length > 0) {
        chosen = products[0];
      }
    }

    if (!chosen) continue;

    // Update riwayat sebar produk terpilih
    const nowIso = new Date().toISOString();
    await supabase
      .from('products')
      .update({
        last_shared_at: nowIso,
        share_count: (chosen.share_count || 0) + 1,
      })
      .eq('id', chosen.id)
      .eq('user_id', user.user_id);

    // Hitung progres bulan ini
    const { count: totalCount } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.user_id);

    const { count: sharedCount } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.user_id)
      .gte('last_shared_at', startOfMonth.toISOString());

    const total = totalCount || 0;
    const shared = sharedCount || 0;
    const remaining = Math.max(0, total - shared);
    const modeLabel = mode === 'round_robin' ? '🔄 Rotasi Merata' : '🎲 Acak';

    const link = `${BASE_URL}/go/${encodeURIComponent(chosen.id)}?src=wa`;
    const footer = `\n\n━━━━━━━━━━━━━━━\n📊 Progres Bulan Ini (${modeLabel}):\n✅ Sudah disebar: ${shared}/${total} produk\n⏳ Belum disebar: ${remaining} produk`;

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: user.telegram_chat_id,
        text: `⏰ Jadwal Promosi Otomatis\nSiap salin & sebar ke Status WA / FB:\n\n${buildPromoText(chosen, 'wa')}${footer}`,
        disable_web_page_preview: false,
        reply_markup: { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] },
      }),
    });
    sent++;
  }

  return NextResponse.json({ ok: true, sent });
}