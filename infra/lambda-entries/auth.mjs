// Lambda entries for Cognito's sign-in triggers. Bundled by CDK (esbuild) with ../../backend.
import { createAuthHandlers, defineAuth, preSignUp } from '../../backend/src/handlers/auth.js'
import { dynamoStore } from '../../backend/src/store/dynamo.js'

const h = createAuthHandlers({ store: dynamoStore() })
export { defineAuth, preSignUp }
export const createAuth = h.createAuth
export const verifyAuth = h.verifyAuth
