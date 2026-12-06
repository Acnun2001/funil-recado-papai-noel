// POST /api/log — a página de entrega avisa o que aconteceu (abriu, baixou, erro). Vai para o log das funções do Netlify.
export default async (req) => {
  try {
    const b = JSON.parse(await req.text());
    console.log('entrega', String(b.r || '').slice(0, 8), String(b.ev || '').slice(0, 30), String(b.msg || '').slice(0, 200));
  } catch (e) { /* ignora */ }
  return new Response(null, { status: 204 });
};

export const config = { path: '/api/log' };
