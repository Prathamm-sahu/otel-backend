import * as crypto from 'crypto';

export function uniqueId() {
  let uuid = crypto.randomUUID();
  return uuid.replace(/-/g, '');
}
