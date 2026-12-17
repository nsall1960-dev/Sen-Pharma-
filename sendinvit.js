export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Méthode non autorisée' }) };
  }

  try {
    const { email, token, inviteLink } = JSON.parse(event.body || '{}');
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      return { statusCode: 500, body: JSON.stringify({ error: 'RESEND_API_KEY manquante sur Netlify' }) };
    }

    if (!email || !inviteLink) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Email ou lien manquant' }) };
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'onboarding@resend.dev',
        to: email,
        subject: 'Votre code d\'accès Vérificateur - Sen Pharma Connect',
        html: `
          <div style="font-family:sans-serif;line-height:1.5;color:#1e293b">
            <h2>Invitation Vérificateur – Sen Pharma Connect</h2>
            <p>Bonjour,</p>
            <p>Vous avez été invité à rejoindre l'équipe de vérification.</p>
            <p><strong>Votre code d'accès :</strong> <code style="background:#f1f5f9;padding:4px 8px;border-radius:4px;font-size:15px">${token || ''}</code></p>
            <p>Cliquez ici pour activer votre compte directement :</p>
            <p><a href="${inviteLink}" style="background:#00B074;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Activer mon compte</a></p>
          </div>
        `
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Erreur Resend');
    }

    return { statusCode: 200, body: JSON.stringify({ success: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};