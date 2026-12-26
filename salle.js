/* Pignon sur rue : jouer sur plusieurs appareils.
   Le poste de l'animateur garde la partie et la publie ; chaque équipe lit la partie et envoie ses décisions.
   Le service en ligne (Supabase) ne fait que transmettre. Aucune donnée personnelle n'y passe. */
(() => {
  const SERVICE = 'https://juskkbqrprgyxcmspqer.supabase.co/rest/v1/rpc/';
  const CLE = 'sb_publishable_mQe4ZLJdkH4wvIjTsY3f3g_eyTm2k8_'; // clé publique, prévue pour figurer dans la page
  const PANNE = 'Le service en ligne ne répond pas. Vérifiez la connexion, puis réessayez.';
  const appel = async (nom, corps) => {
    const r = await fetch(SERVICE + nom, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    if (!r.ok) throw new Error('service ' + r.status);
    return r.json();
  };
  // Ce que les équipes reçoivent : toute la partie, sans les décisions en cours des autres.
  const publique = g => ({ ...g, cur: { ...g.cur, dec: {} } });
  const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0, O, 1, I : le code se dicte à voix haute
  const hasard = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => LETTRES[x % LETTRES.length]).join('');

  window.Salle = {
    // Le code animateur : 'ok', 'non', 'vide' (aucun code défini pour l'instant) ou 'panne'.
    async maitre(code) { try { return await appel('psr_maitre', { p_code: code }); } catch { return 'panne'; } },
    // Définit le code animateur (la première fois) ou le change (il faut l'ancien).
    async definir(ancien, nouveau) { try { return (await appel('psr_maitre_definir', { p_ancien: ancien, p_nouveau: nouveau })) ? 'ok' : 'non'; } catch { return 'panne'; } },
    // L'animateur ouvre sa partie aux équipes : le service exige son code.
    async ouvrir(g, maitre) {
      const secret = hasard(32);
      try {
        for (let essai = 0; essai < 4; essai++) {
          const code = hasard(5), r = await appel('psr_creer', { p_code: code, p_secret: secret, p_etat: publique(g), p_maitre: maitre || '' });
          if (r === 'ok') return { ok: true, code, secret };
          if (r === 'refus') return { ok: false, err: 'Ouvrir une partie aux équipes demande le code animateur. Verrouillez ce poste, puis entrez de nouveau avec le code.' };
        }
      } catch { /* même message */ }
      return { ok: false, err: PANNE };
    },
    // Une équipe regarde si la partie existe avant de choisir sa boutique.
    async voir(code) {
      if (!/^[A-Z0-9]{4,8}$/.test(code)) return { ok: false, err: 'Le code compte 5 lettres ou chiffres.' };
      try {
        const r = await appel('psr_lire', { p_code: code, p_version: 0 });
        return r && r.etat ? { ok: true, etat: r.etat, version: r.version } : { ok: false, err: 'Aucune partie avec ce code.' };
      } catch { return { ok: false, err: PANNE }; }
    },
    // Boucle de synchronisation, lancée par le jeu tant qu'une partie partagée est en cours.
    brancher({ lire, up, say, net, net1 }) {
      if (!lire().salle) return;
      let fini = false, occupe = false, pannes = 0, version = 0, dernier = '', periode = -1, vus = {};
      const tour = async () => {
        if (occupe || fini) return;
        occupe = true;
        try {
          const S = lire(), s = S.salle;
          if (!s || !S.g) return;
          if (s.role === 'hote') {
            const p = publique(S.g), j = JSON.stringify(p);
            if (j !== dernier && !window.Salle.attente) { // pas pendant l'animation d'ouverture : la TV montre les résultats en premier
              if (await appel('psr_pousser', { p_code: s.code, p_secret: s.secret, p_etat: p }) == null) {
                fini = true; up(e => { e.salle = null; });
                say('Cette partie n’est plus en ligne. Rouvrez-la dans l’onglet Animateur.'); return;
              }
              dernier = j;
            }
            const t = S.g.rounds.length;
            if (t !== periode) { periode = t; vus = {}; }
            const recus = await appel('psr_decisions', { p_code: s.code, p_secret: s.secret, p_periode: t });
            const neufs = recus.filter(x => vus[x.equipe] !== x.maj);
            if (neufs.length && !fini) up(e => {
              if (!e.g || e.g.rounds.length !== t) return;
              for (const x of neufs) if (e.g.teams[x.equipe]?.kind === 'human') { e.g.cur.dec[x.equipe] = x.dec; e.g.cur.done[x.equipe] = true; }
              const g = net1(e.g); if (g) e.g = g; // mêmes garde-fous que pour une sauvegarde chargée
            });
            neufs.forEach(x => { vus[x.equipe] = x.maj; });
          } else {
            if (s.envoi) {
              const envoi = JSON.stringify(s.envoi);
              if (await appel('psr_decider', { p_code: s.code, p_periode: s.envoi.t, p_equipe: s.team, p_dec: s.envoi.dec }))
                up(e => { if (e.salle?.envoi && JSON.stringify(e.salle.envoi) === envoi) e.salle.envoi = null; });
            }
            const r = await appel('psr_lire', { p_code: s.code, p_version: version });
            if (r == null) { fini = true; say('Cette partie n’est plus en ligne.'); return; }
            if (r.etat && !fini) {
              const g = net(r.etat);
              if (g) up(e => {
                if (e.salle?.role !== 'equipe') return;
                const u = e.salle.team, avant = e.g, meme = !!avant && avant.rounds.length === g.rounds.length;
                if (meme) { if (avant.cur.dec[u]) g.cur.dec[u] = avant.cur.dec[u]; g.cur.done[u] = !!avant.cur.done[u] || !!g.cur.done[u]; }
                e.g = g;
                if (!meme) Object.assign(e, { team: u, open: false, step: 0, tab: g.rounds.length ? 'res' : 'dec' });
              });
              version = r.version;
            }
          }
          if (pannes >= 4) say('Connexion rétablie.');
          pannes = 0;
        } catch { if (++pannes === 4) say('Connexion perdue. Le jeu réessaie tout seul.'); }
        finally { occupe = false; }
      };
      const id = setInterval(tour, 1500); tour();
      return () => { fini = true; clearInterval(id); };
    },
  };
})();
