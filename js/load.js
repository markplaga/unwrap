// Pictures are fetched first, so their pixels stay readable even when the page runs inside another page's viewer.
export async function loadImage(src) {
  const i = new Image(); let u = null;
  try { const r = await fetch(src); if (!r.ok) throw 0; u = URL.createObjectURL(await r.blob()); i.src = u; await i.decode(); } catch { i.src = src; await i.decode(); } finally { if (u) setTimeout(() => URL.revokeObjectURL(u), 1000); }
  return i;
}
