import jwt from 'jsonwebtoken'

export function signingKey() {
  const key = process.env.JWT_SECRET
  if (!key || Buffer.byteLength(key) < 32) throw new Error('Configure JWT_SECRET before starting the API')
  return key
}

export function issueToken(id) {
  return jwt.sign({}, signingKey(), { algorithm: 'HS256', subject: String(id), expiresIn: '1h' })
}

export function requireUser(req, res, next) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '')?.[1]
  const key = signingKey()
  try {
    const claims = jwt.verify(token, key, { algorithms: ['HS256'] })
    if (typeof claims.sub !== 'string' || !/^[1-9]\d*$/.test(claims.sub)) {
      return res.sendStatus(401)
    }
    req.userId = claims.sub
  } catch {
    return res.sendStatus(401)
  }
  next()
}
