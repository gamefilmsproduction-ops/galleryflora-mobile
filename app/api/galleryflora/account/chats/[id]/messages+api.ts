import { proxyAccountData } from '@/src/server/accountDataProxy';

export function GET(request: Request, { id }: Record<string, string>) {
  return proxyAccountData(request, 'chatMessages', Number(id));
}

export function POST(request: Request, { id }: Record<string, string>) {
  return proxyAccountData(request, 'chatMessages', Number(id));
}
