// Lambda entry for the everyday API. Bundled by CDK (esbuild) together with ../../backend.
import { createApi } from '../../backend/src/handlers/api.js'
import { dynamoStore } from '../../backend/src/store/dynamo.js'

export const handler = createApi(dynamoStore())
