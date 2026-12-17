export default async (request) => {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Méthode non autorisée" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  // Lit la variable d'environnement configurée sur Netlify (sen_pharma ou RESEND_API_KEY)
  const apiKey = process.env.sen_pharma || process.env.RESEND_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "Clé API Resend manquante dans les variables Netlify." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const { email, inviteLink } = await request.json();

    if (!email || !inviteLink) {
      return new Response(
        JSON.stringify({ error: "Adresse e-mail ou lien d'invitation manquant." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Tant que ton domaine n'est pas vérifié dans Resend, utilise onboarding@resend.dev
    // (et envoie vers l'adresse associée à ton compte Resend).
    // Une fois ton domaine vérifié dans Resend, remplace par ex. : "Sen Pharma <noreply@tondomaine.com>"
    const fromAddress = process.env.RESEND_FROM || "Sen Pharma Connect <onboarding@resend.dev>";

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [email],
        subject: "Invitation à rejoindre l'équipe vérificatrice — Sen Pharma Connect",
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a;">
            <h2>Invitation — Sen Pharma Connect</h2>
            <p>Vous avez été invité(e) à activer votre compte <strong>Vérificateur</strong>.</p>
            <p>
              <a href="${inviteLink}" style="display:inline-block;padding:10px 18px;background:#00B074;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">
                Activer mon compte vérificateur
              </a>
            </p>
            <p>Ou copiez ce lien dans votre navigateur : <br><code>${inviteLink}</code></p>
            <p><small>Ce lien est valable 7 jours.</small></p>
          </div>
        `
      })
    });

    const data = await resendResponse.json();

    if (!resendResponse.ok) {
      return new Response(
        JSON.stringify({ error: data.message || "Erreur lors de l'envoi via Resend." }),
        { status: resendResponse.status, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ ok: true, id: data.id }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Erreur serveur." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};