/* Pignon sur rue : jouer sur plusieurs appareils.
   Le poste de l'animateur garde la partie et la publie. Chaque équipe entre avec son propre code,
   suit la partie et partage ses décisions entre coéquipiers. Le service en ligne (Supabase) ne fait que transmettre.
   Les prénoms et les notes des étudiants restent sur le poste de l'animateur : ils ne passent jamais par ici. */
(() => {
  const SERVICE = 'https://juskkbqrprgyxcmspqer.supabase.co/rest/v1/rpc/';
  const CLE = 'sb_publishable_mQe4ZLJdkH4wvIjTsY3f3g_eyTm2k8_'; // clé publique, prévue pour figurer dans la page
  const PANNE = 'Le service en ligne ne répond pas. Vérifiez la connexion, puis réessayez.';
  const appel = async (nom, corps) => {
    const r = await fetch(SERVICE + nom, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    if (!r.ok) throw new Error('service ' + r.status);
    return r.json();
  };
  // Ce que les équipes reçoivent : la partie sans les décisions en cours, ni le cap et les produits complémentaires des autres.
  const publique = g => ({ ...g, teams: g.teams.map(t => ({ ...t, cap: '', prod: null })), cur: { ...g.cur, dec: {} } });
  const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0, O, 1, I : le code se dicte à voix haute
  const hasard = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => LETTRES[x % LETTRES.length]).join('');
  // La fiche d'une équipe : ce qu'elle choisit elle-même, hors décisions de période.
  const ficheDe = t => ({ nom: t.name, mot: t.mot || '', cap: t.cap || '', prod: t.prod || null });
  const poser = (t, f, nomOuvert) => {
    if (!f || typeof f !== 'object') return;
    if (nomOuvert && String(f.nom || '').trim()) t.name = String(f.nom).slice(0, 28);
    t.mot = String(f.mot || '').slice(0, 140); t.cap = String(f.cap || '').slice(0, 1500);
    if (f.prod && typeof f.prod === 'object') t.prod = f.prod; // nettoyé ensuite par le jeu
  };

  window.Salle = {
    attente: false, // vrai pendant l'animation d'ouverture sur l'écran de l'animateur
    // Le code animateur : 'ok', 'non', 'vide' (aucun code défini pour l'instant) ou 'panne'.
    async maitre(code) { try { return await appel('psr_maitre', { p_code: code }); } catch { return 'panne'; } },
    // Le corrigé du journal : gardé par le service, il n'est remis que contre le code animateur. Le corrigé, 'non' ou 'panne'.
    async corrige(code) { try { return (await appel('psr_corrige', { p_maitre: code || '' })) ?? 'non'; } catch { return 'panne'; } },
    // Définit le code animateur (la première fois) ou le change (il faut l'ancien).
    async definir(ancien, nouveau) { try { return (await appel('psr_maitre_definir', { p_ancien: ancien, p_nouveau: nouveau })) ? 'ok' : 'non'; } catch { return 'panne'; } },
    // L'animateur ouvre sa partie : le service exige son code et enregistre un code par équipe jouée par des personnes.
    async ouvrir(g, maitre) {
      const secret = hasard(32);
      try {
        for (let essai = 0; essai < 4; essai++) {
          const code = hasard(5), acces = g.teams.map(t => t.kind === 'human' ? hasard(6) : null);
          const r = await appel('psr_creer', { p_code: code, p_secret: secret, p_etat: publique(g), p_maitre: maitre || '', p_acces: acces });
          if (r === 'ok') return { ok: true, code, secret, acces };
          if (r === 'refus') return { ok: false, err: 'Ouvrir une partie aux équipes demande le code animateur. Verrouillez ce poste, puis entrez de nouveau avec le code.' };
        }
      } catch { /* même message */ }
      return { ok: false, err: PANNE };
    },
    // Une équipe entre avec son code.
    async entrer(acces) {
      if (!/^[A-Z0-9]{6}$/.test(acces)) return { ok: false, err: 'Le code d’équipe compte 6 lettres ou chiffres.' };
      try {
        const r = await appel('psr_entrer', { p_acces: acces });
        return r && r.etat ? { ok: true, etat: r.etat, equipe: r.equipe, fiche: r.fiche } : { ok: false, err: 'Aucune équipe avec ce code.' };
      } catch { return { ok: false, err: PANNE }; }
    },
    poser,
    // L'animateur accepte ou écarte une difficulté proposée par Claude. Vrai si la réponse est enregistrée.
    async repondre(s, id, accepte) { try { return await appel('psr_repondre', { p_code: s.code, p_secret: s.secret, p_id: id, p_accepte: accepte }) === true; } catch { return false; } },
    // Boucle de synchronisation, lancée par le jeu tant qu'une partie partagée est en cours.
    brancher({ lire, up, say, net, net1 }) {
      if (!lire().salle) return;
      let fini = false, occupe = false, pannes = 0;
      let version = 0, dernier = '', periode = -1, vus = {}, fichesVues = {}, props = '', connues = 0, passage = 0;      // animateur
      let majDec = null, envoye = '', majFiche = null, ficheEnvoyee = null;        // équipe
      const tour = async () => {
        if (occupe || fini) return;
        occupe = true;
        try {
          const S = lire(), s = S.salle;
          if (!s || !S.g) return;
          const t = S.g.rounds.length;
          if (s.role === 'hote') {
            const p = publique(S.g), j = JSON.stringify(p);
            if (j !== dernier && !window.Salle.attente) { // pas pendant l'animation d'ouverture : la TV montre les résultats en premier
              if (await appel('psr_pousser', { p_code: s.code, p_secret: s.secret, p_etat: p }) == null) {
                fini = true; up(e => { e.salle = null; });
                say('Cette partie n’est plus en ligne. Rouvrez-la dans l’onglet Animateur.'); return;
              }
              dernier = j;
            }
            if (t !== periode) { periode = t; vus = {}; }
            const r = await appel('psr_releve', { p_code: s.code, p_secret: s.secret, p_periode: t });
            if (!r || fini) return;
            const decs = r.decs.filter(x => vus[x.equipe] !== x.maj), fiches = r.fiches.filter(x => fichesVues[x.equipe] !== x.maj);
            if (decs.length || fiches.length) up(e => {
              if (!e.g) return;
              const humaine = x => e.g.teams[x.equipe]?.kind === 'human';
              for (const x of fiches) if (humaine(x)) poser(e.g.teams[x.equipe], x.fiche, !e.g.rounds.length); // le nom se choisit avant la première ouverture
              if (e.g.rounds.length === t) for (const x of decs) if (humaine(x)) { e.g.cur.dec[x.equipe] = x.dec; e.g.cur.done[x.equipe] = true; }
              const g = net1(e.g); if (g) e.g = g; // mêmes garde-fous que pour une sauvegarde chargée
            });
            // les difficultés proposées par Claude : affichées ici seulement, une lecture tous les deux passages
            if (passage++ % 2 === 0) {
              const l = await appel('psr_propositions', { p_code: s.code, p_secret: s.secret }), j = JSON.stringify(l);
              if (l && !fini && j !== props) {
                props = j; up(e => { e.props = l; });
                const max = Math.max(0, ...l.filter(x => x.statut === 'proposee').map(x => x.id));
                if (max > connues) { connues = max; say('Une proposition vous attend dans l’onglet Animateur.'); }
              }
            }
            decs.forEach(x => { vus[x.equipe] = x.maj; }); fiches.forEach(x => { fichesVues[x.equipe] = x.maj; });
          } else {
            const u = s.team;
            if (t !== periode) { periode = t; majDec = null; envoye = ''; }
            // 1. ce que cette équipe a changé ici part vers ses coéquipiers (et vers l'animateur une fois validé)
            const dec = S.g.cur.dec[u], etat = dec ? JSON.stringify([dec, !!S.g.cur.done[u]]) : '';
            if (etat && etat !== envoye) {
              const m = await appel('psr_brouillon', { p_acces: s.acces, p_periode: t, p_dec: dec, p_valide: !!S.g.cur.done[u] });
              if (m) { majDec = m; envoye = etat; }
            }
            const fiche = JSON.stringify(ficheDe(S.g.teams[u]));
            if (ficheEnvoyee === null) ficheEnvoyee = fiche;
            else if (fiche !== ficheEnvoyee) {
              const m = await appel('psr_fiche', { p_acces: s.acces, p_fiche: ficheDe(S.g.teams[u]) });
              if (m) { majFiche = m; ficheEnvoyee = fiche; }
            }
            // 2. ce qui vient de l'animateur et des coéquipiers
            const r = await appel('psr_suivre', { p_acces: s.acces, p_version: version, p_periode: t });
            if (r == null) { fini = true; say('Cette partie n’est plus en ligne.'); return; }
            if (fini) return;
            const g = r.etat ? net(r.etat) : null;
            const decNeuve = r.maj && r.maj !== majDec && (!g || g.rounds.length === t);
            const ficheNeuve = r.maj_fiche && r.maj_fiche !== majFiche;
            // une contrainte ajoutée après la validation : l'équipe concernée doit revoir ses décisions
            const cle = c => c.name + '|' + c.text, la = (S.g.cur.ctr || []).map(cle);
            const ajout = g && g.rounds.length === t && !g.cur.done[u] ? (g.cur.ctr || []).filter(c => (c.eq == null || c.eq === u) && !la.includes(cle(c))) : [];
            if (g || decNeuve || ficheNeuve) up(e => {
              if (e.salle?.role !== 'equipe' || !e.g) return;
              if (g) {
                const avant = e.g, meme = avant.rounds.length === g.rounds.length;
                if (meme) { if (avant.cur.dec[u]) g.cur.dec[u] = avant.cur.dec[u]; g.cur.done[u] = !ajout.length && !!avant.cur.done[u] || !!g.cur.done[u]; }
                poser(g.teams[u], ficheDe(avant.teams[u]), !g.rounds.length); // la saisie en cours de l'équipe l'emporte sur l'écho de l'animateur
                e.g = g;
                if (!meme) Object.assign(e, { team: u, open: false, step: 0, tab: g.rounds.length ? 'res' : 'dec' });
              }
              if (decNeuve && e.g.rounds.length === t) { e.g.cur.dec[u] = r.dec; e.g.cur.done[u] = !!r.valide; }
              if (ficheNeuve) poser(e.g.teams[u], r.fiche, !e.g.rounds.length);
            });
            if (ajout.length && version) say('Nouvelle contrainte : ' + ajout.map(c => c.name).join(', ') + '. Revoyez vos décisions.');
            if (g) version = r.version;
            if (decNeuve) { majDec = r.maj; envoye = JSON.stringify([r.dec, !!r.valide]); }
            if (ficheNeuve) { majFiche = r.maj_fiche; ficheEnvoyee = null; } // repart de ce qui vient d'arriver, sans le renvoyer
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
