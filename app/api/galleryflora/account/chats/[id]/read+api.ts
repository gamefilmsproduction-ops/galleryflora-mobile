import { proxyAccountData } from '@/src/server/accountDataProxy';

export function POST(request: Request, { id }: Record<string, string>) {
  return proxyAccountData(request, 'chatRead', Number(id));
}
