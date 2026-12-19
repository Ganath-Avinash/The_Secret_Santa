// The real store: same interface as memory.js, on DynamoDB. Table names come from the environment the CDK stack sets.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { T } from './keys.js';

const NAMES = () => ({ [T.SANTA]: process.env.SANTA_TABLE, [T.PAIRINGS]: process.env.PAIRINGS_TABLE, [T.AUDIT]: process.env.AUDIT_TABLE });

export function dynamoStore(client = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } })) {
  const name = (t) => { const n = NAMES()[t]; if (!n) throw new Error(`table env missing for ${t}`); return n; };
  const queryAll = async (params) => {
    const out = [];
    let ExclusiveStartKey;
    do {
      const r = await client.send(new QueryCommand({ ...params, ExclusiveStartKey }));
      out.push(...(r.Items || []));
      ExclusiveStartKey = r.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  };
  return {
    async get(table, key) { return (await client.send(new GetCommand({ TableName: name(table), Key: key, ConsistentRead: true }))).Item ?? null; },
    async put(table, item) { await client.send(new PutCommand({ TableName: name(table), Item: item })); },
    async delete(table, key) { await client.send(new DeleteCommand({ TableName: name(table), Key: key })); },
    query(table, pk, { skPrefix = '' } = {}) {
      return queryAll({ TableName: name(table), ConsistentRead: true, KeyConditionExpression: 'PK = :p AND begins_with(SK, :s)', ExpressionAttributeValues: { ':p': pk, ':s': skPrefix } });
    },
    queryIndex(table, index, pk) {
      return queryAll({ TableName: name(table), IndexName: index, KeyConditionExpression: '#k = :p', ExpressionAttributeNames: { '#k': `${index}PK` }, ExpressionAttributeValues: { ':p': pk } });
    },
    // All-or-nothing. Returns false when a version check fails (somebody else changed the item first), so callers can answer "try again".
    async transact(ops) {
      const items = ops.map((op) => {
        if (op.put) {
          // ifVersion: the item must still hold the version we read (DynamoDB allows one operation per item, so the check rides on the Put).
          const cond = op.put.ifVersion === undefined ? {} : { ConditionExpression: 'attribute_exists(PK) AND (version = :v OR (attribute_not_exists(version) AND :v = :zero))', ExpressionAttributeValues: { ':v': op.put.ifVersion, ':zero': 0 } };
          return { Put: { TableName: name(op.put.table), Item: op.put.item, ...cond } };
        }
        if (op.delete) return { Delete: { TableName: name(op.delete.table), Key: op.delete.key } };
        return { ConditionCheck: { TableName: name(op.check.table), Key: op.check.key, ConditionExpression: 'attribute_exists(PK) AND (version = :v OR (attribute_not_exists(version) AND :v = :zero))', ExpressionAttributeValues: { ':v': op.check.version, ':zero': 0 } } };
      });
      try { await client.send(new TransactWriteCommand({ TransactItems: items })); return true; }
      catch (e) { if (e.name === 'TransactionCanceledException') return false; throw e; }
    },
  };
}
