// Lambda entry for the secret function (draw and dropout repair). The only role allowed to write pairings.
import { createDrawApi } from '../../backend/src/handlers/draw.js'
import { dynamoStore } from '../../backend/src/store/dynamo.js'

export const handler = createDrawApi(dynamoStore())
