// Livre d'or du mariage de Mounirou & Fatou Kiné
// Les vœux sont rangés dans l'espace de stockage Cloudflare KV relié sous le nom « VOEUX ».
const CLE = 'voeux';
const MAX_VOEUX = 400;

const json = (donnees, statut = 200) =>
  new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export async function onRequestGet({ env }) {
  const liste = (await env.VOEUX.get(CLE, 'json')) || [];
  return json(liste);
}

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json({ erreur: 'Requête invalide.' }, 400); }

  // Champ piège invisible : seuls les robots le remplissent.
  if (d && d.site) return json({ ok: true });

  const nom = String((d && d.nom) || '').trim().slice(0, 60);
  const texte = String((d && d.texte) || '').trim().slice(0, 600);
  if (!nom || !texte) return json({ erreur: 'Indiquez votre nom et votre vœu.' }, 400);

  // Un vœu par minute et par appareil, pour éviter les doublons et les abus.
  const ip = request.headers.get('cf-connecting-ip') || 'inconnu';
  const verrou = 'attente:' + ip;
  if (await env.VOEUX.get(verrou)) return json({ erreur: 'Patientez une minute avant de publier un autre vœu.' }, 429);
  await env.VOEUX.put(verrou, '1', { expirationTtl: 60 });

  const liste = (await env.VOEUX.get(CLE, 'json')) || [];
  const voeu = { nom, texte, date: new Date().toISOString() };
  liste.unshift(voeu);
  await env.VOEUX.put(CLE, JSON.stringify(liste.slice(0, MAX_VOEUX)));
  return json(voeu, 201);
}
