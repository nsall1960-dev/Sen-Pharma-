export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Méthode non autorisée' };
  }

  try {
    const { email, inviteLink } = JSON.parse(event.body);
    const apiKey = process.env.RESEND_API_KEY;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'noreply@senpharma.sn',
        to: email,
        subject: 'Activation de votre compte Vérificateur',
        html: `<p>Bonjour,</p><p>Cliquez ici pour activer votre compte :</p><p><a href="${inviteLink}">Activer mon compte</a></p>`
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Erreur Resend');

    return { statusCode: 200, body: JSON.stringify({ success: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};