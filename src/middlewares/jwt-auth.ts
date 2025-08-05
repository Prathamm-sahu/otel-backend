import { setContextValue } from '@km/common';
import { jwtVerify, createLocalJWKSet } from 'jose';

const ISSUER = 'https://kloudmate.com';
const AUDIENCE = 'https://api.kloudmate.com';

const keys = JSON.parse(process.env.JWT_KEYS);

export const getJWKS = () => {
  return {
    keys: [
      {
        n: keys.n,
        e: keys.e,
        kty: keys.kty,
        alg: 'RS256',
        use: 'sig',
        kid: keys.kid,
      },
    ],
  };
};

export const decodeJWT = async (token: string) => {
  const keyStore = createLocalJWKSet(getJWKS());
  return await jwtVerify(token, keyStore, {
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

export default async function middleware(req, res, next) {
  if (req.headers['x-km-api-key'] === process.env.KM_API_KEY) {
    req.isAdmin = true;
    return next();
  }
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).send('Unauthorized');
  }
  const tokenParts = token.split(' ');
  if (tokenParts.length !== 2) {
    return res.status(401).send('Unauthorized');
  }
  const accessToken = tokenParts[1];
  try {
    const { payload } = (await decodeJWT(accessToken)) as any;
    setContextValue('authorization', token);
    setContextValue('session', {
      user_id: payload.user_id,
    });
    next();
  } catch (e) {
    console.log('Token is invalid:', e);
    res.status(401).send('Invalid token');
  }
}
