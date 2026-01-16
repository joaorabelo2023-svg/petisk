import fetch from 'node-fetch';

export default async function handler(req, res) {
  // Permite apenas GET
  if ((req.method || 'GET') !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const clientId = process.env.GLOVO_CLIENT_ID;
  const clientSecret = process.env.GLOVO_CLIENT_SECRET;
  const storedRefresh = process.env.GLOVO_REFRESH_TOKEN; // opcional

  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: 'Glovo credentials not configured on server' });
  }

  try {
    // Monta payload conforme documentação oficial
    const payload = storedRefresh
      ? { grantType: 'refresh_token', refreshToken: storedRefresh, clientId, clientSecret }
      : { grantType: 'client_credentials', clientId, clientSecret };

    const tokenRes = await fetch('https://api.glovoapp.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await tokenRes.json();

    if (!tokenRes.ok) {
      return res.status(tokenRes.status).json({ error: 'Failed to retrieve token', details: data });
    }

    // data: { accessToken, tokenType, expiresIn, refreshToken }
    res.status(200).json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
} 