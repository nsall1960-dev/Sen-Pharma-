export default async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Méthode non autorisée' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Clé RESEND_API_KEY manquante' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const { email, token, inviteLink } = await req.json();

    if (!email || !inviteLink) {
      return new Response(JSON.stringify({ ok: false, error: 'Email ou lien manquant' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Appel direct à l'API Resend (sans dépendance externe obligatoire)
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        // Remplacez par votre adresse vérifiée sur Resend si vous avez votre propre domaine
        from: 'Senpharma <onboarding@resend.dev>',
        to: [email],
        subject: 'Invitation vérificateur - Senpharma',
        html: `
          <p>Bonjour,</p>
          <p>Vous avez été invité à rejoindre l'équipe de vérification sur <strong>Senpharma</strong>.</p>
          <p><strong>Code d'invitation :</strong> ${token}</p>
          <p><a href="${inviteLink}">Cliquer ici pour activer votre accès</a></p>
        `
      })
    });

    const data = await resendRes.json();

    if (!resendRes.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: data.message || 'Erreur Resend' }),
        { status: resendRes.status, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: true, id: data.id }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err.message || 'Erreur serveur' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};