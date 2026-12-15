/**
 * api/logo.js - أيقونة الموقع وصورة الروابط من نفس "شعار المتجر" في لوحة التحكم.
 * /api/logo?size=180|192|512  (ضيفي &maskable=1 لأيقونة أندرويد)
 * لو أي حاجة فشلت بيرجع للصورة المحلية الاحتياطية.
 */
const SUPABASE_URL = "https://thwlsijxvrgyckpoeyua.supabase.co";
const KEY = "sb_publishable_HdLUW0DNMcVe7b1yI9xJXQ_3avPPn2u";
const FALLBACK = "/images/logo-share-2026.png";

module.exports = async function handler(req, res) {
    const q = req.query || {};
    const size = [180, 192, 512].includes(Number(q.size)) ? Number(q.size) : 512;
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?id=eq.1&select=store`, {
            headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
        });
        const rows = await r.json();
        const logo = String(rows?.[0]?.store?.logo || "").trim();
        if (!logo.startsWith("https://res.cloudinary.com/") || !logo.includes("/upload/")) throw new Error("no logo");
        const inner = q.maskable ? Math.round(size * 0.8) : size;
        // wide=1: مقاس روابط فيسبوك (1200×630) عشان اللوجو ميتقصش
        const t = q.wide
            ? "c_fit,w_630,h_630/c_pad,w_1200,h_630,b_rgb:FFF5ED/f_png"
            : `c_fit,w_${inner},h_${inner}/c_pad,w_${size},h_${size},b_rgb:FFF5ED/f_png`;
        const img = await fetch(logo.replace("/upload/", `/upload/${t}/`));
        if (!img.ok) throw new Error("image " + img.status);
        const body = Buffer.from(await img.arrayBuffer());
        res.setHeader("Content-Type", "image/png");
        res.setHeader("Cache-Control", "public, max-age=600, s-maxage=600, stale-while-revalidate=86400");
        return res.status(200).send(body);
    } catch (err) {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Location", FALLBACK);
        return res.status(302).end();
    }
};
