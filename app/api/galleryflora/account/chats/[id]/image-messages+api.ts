import { proxyChatImageUpload } from '@/src/server/chatAttachmentProxy';

export function POST(request: Request, { id }: Record<string, string>) {
  return proxyChatImageUpload(request, Number(id));
}
