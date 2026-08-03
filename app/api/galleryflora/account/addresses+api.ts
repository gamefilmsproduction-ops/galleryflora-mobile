import { proxyAccountData } from '@/src/server/accountDataProxy';

export function GET(request: Request) { return proxyAccountData(request, 'addresses'); }
export function PATCH(request: Request) { return proxyAccountData(request, 'addresses'); }
