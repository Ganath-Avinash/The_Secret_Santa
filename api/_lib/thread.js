// Resolves "which assignment am I part of, from which side" without ever exposing the other person's id to the client.
export async function findThread(sql, userId, groupId, side) {
  const [a] = side === 'santa'
    ? await sql`select a.giver_id, a.receiver_id, g.status, u.name as peer_name from assignments a join groups g on g.id = a.group_id
        join users u on u.id = a.receiver_id where a.group_id = ${groupId} and a.giver_id = ${userId}`
    : await sql`select a.giver_id, a.receiver_id, g.status, u.name as peer_name from assignments a join groups g on g.id = a.group_id
        join users u on u.id = a.giver_id where a.group_id = ${groupId} and a.receiver_id = ${userId}`;
  return a ? { giverId: a.giver_id, receiverId: a.receiver_id, status: a.status, peerName: a.peer_name, peerId: side === 'santa' ? a.receiver_id : a.giver_id } : null;
}
export const validSide = (s) => s === 'santa' || s === 'receiver';
