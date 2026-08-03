import { proxyAccountData } from '@/src/server/accountDataProxy';

export function POST(request: Request) { return proxyAccountData(request, 'password'); }
