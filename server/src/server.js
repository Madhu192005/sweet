import 'dotenv/config'
import app from './app.js'
import { signingKey } from './auth.js'

const port = process.env.PORT || 3000
signingKey()

app.listen(port, () => {
  console.log(`Sweety API listening on port ${port}`)
})
