import { proxyAccountData } from '@/src/server/accountDataProxy';

export function GET(request: Request) { return proxyAccountData(request, 'profile'); }
export function PATCH(request: Request) { return proxyAccountData(request, 'profile'); }
